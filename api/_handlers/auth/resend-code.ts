import crypto from 'crypto';
import {
  applySecurityAndCors,
  checkRateLimit,
  formatSmtpDeliveryError,
  hashAuthOtp,
  isValidUuid,
  parseJsonBody,
  sealChallenge,
  sendAuthCodeEmail,
  unsealChallenge,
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
    const { challengeId, challengeToken } = body || {};
    if (!isValidUuid(challengeId)) {
      return res.status(400).json({ error: 'Invalid verification session.' });
    }

    const challenge = unsealChallenge(challengeToken);
    const now = Date.now();
    if (!challenge || challenge.challengeId !== challengeId || now > challenge.expiresAt) {
      return res.status(404).json({ error: 'Verification session expired. Please submit your details again.' });
    }

    if (now - challenge.lastSentAt < 30 * 1000) {
      const waitSec = Math.ceil((30 * 1000 - (now - challenge.lastSentAt)) / 1000);
      return res.status(429).json({ error: `Please wait ${waitSec} seconds before requesting another code.` });
    }

    if (challenge.resends >= 3) {
      return res.status(429).json({ error: 'Maximum resend attempts reached. Please start over.' });
    }

    const newCode = crypto.randomInt(100000, 1000000).toString();
    const updatedToken = sealChallenge({
      ...challenge,
      codeHash: hashAuthOtp(challengeId, newCode),
      attempts: 0,
      resends: challenge.resends + 1,
      lastSentAt: now,
      expiresAt: now + 10 * 60 * 1000,
    });

    if (challenge.mode !== 'reset_password' || challenge.userId) {
      await sendAuthCodeEmail(challenge.email, newCode, challenge.mode);
    }

    return res.status(200).json({
      success: true,
      challengeToken: updatedToken,
      expiresInSeconds: 600,
    });
  } catch (err: any) {
    const meta = err?.smtpMeta || {};
    console.warn(
      `[Auth] Serverless Resend SMTP delivery issue (${meta.host || 'smtp.gmail.com'}:${meta.port || 465}, ${meta.userSource || 'SMTP_USER'}+${meta.passSource || 'SMTP_PASS'}):`,
      String(err?.message || '')
    );
    const formatted = formatSmtpDeliveryError(
      err,
      'Failed to resend verification code email. Please check Gmail SMTP configuration and try again.'
    );
    return res.status(formatted.status).json({ error: formatted.message });
  }
}
