import {
  applySecurityAndCors,
  checkRateLimit,
  createAdminSupabase,
  isValidUuid,
  parseJsonBody,
  sealChallenge,
  unsealChallenge,
  verifyAuthOtp,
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
      'auth_code_verify',
      30,
      15 * 60 * 1000,
      'Too many verification attempts. Please wait before trying again.'
    )
  ) {
    return;
  }

  try {
    const body = await parseJsonBody(req);
    const { challengeId, challengeToken, code, newPassword } = body || {};
    const cleanCode = typeof code === 'string' ? code.replace(/\s+/g, '').trim() : '';

    if (!isValidUuid(challengeId) || !/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({ error: 'Please enter the 6-digit reset code sent to your email.' });
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
    }

    const adminSupabase = createAdminSupabase();
    if (!adminSupabase) {
      console.warn('[ResetPassword] Missing SUPABASE_URL (or VITE_SUPABASE_URL) and/or SUPABASE_SERVICE_ROLE_KEY');
      return res.status(503).json({
        error: 'Password reset service is not configured on this server. Missing: SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.',
      });
    }

    const challenge = unsealChallenge(challengeToken);
    const now = Date.now();
    if (!challenge || challenge.mode !== 'reset_password' || challenge.challengeId !== challengeId || now > challenge.expiresAt) {
      return res.status(400).json({ error: 'Reset code expired or invalid. Please request a new code.' });
    }

    if (challenge.attempts >= 5) {
      return res.status(429).json({ error: 'Too many invalid attempts. Please request a new reset code.' });
    }

    const isMatch = Boolean(challenge.userId) && verifyAuthOtp(challengeId, cleanCode, challenge.codeHash);
    if (!isMatch) {
      const nextAttempts = challenge.attempts + 1;
      if (nextAttempts >= 5) {
        return res.status(429).json({ error: 'Too many invalid attempts. Please request a new reset code.' });
      }
      const updatedToken = sealChallenge({ ...challenge, attempts: nextAttempts });
      return res.status(401).json({
        error: 'Invalid reset code. Please check your email and try again.',
        challengeToken: updatedToken,
      });
    }

    const { data: userRes, error: getUserErr } = await adminSupabase.auth.admin.getUserById(challenge.userId!);
    if (getUserErr || !userRes?.user) {
      return res.status(400).json({ error: 'Unable to reset password. Please request a new code.' });
    }
    const existingAppMeta =
      userRes.user.app_metadata && typeof userRes.user.app_metadata === 'object'
        ? userRes.user.app_metadata
        : {};
    if (existingAppMeta.last_reset_challenge_id === challengeId) {
      return res.status(400).json({ error: 'This reset code has already been used. Please request a new code.' });
    }

    const { error: updateErr } = await adminSupabase.auth.admin.updateUserById(challenge.userId!, {
      password: newPassword,
      app_metadata: {
        ...existingAppMeta,
        last_reset_challenge_id: challengeId,
      },
    });
    if (updateErr) {
      console.error('[ResetPassword] Serverless updateUserById failed:', updateErr.message);
      return res.status(400).json({ error: updateErr.message || 'Unable to update password.' });
    }

    return res.status(200).json({ success: true });
  } catch (err: any) {
    console.error('Auth reset-password error:', err?.message || err);
    return res.status(500).json({ error: 'Failed to reset password.' });
  }
}
