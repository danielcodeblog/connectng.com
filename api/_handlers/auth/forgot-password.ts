import crypto from 'crypto';
import {
  applySecurityAndCors,
  checkRateLimit,
  createAdminSupabase,
  EMAIL_REGEX,
  formatSmtpDeliveryError,
  hashAuthOtp,
  isOtpSecretConfigured,
  isSmtpConfigured,
  isValidUuid,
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
      'forgot_pw_req',
      15,
      15 * 60 * 1000,
      'Too many password reset requests. Please wait a few minutes and try again.'
    )
  ) {
    return;
  }

  try {
    const body = await parseJsonBody(req);
    const { email } = body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 254) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const adminSupabase = createAdminSupabase();
    if (!adminSupabase || !isSmtpConfigured() || !isOtpSecretConfigured()) {
      const missing: string[] = [];
      if (!adminSupabase) {
        missing.push('SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY');
      }
      if (!isSmtpConfigured()) {
        missing.push('GMAIL_USER (or SMTP_USER) and GMAIL_APP_PASSWORD (or SMTP_PASS)');
      }
      if (!isOtpSecretConfigured()) {
        missing.push('OTP_SECRET (or SUPABASE_SERVICE_ROLE_KEY)');
      }
      console.warn('[ForgotPassword] Missing required server configuration:', missing);
      return res.status(503).json({
        error: `Password reset code delivery is not configured on this server. Missing: ${missing.join('; ')}.`,
      });
    }

    let matchedUserId: string | undefined;
    const { data: profileRow } = await adminSupabase
      .from('profiles')
      .select('id')
      .eq('email', cleanEmail)
      .maybeSingle();
    if (profileRow?.id && isValidUuid(profileRow.id)) {
      matchedUserId = profileRow.id;
    } else {
      // Fallback lookup for auth.users accounts without a profile row (never sends email or exposes link)
      const { data: linkData, error: linkErr } = await adminSupabase.auth.admin.generateLink({
        type: 'recovery',
        email: cleanEmail,
      });
      if (linkErr) {
        const errCode = String((linkErr as any)?.code || '').toLowerCase();
        const errMsg = String(linkErr.message || '');
        const isUserNotFound =
          (linkErr as any)?.status === 404 ||
          errCode === 'user_not_found' ||
          /user not found|no user|not found/i.test(errMsg);
        if (!isUserNotFound) {
          console.error('[ForgotPassword] user lookup failed:', {
            status: (linkErr as any)?.status,
            code: errCode || undefined,
            message: errMsg,
          });
          return res.status(502).json({ error: 'Password reset service is temporarily unavailable.' });
        }
      } else if (linkData?.user?.id && isValidUuid(linkData.user.id)) {
        matchedUserId = linkData.user.id;
      }
    }

    const challengeId = crypto.randomUUID();
    const otpCode = crypto.randomInt(100000, 1000000).toString();
    const now = Date.now();
    const challengeToken = sealChallenge({
      challengeId,
      mode: 'reset_password',
      email: cleanEmail,
      codeHash: hashAuthOtp(challengeId, otpCode),
      expiresAt: now + 10 * 60 * 1000,
      attempts: 0,
      resends: 0,
      lastSentAt: now,
      userId: matchedUserId,
      payload: { purpose: 'reset_password' },
    });

    if (matchedUserId) {
      await sendAuthCodeEmail(cleanEmail, otpCode, 'reset_password');
    }

    // Generic challenge response prevents account enumeration
    return res.status(200).json({
      success: true,
      challengeId,
      challengeToken,
      email: cleanEmail,
      expiresInSeconds: 600,
    });
  } catch (err: any) {
    const formatted = formatSmtpDeliveryError(err, 'Failed to send password reset code email.');
    return res.status(formatted.status).json({ error: formatted.message });
  }
}
