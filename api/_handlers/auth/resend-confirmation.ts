import {
  applySecurityAndCors,
  checkRateLimit,
  createAdminSupabase,
  EMAIL_REGEX,
  escapeHtml,
  formatSmtpDeliveryError,
  parseJsonBody,
  sanitizeSafeHttpUrl,
  sendSmtpEmail,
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
      'forgot_pw_req',
      15,
      15 * 60 * 1000,
      'Too many confirmation email requests. Please wait a few minutes and try again.'
    )
  ) {
    return;
  }

  try {
    const body = await parseJsonBody(req);
    const { email, redirectTo } = body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 254) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const adminSupabase = createAdminSupabase();
    if (!adminSupabase) {
      return res.status(503).json({ error: 'Server confirmation email delivery is not configured.' });
    }

    const safeRedirect =
      sanitizeSafeHttpUrl(redirectTo, 250) ||
      sanitizeSafeHttpUrl(req.headers?.origin, 250) ||
      sanitizeSafeHttpUrl(process.env.APP_URL, 250) ||
      undefined;

    const { data: linkData, error: linkErr } = await adminSupabase.auth.admin.generateLink({
      type: 'magiclink',
      email: cleanEmail,
      ...(safeRedirect ? { options: { redirectTo: safeRedirect } } : {}),
    });

    const actionLink = linkData?.properties?.action_link;
    if (!linkErr && actionLink) {
      const subject = 'Confirm Your ConnectUp Account';
      const text = `Welcome to ConnectUp!\n\nClick the link below to confirm your email address and activate your account:\n${actionLink}\n\nIf you did not create an account on ConnectUp, you can safely ignore this email.`;
      const html = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; padding: 32px 24px; color: #18181b; background: #ffffff; border: 1px solid #e4e4e7;">
        <div style="margin-bottom: 24px;">
          <span style="font-size: 22px; font-weight: 800; letter-spacing: -0.03em; color: #18181b;">connect<span style="color: #f59e0b;">up</span></span>
        </div>
        <h2 style="margin: 0 0 12px 0; font-size: 20px; font-weight: 700; color: #09090b;">Confirm Your Email</h2>
        <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.6; color: #52525b;">Click the button below to confirm your email address and access your ConnectUp account:</p>
        <div style="margin-bottom: 24px;">
          <a href="${escapeHtml(actionLink)}" style="display: inline-block; background: #eab308; color: #09090b; font-weight: 700; font-size: 14px; text-decoration: none; padding: 12px 24px;">Confirm Email</a>
        </div>
        <p style="margin: 0; font-size: 12px; color: #a1a1aa;">If you did not create an account, you can safely ignore this email.</p>
      </div>`;

      await sendSmtpEmail({
        to: cleanEmail,
        subject,
        text,
        html,
      });
    }

    // Generic success prevents account enumeration
    return res.status(200).json({ success: true });
  } catch (err: any) {
    const formatted = formatSmtpDeliveryError(err, 'Failed to send confirmation email.');
    return res.status(formatted.status).json({ error: formatted.message });
  }
}
