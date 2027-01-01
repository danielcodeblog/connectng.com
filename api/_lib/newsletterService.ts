import crypto from 'crypto';
import {
  applySecurityAndCors,
  checkRateLimit,
  createAdminSupabase,
  createEphemeralSupabase,
  createUserScopedSupabase,
  EMAIL_REGEX,
  escapeHtml,
  formatSmtpDeliveryError,
  isSmtpConfigured,
  isValidUuid,
  parseJsonBody,
  sendSmtpEmail,
} from './authOtp.js';
import { sanitizeAdminPermissions } from '../../lib/adminPermissions.js';
import {
  renderNewsletterEmail,
  sanitizeNewsletterHttpUrl,
  sanitizeNewsletterLine,
  type NewsletterAudience,
  type NewsletterCampaign,
  type NewsletterSubscriber,
  type NewsletterTemplateStyle,
} from '../../lib/newsletter.js';

let fallbackUnsubscribeKey: Buffer | null = null;
function getUnsubscribeKey(): Buffer {
  const rawSecret = (
    process.env.OTP_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.PAYSTACK_SECRET_KEY ||
    ''
  ).trim();
  if (rawSecret) {
    return crypto.createHash('sha256').update(`connectup-newsletter-unsub:${rawSecret}`).digest();
  }
  if (!fallbackUnsubscribeKey) {
    fallbackUnsubscribeKey = crypto.randomBytes(32);
  }
  return fallbackUnsubscribeKey;
}

export function createUnsubscribeToken(email: string): string {
  const normalized = email.trim().toLowerCase();
  const payloadB64 = Buffer.from(normalized, 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getUnsubscribeKey())
    .update(`unsub:${normalized}`)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyUnsubscribeToken(token: unknown): string | null {
  if (typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  try {
    const email = Buffer.from(parts[0], 'base64url').toString('utf8').trim().toLowerCase();
    if (!email || !EMAIL_REGEX.test(email) || email.length > 254) return null;
    const expectedSig = crypto
      .createHmac('sha256', getUnsubscribeKey())
      .update(`unsub:${email}`)
      .digest();
    const candidateSig = Buffer.from(parts[1], 'base64url');
    if (expectedSig.length !== candidateSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, candidateSig)) return null;
    return email;
  } catch {
    return null;
  }
}

function isMissingNewsletterTable(err: any): boolean {
  const code = String(err?.code || '');
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('newsletter_subscribers') ||
    msg.includes('newsletter_campaigns') ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table')
  );
}

function resolveSiteOrigin(req: any): string {
  const protoHeader = String(req.headers?.['x-forwarded-proto'] || 'https')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto = protoHeader === 'http' ? 'http' : 'https';
  const hostHeader = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '')
    .split(',')[0]
    .trim();
  const hostOnly = hostHeader.split(':')[0].toLowerCase();
  if (
    hostOnly &&
    hostOnly !== 'localhost' &&
    hostOnly !== '127.0.0.1' &&
    hostOnly !== '0.0.0.0' &&
    /^[a-z0-9.-]+(:\d+)?$/i.test(hostHeader)
  ) {
    return `${proto}://${hostHeader}`;
  }
  const configured = (process.env.APP_URL || process.env.VITE_APP_URL || 'https://connectupp.com').trim();
  return configured.replace(/\/+$/, '');
}

function mapSubscriberRow(row: any): NewsletterSubscriber {
  return {
    id: String(row.id),
    email: String(row.email || '').toLowerCase(),
    name: row.name || null,
    role: row.role || 'SUBSCRIBER',
    source: row.source || 'website',
    status: row.status === 'unsubscribed' ? 'unsubscribed' : 'subscribed',
    subscribedAt: row.subscribed_at || row.created_at || new Date().toISOString(),
    unsubscribedAt: row.unsubscribed_at || null,
  };
}

