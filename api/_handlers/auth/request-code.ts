import crypto from 'crypto';
import {
  applySecurityAndCors,
  checkRateLimit,
  createAdminSupabase,
  createEphemeralSupabase,
  EMAIL_REGEX,
  formatSmtpDeliveryError,
  hashAuthOtp,
  isOtpSecretConfigured,
  parseJsonBody,
  sealChallenge,
  sendAuthCodeEmail,
} from '../../_lib/authOtp.js';

export default async function handler(req: any, res: any) {
  if (!applySecurityAndCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (
    !checkRateLimit(
      req,
      res,
      'auth_code_req',
      25,
      15 * 60 * 1000,
      'Too many verification code requests. Please wait a few minutes and try again.'
    )
  ) {
    return;
  }

  try {
    const body = await parseJsonBody(req);
    const { mode, email, password, metadata } = body || {};
    if (mode !== 'signin' && mode !== 'signup') {
      return res.status(400).json({ error: 'Invalid authentication mode' });
    }

    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 254) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.length === 0) {
      return res.status(400).json({ error: 'Password cannot be blank.' });
    }

    if (!isOtpSecretConfigured()) {
      return res.status(503).json({
        error: 'Verification service is missing server signing secret (set OTP_SECRET or SUPABASE_SERVICE_ROLE_KEY).',
      });
    }

    const ephemeralClient = createEphemeralSupabase();
    if (!ephemeralClient) {
      return res.status(503).json({ error: 'Authentication service is unavailable.' });
    }
    const adminSupabase = createAdminSupabase();

    const challengeId = crypto.randomUUID();
    let userId: string | undefined;
    let payload: Record<string, any>;

    if (mode === 'signin') {
      const { data: authData, error: authError } = await ephemeralClient.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (authError || !authData?.user || !authData?.session) {
        const msg = (authError?.message || '').toLowerCase();
        if (msg.includes('email not confirmed')) {
          return res.status(403).json({ error: 'Please confirm your login email first.' });
        }
        if (
          msg.includes('fetch failed') ||
          msg.includes('network') ||
          msg.includes('timeout') ||
          (typeof (authError as any)?.status === 'number' && (authError as any).status >= 500)
        ) {
          return res.status(503).json({ error: 'Authentication service is temporarily unreachable. Please try again.' });
        }
        return res.status(401).json({
          error: 'Incorrect password or email address. Please verify your details or use the Reset Password feature.',
        });
      }

      userId = authData.user.id;
      payload = {
        access_token: authData.session.access_token,
        refresh_token: authData.session.refresh_token,
      };
    } else {
      if (password.length < 6) {
        return res.status(400).json({ error: 'For security, your password must contain at least 6 characters.' });
      }
      const rawMeta = metadata && typeof metadata === 'object' ? metadata : {};
      const fullName = String(rawMeta.full_name || '').trim().slice(0, 120);
      const parsedAge = Number(rawMeta.age);
      if (!fullName) {
        return res.status(400).json({ error: 'Please provide your full name to set up your profile.' });
      }
      if (!Number.isInteger(parsedAge) || parsedAge < 18 || parsedAge > 120) {
        return res.status(400).json({ error: 'Please enter a valid age (must be 18 or older).' });
      }
      const requestedRole = String(rawMeta.role || 'INVESTOR').trim().toUpperCase();
      const safeRole = requestedRole === 'FOUNDER' ? 'FOUNDER' : 'INVESTOR';

      if (adminSupabase) {
        const { data: existingProfile } = await adminSupabase
          .from('profiles')
          .select('id')
          .eq('email', cleanEmail)
          .maybeSingle();
        if (existingProfile) {
          return res.status(409).json({ error: 'This email is already in use. Please sign in instead.' });
        }
      }

      payload = {
        password,
        metadata: {
          full_name: fullName,
          role: safeRole,
          title: String(rawMeta.title || '').trim().slice(0, 120),
          location: String(rawMeta.location || '').trim().slice(0, 120),
          age: parsedAge,
        },
      };
    }

    const otpCode = crypto.randomInt(100000, 1000000).toString();
    const now = Date.now();
    const challengeToken = sealChallenge({
      challengeId,
      mode,
      email: cleanEmail,
      codeHash: hashAuthOtp(challengeId, otpCode),
      expiresAt: now + 10 * 60 * 1000,
      attempts: 0,
      resends: 0,
      lastSentAt: now,
      userId,
      payload,
    });

    try {
      await sendAuthCodeEmail(cleanEmail, otpCode, mode);
    } catch (mailErr: any) {
      const meta = mailErr?.smtpMeta || {};
      console.warn(
        `[Auth] Serverless SMTP delivery issue (${meta.host || 'smtp.gmail.com'}:${meta.port || 465}, ${meta.userSource || 'SMTP_USER'}+${meta.passSource || 'SMTP_PASS'}):`,
        String(mailErr?.message || '')
      );
      const formatted = formatSmtpDeliveryError(
        mailErr,
        'Failed to send verification code email. Please check Gmail SMTP configuration and try again.'
      );
      return res.status(formatted.status).json({ error: formatted.message });
    }

    return res.status(200).json({
      success: true,
      challengeId,
      challengeToken,
      mode,
      email: cleanEmail,
      expiresInSeconds: 600,
    });
  } catch (err: any) {
    console.error('Auth request-code error:', err?.message || err);
    return res.status(500).json({ error: 'Failed to initiate verification code' });
  }
}