function mapCampaignRow(row: any): NewsletterCampaign {
  return {
    id: String(row.id),
    subject: String(row.subject || ''),
    preheader: row.preheader || '',
    headline: String(row.headline || ''),
    body: String(row.body || ''),
    ctaLabel: row.cta_label || '',
    ctaUrl: row.cta_url || '',
    audience: (row.audience || 'subscribers') as NewsletterAudience,
    recipientCount: Number(row.recipient_count || 0),
    sentCount: Number(row.sent_count || 0),
    failedCount: Number(row.failed_count || 0),
    status: (row.status || 'draft') as NewsletterCampaign['status'],
    sentByEmail: row.sent_by_email || '',
    sentAt: row.sent_at || null,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || row.created_at || undefined,
  };
}

async function verifyNewsletterAdminCaller(req: any): Promise<
  | {
      ok: true;
      userId: string;
      email: string;
      db: any;
      hasAdminClient: boolean;
    }
  | {
      ok: false;
      status: number;
      error: string;
    }
> {
  const authHeader = String(req.headers?.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || token === 'null' || token === 'undefined' || token.startsWith('admin_jwt_')) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }

  const adminSupabase = createAdminSupabase();
  const ephemeralSupabase = createEphemeralSupabase();
  const userSupabase = createUserScopedSupabase(token);
  const authClient = ephemeralSupabase || adminSupabase;

  if (!authClient) {
    return {
      ok: false,
      status: 503,
      error: 'Database service unavailable: set VITE_SUPABASE_URL and Supabase keys on the server.',
    };
  }

  const { data: authData, error: authErr } = await authClient.auth.getUser(token);
  const user = authData?.user;
  if (authErr || !user || !isValidUuid(user.id)) {
    return { ok: false, status: 401, error: 'Invalid or expired authentication session' };
  }

  const db = adminSupabase || userSupabase;
  if (!db) {
    return { ok: false, status: 503, error: 'Database client unavailable' };
  }

  const { data: profile } = await db
    .from('profiles')
    .select('id, email, role')
    .eq('id', user.id)
    .maybeSingle();

  const callerEmail = String((profile as any)?.email || user.email || '').trim().toLowerCase();
  const callerRole = String((profile as any)?.role || '').trim().toUpperCase();
  if (callerRole === 'ADMIN') {
    return {
      ok: true,
      userId: user.id,
      email: callerEmail,
      db,
      hasAdminClient: Boolean(adminSupabase),
    };
  }

  const { data: staffRow } = await db
    .from('admin_staff')
    .select('is_active, permissions')
    .eq('user_id', user.id)
    .maybeSingle();

  const staffPerms = sanitizeAdminPermissions((staffRow as any)?.permissions);
  if (staffRow && (staffRow as any).is_active !== false && staffPerms.includes('newsletter')) {
    return {
      ok: true,
      userId: user.id,
      email: callerEmail,
      db,
      hasAdminClient: Boolean(adminSupabase),
    };
  }

  return {
    ok: false,
    status: 403,
    error: 'Forbidden: Administrator or Newsletter permission is required.',
  };
}

export async function handleNewsletterSubscribe(req: any, res: any) {
  if (!applySecurityAndCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (
    !checkRateLimit(
      req,
      res,
      'newsletter_subscribe',
      10,
      15 * 60 * 1000,
      'Too many subscription requests. Please wait a few minutes and try again.'
    )
  ) {
    return;
  }

  try {
    const body = await parseJsonBody(req);
    const cleanEmail = sanitizeNewsletterLine(body?.email, 254).toLowerCase();
    const cleanName = sanitizeNewsletterLine(body?.name || '', 120);
    const rawSource = sanitizeNewsletterLine(body?.source || 'website', 40).toLowerCase();
    const cleanSource = ['blog', 'footer', 'website'].includes(rawSource) ? rawSource : 'website';

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const db = createAdminSupabase() || createEphemeralSupabase();
    if (!db) {
      return res.status(503).json({ error: 'Subscription service is temporarily unavailable.' });
    }

    const nowIso = new Date().toISOString();
    const { data, error } = await db
      .from('newsletter_subscribers')
      .upsert(
        {
          email: cleanEmail,
          ...(cleanName ? { name: cleanName } : {}),
          source: cleanSource,
          status: 'subscribed',
          subscribed_at: nowIso,
          unsubscribed_at: null,
          updated_at: nowIso,
        },
        { onConflict: 'email' }
      )
      .select('*')
      .maybeSingle();

    if (error) {
      if (isMissingNewsletterTable(error)) {
        return res.status(503).json({
          error: 'Newsletter subscriptions are not initialized yet. An administrator can enable the subscriber table from the Newsletter tab.',
        });
      }
      return res.status(500).json({ error: 'Could not save your subscription right now.' });
    }

    return res.status(200).json({
      success: true,
      subscriber: data ? mapSubscriberRow(data) : { email: cleanEmail, status: 'subscribed' },
    });
  } catch (err: any) {
    console.warn('[Newsletter] Subscribe error:', err?.message || err);
    return res.status(500).json({ error: 'Failed to process newsletter subscription.' });
  }
}

export async function handleNewsletterUnsubscribe(req: any, res: any) {
  const method = String(req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let token = typeof req.query?.token === 'string' ? req.query.token : '';
  if (!token && method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      token = typeof body?.token === 'string' ? body.token : '';
    } catch {
      token = '';
    }
  }

  const email = verifyUnsubscribeToken(token);
  if (!email) {
    if (method === 'GET') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(400).send(
        `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /><title>Invalid Unsubscribe Link | ConnectUp</title></head><body style="margin:0;padding:48px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f4f4f5;color:#18181b;"><div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:16px;padding:32px;text-align:center;"><h1 style="margin:0 0 12px;font-size:20px;">Invalid or Expired Link</h1><p style="margin:0 0 20px;font-size:14px;color:#52525b;line-height:1.6;">We could not verify this unsubscribe link. Contact <a href="mailto:support@connectupp.com" style="color:#09090b;">support@connectupp.com</a> if you need help updating your email preferences.</p><a href="/" style="display:inline-block;padding:10px 20px;background:#09090b;color:#fff;text-decoration:none;border-radius:10px;font-size:13px;font-weight:600;">Return to ConnectUp</a></div></body></html>`
      );
    }
    return res.status(400).json({ error: 'Invalid or expired unsubscribe token' });
  }

  const db = createAdminSupabase() || createEphemeralSupabase();
  if (db) {
    const nowIso = new Date().toISOString();
    try {
      await db.from('newsletter_subscribers').upsert(
        {
          email,
          source: 'unsubscribe_link',
          status: 'unsubscribed',
          unsubscribed_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: 'email' }
      );
    } catch {
      // Non-fatal if table does not exist
    }
  }

  if (method === 'GET') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(
      `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /><title>Unsubscribed | ConnectUp</title></head><body style="margin:0;padding:48px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f4f4f5;color:#18181b;"><div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:16px;padding:32px;text-align:center;"><div style="font-size:20px;font-weight:800;letter-spacing:-0.03em;margin-bottom:16px;">connect<span style="color:#f59e0b;">up</span></div><h1 style="margin:0 0 10px;font-size:20px;">You are unsubscribed</h1><p style="margin:0 0 22px;font-size:14px;color:#52525b;line-height:1.6;"><strong>${escapeHtml(email)}</strong> has been removed from ConnectUp newsletter broadcasts.</p><a href="/" style="display:inline-block;padding:10px 20px;background:#09090b;color:#fff;text-decoration:none;border-radius:10px;font-size:13px;font-weight:600;">Visit ConnectUp</a></div></body></html>`
    );
  }

  return res.status(200).json({ success: true, email });
}

export async function handleNewsletterManage(req: any, res: any) {
  if (!applySecurityAndCors(req, res)) return;

  const method = String(req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const caller = await verifyNewsletterAdminCaller(req);
  if ('error' in caller) {
    return res.status(caller.status).json({ error: caller.error });
  }

  const { db, email: callerEmail, hasAdminClient } = caller;
  const smtpConfigured = isSmtpConfigured();

  if (method === 'GET') {
    try {
      const [subsRes, campRes] = await Promise.all([
        db
          .from('newsletter_subscribers')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(1000),
        db
          .from('newsletter_campaigns')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100),
      ]);

      const schemaMissing =
        (subsRes.error && isMissingNewsletterTable(subsRes.error)) ||
        (campRes.error && isMissingNewsletterTable(campRes.error));

      return res.status(200).json({
        subscribers: !subsRes.error && Array.isArray(subsRes.data) ? subsRes.data.map(mapSubscriberRow) : [],
        campaigns: !campRes.error && Array.isArray(campRes.data) ? campRes.data.map(mapCampaignRow) : [],
        schemaMissing: Boolean(schemaMissing),
        smtpConfigured,
        hasAdminClient,
      });
    } catch (err: any) {
      console.warn('[Newsletter] GET manage error:', err?.message || err);
      return res.status(500).json({ error: 'Failed to load newsletter data.' });
    }
  }

  // POST actions
  try {
    const body = await parseJsonBody(req);
    const action = sanitizeNewsletterLine(body?.action || '', 40);

    if (action === 'add_subscriber') {
      const itemsRaw: Array<{ email: string; name?: string; role?: string }> = Array.isArray(body?.items)
        ? body.items
        : [{ email: body?.email, name: body?.name, role: body?.role }];

      if (itemsRaw.length === 0 || itemsRaw.length > 200) {
        return res.status(400).json({ error: 'Provide between 1 and 200 subscribers at a time.' });
      }

      const nowIso = new Date().toISOString();
      const rows: any[] = [];
      const seen = new Set<string>();
      for (const item of itemsRaw) {
        const cleanEmail = sanitizeNewsletterLine(item?.email, 254).toLowerCase();
        if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail) || seen.has(cleanEmail)) continue;
        seen.add(cleanEmail);
        const cleanName = sanitizeNewsletterLine(item?.name || '', 120);
        const cleanRole = sanitizeNewsletterLine(item?.role || 'SUBSCRIBER', 40).toUpperCase() || 'SUBSCRIBER';
        rows.push({
          email: cleanEmail,
          name: cleanName || null,
          role: cleanRole,
          source: 'admin',
          status: 'subscribed',
          subscribed_at: nowIso,
          unsubscribed_at: null,
          updated_at: nowIso,
        });
      }

      if (rows.length === 0) {
        return res.status(400).json({ error: 'No valid email addresses provided.' });
      }

      const { data, error } = await db
        .from('newsletter_subscribers')
        .upsert(rows, { onConflict: 'email' })
        .select('*');

      if (error) {
        if (isMissingNewsletterTable(error)) {
          return res.status(503).json({
            schemaMissing: true,
            error: 'Newsletter tables are not created yet. Run the setup SQL script in Supabase SQL Editor.',
          });
        }
        return res.status(500).json({ error: error.message || 'Failed to add subscriber(s).' });
      }

      return res.status(200).json({
        success: true,
        addedCount: rows.length,
        subscribers: Array.isArray(data) ? data.map(mapSubscriberRow) : [],
      });
    }

    if (action === 'update_subscriber_status') {
      const targetId = sanitizeNewsletterLine(body?.id, 64);
      const nextStatus = body?.status === 'unsubscribed' ? 'unsubscribed' : 'subscribed';
      if (!isValidUuid(targetId)) {
        return res.status(400).json({ error: 'Valid subscriber ID is required.' });
      }
      const nowIso = new Date().toISOString();
      const { data, error } = await db
        .from('newsletter_subscribers')
        .update({
          status: nextStatus,
          unsubscribed_at: nextStatus === 'unsubscribed' ? nowIso : null,
          updated_at: nowIso,
        })
        .eq('id', targetId)
        .select('*')
        .maybeSingle();

      if (error) {
        return res.status(500).json({ error: error.message || 'Failed to update subscriber status.' });
      }
      return res.status(200).json({
        success: true,
        subscriber: data ? mapSubscriberRow(data) : null,
      });
    }

    if (action === 'delete_subscriber') {
      const targetId = sanitizeNewsletterLine(body?.id, 64);
      if (!isValidUuid(targetId)) {
        return res.status(400).json({ error: 'Valid subscriber ID is required.' });
      }
      const { error } = await db.from('newsletter_subscribers').delete().eq('id', targetId);
      if (error) {
        return res.status(500).json({ error: error.message || 'Failed to delete subscriber.' });
      }
      return res.status(200).json({ success: true, deletedId: targetId });
    }

    if (action === 'save_draft') {
      const cleanSubject = sanitizeNewsletterLine(body?.subject, 160);
      const cleanPreheader = sanitizeNewsletterLine(body?.preheader || '', 200);
      const cleanHeadline = sanitizeNewsletterLine(body?.headline, 220);
      const rawBody = typeof body?.body === 'string' ? body.body.trim().slice(0, 20000) : '';
      const cleanCtaLabel = sanitizeNewsletterLine(body?.ctaLabel || '', 80);
      const rawCtaUrl = typeof body?.ctaUrl === 'string' ? body.ctaUrl.trim() : '';
      const cleanCtaUrl = rawCtaUrl ? sanitizeNewsletterHttpUrl(rawCtaUrl, 500) : '';
      if (rawCtaUrl && !cleanCtaUrl) {
        return res.status(400).json({ error: 'CTA URL must be a valid http:// or https:// address.' });
      }
      const allowedAudiences: NewsletterAudience[] = [
        'subscribers',
        'all_active',
        'founders',
        'investors',
        'pro',
        'all_and_subscribers',
        'test',
      ];
      const audience: NewsletterAudience = allowedAudiences.includes(body?.audience)
        ? body.audience
        : 'subscribers';

      if (!cleanSubject || !cleanHeadline || !rawBody) {
        return res.status(400).json({ error: 'Subject, headline, and body are required to save a draft.' });
      }

      const nowIso = new Date().toISOString();
      const draftId = isValidUuid(body?.id) ? String(body.id) : undefined;
      const payload = {
        subject: cleanSubject,
        preheader: cleanPreheader || null,
        headline: cleanHeadline,
        body: rawBody,
        cta_label: cleanCtaLabel || null,
        cta_url: cleanCtaUrl || null,
        audience,
        status: 'draft',
        sent_by_email: callerEmail,
        updated_at: nowIso,
      };

      const query = draftId
        ? db.from('newsletter_campaigns').update(payload).eq('id', draftId).select('*').maybeSingle()
        : db.from('newsletter_campaigns').insert({ ...payload, created_at: nowIso }).select('*').single();

      const { data, error } = await query;
      if (error) {
        if (isMissingNewsletterTable(error)) {
          return res.status(503).json({
            schemaMissing: true,
            error: 'Newsletter tables are not created yet. Run the setup SQL script in Supabase SQL Editor.',
          });
        }
        return res.status(500).json({ error: error.message || 'Failed to save draft.' });
      }

      return res.status(200).json({
        success: true,
        campaign: data ? mapCampaignRow(data) : null,
      });
    }

    if (action === 'delete_campaign') {
      const targetId = sanitizeNewsletterLine(body?.id, 64);
      if (!isValidUuid(targetId)) {
        return res.status(400).json({ error: 'Valid campaign ID is required.' });
      }
      const { error } = await db.from('newsletter_campaigns').delete().eq('id', targetId);
      if (error) {
        return res.status(500).json({ error: error.message || 'Failed to delete campaign.' });
      }
      return res.status(200).json({ success: true, deletedId: targetId });
    }

    if (action === 'send') {
      if (
        !checkRateLimit(
          req,
          res,
          'newsletter_send',
          20,
          60 * 60 * 1000,
          'Newsletter send limit reached (20 broadcasts per hour). Please wait before sending again.'
        )
      ) {
        return;
      }

      if (!smtpConfigured) {
        return res.status(503).json({
          error:
            'Email delivery is not configured on the server (set GMAIL_USER or SMTP_USER, and GMAIL_APP_PASSWORD or SMTP_PASS).',
        });
      }

      const cleanSubject = sanitizeNewsletterLine(body?.subject, 160);
      const cleanPreheader = sanitizeNewsletterLine(body?.preheader || '', 200);
      const cleanHeadline = sanitizeNewsletterLine(body?.headline, 220);
      const rawBody = typeof body?.body === 'string' ? body.body.trim().slice(0, 20000) : '';
      const cleanBadge = sanitizeNewsletterLine(body?.badge || 'DISPATCH', 40) || 'DISPATCH';
      const allowedTemplateStyles: NewsletterTemplateStyle[] = ['editorial', 'executive', 'founder_note'];
      const templateStyle: NewsletterTemplateStyle = allowedTemplateStyles.includes(body?.templateStyle)
        ? body.templateStyle
        : 'editorial';
      const cleanCtaLabel = sanitizeNewsletterLine(body?.ctaLabel || '', 80);
      const rawCtaUrl = typeof body?.ctaUrl === 'string' ? body.ctaUrl.trim() : '';
      const cleanCtaUrl = rawCtaUrl ? sanitizeNewsletterHttpUrl(rawCtaUrl, 500) : '';
      if (rawCtaUrl && !cleanCtaUrl) {
        return res.status(400).json({ error: 'CTA URL must be a valid http:// or https:// address.' });
      }

      const allowedAudiences: NewsletterAudience[] = [
        'subscribers',
        'all_active',
        'founders',
        'investors',
        'pro',
        'all_and_subscribers',
        'test',
      ];
      const audience: NewsletterAudience = allowedAudiences.includes(body?.audience)
        ? body.audience
        : 'subscribers';

      if (!cleanSubject || !cleanHeadline || !rawBody) {
        return res.status(400).json({ error: 'Subject, headline, and message body are required.' });
      }

      // Resolve recipient email addresses strictly server-side
      const recipientSet = new Set<string>();
      const unsubscribedSet = new Set<string>();

      if (audience === 'test') {
        const testEmail = sanitizeNewsletterLine(body?.testEmail, 254).toLowerCase();
        if (!testEmail || !EMAIL_REGEX.test(testEmail)) {
          return res.status(400).json({ error: 'Please enter a valid recipient email for the test send.' });
        }
        recipientSet.add(testEmail);
      } else {
        // Load newsletter_subscribers if table exists (also tracks opt-outs for member broadcasts)
        try {
          const { data: subsData, error: subsErr } = await db
            .from('newsletter_subscribers')
            .select('email, status')
            .limit(2000);
          if (!subsErr && Array.isArray(subsData)) {
            for (const row of subsData) {
              const em = sanitizeNewsletterLine((row as any).email, 254).toLowerCase();
              if (!em || !EMAIL_REGEX.test(em)) continue;
              if ((row as any).status === 'unsubscribed') {
                unsubscribedSet.add(em);
              } else if (audience === 'subscribers' || audience === 'all_and_subscribers') {
                recipientSet.add(em);
              }
            }
          } else if (subsErr && audience === 'subscribers' && isMissingNewsletterTable(subsErr)) {
            return res.status(503).json({
              schemaMissing: true,
              error: 'Newsletter subscriber table is not created yet. Run the setup SQL script or choose a member audience.',
            });
          }
        } catch {
          // Ignore if subscribers table missing when sending to platform members
        }

        if (audience !== 'subscribers') {
          const { data: profilesData, error: profErr } = await db
            .from('profiles')
            .select('email, role, plan, is_active, deactivated')
            .limit(2000);

          if (profErr) {
            return res.status(500).json({ error: 'Failed to load member directory for newsletter broadcast.' });
          }

          if (Array.isArray(profilesData)) {
            for (const p of profilesData) {
              const em = sanitizeNewsletterLine((p as any).email, 254).toLowerCase();
              if (!em || !EMAIL_REGEX.test(em)) continue;
              if ((p as any).is_active === false || (p as any).deactivated === true) continue;
              if (unsubscribedSet.has(em)) continue;

              const role = String((p as any).role || '').toUpperCase();
              const isPro = (p as any).plan === 'pro';

              if (audience === 'founders' && role !== 'FOUNDER') continue;
              if (audience === 'investors' && role !== 'INVESTOR') continue;
              if (audience === 'pro' && !isPro) continue;

              recipientSet.add(em);
            }
          }
        }
      }

      const recipients = Array.from(recipientSet).slice(0, 500);
      if (recipients.length === 0) {
        return res.status(400).json({
          error: 'No active, subscribed recipients match the selected audience.',
        });
      }

      const origin = resolveSiteOrigin(req);
      let sentCount = 0;
      let failedCount = 0;
      let firstDeliveryError: any = null;

      // Send in small concurrent batches of 5
      const BATCH_SIZE = 5;
      for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
        const batch = recipients.slice(i, i + BATCH_SIZE);
        const results = await Promise.allSettled(
          batch.map(async (recipientEmail) => {
            const unsubUrl = `${origin}/api/newsletter/unsubscribe?token=${encodeURIComponent(
              createUnsubscribeToken(recipientEmail)
            )}`;
            const rendered = renderNewsletterEmail({
              subject: audience === 'test' ? `[TEST] ${cleanSubject}` : cleanSubject,
              preheader: cleanPreheader,
              headline: cleanHeadline,
              body: rawBody,
              ctaLabel: cleanCtaLabel,
              ctaUrl: cleanCtaUrl || undefined,
              unsubscribeUrl: audience === 'test' ? undefined : unsubUrl,
              siteUrl: origin,
              badge: cleanBadge,
              templateStyle,
            });
            await sendSmtpEmail({
              to: recipientEmail,
              subject: rendered.subject,
              text: rendered.text,
              html: rendered.html,
              headers:
                audience === 'test'
                  ? undefined
                  : {
                      'List-Unsubscribe': `<${unsubUrl}>`,
                      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
                    },
            });
          })
        );

        for (const r of results) {
          if (r.status === 'fulfilled') {
            sentCount += 1;
          } else {
            failedCount += 1;
            if (!firstDeliveryError) firstDeliveryError = r.reason;
          }
        }
      }

      if (sentCount === 0 && firstDeliveryError) {
        const formatted = formatSmtpDeliveryError(
          firstDeliveryError,
          'Failed to send newsletter due to SMTP delivery error.'
        );
        return res.status(formatted.status).json({ error: formatted.message });
      }

      const nowIso = new Date().toISOString();
      const finalStatus: NewsletterCampaign['status'] =
        failedCount === 0 ? 'sent' : sentCount > 0 ? 'partial' : 'failed';

      let savedCampaign: NewsletterCampaign | null = null;
      if (audience !== 'test') {
        const campaignPayload = {
          subject: cleanSubject,
          preheader: cleanPreheader || null,
          headline: cleanHeadline,
          body: rawBody,
          cta_label: cleanCtaLabel || null,
          cta_url: cleanCtaUrl || null,
          audience,
          recipient_count: recipients.length,
          sent_count: sentCount,
          failed_count: failedCount,
          status: finalStatus,
          sent_by_email: callerEmail,
          sent_at: nowIso,
          updated_at: nowIso,
        };
        try {
          const existingDraftId = isValidUuid(body?.draftId) ? String(body.draftId) : null;
          const campQuery = existingDraftId
            ? db
                .from('newsletter_campaigns')
                .update(campaignPayload)
                .eq('id', existingDraftId)
                .select('*')
                .maybeSingle()
            : db
                .from('newsletter_campaigns')
                .insert({ ...campaignPayload, created_at: nowIso })
                .select('*')
                .maybeSingle();
          const { data: campRow, error: campErr } = await campQuery;
          if (!campErr && campRow) {
            savedCampaign = mapCampaignRow(campRow);
          }
        } catch {
          // Non-fatal if campaigns table doesn't exist yet
        }

        // Best-effort audit log entry
        try {
          await db.from('audit_logs').insert({
            id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            admin_email: callerEmail,
            action: 'NEWSLETTER_SENT',
            details: `Sent "${cleanSubject}" to ${audience} (${sentCount}/${recipients.length} delivered)`,
            timestamp: nowIso,
          });
        } catch {
          // Non-fatal
        }
      }

      return res.status(200).json({
        success: true,
        audience,
        recipientCount: recipients.length,
        sentCount,
        failedCount,
        status: finalStatus,
        campaign: savedCampaign,
      });
    }

    return res.status(400).json({ error: 'Unsupported newsletter management action.' });
  } catch (err: any) {
    console.warn('[Newsletter] POST manage error:', err?.message || err);
    return res.status(500).json({ error: 'Failed to process newsletter request.' });
  }
}
