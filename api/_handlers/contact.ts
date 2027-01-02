import {
  applySecurityAndCors,
  checkRateLimit,
  EMAIL_REGEX,
  escapeHtml,
  formatSmtpDeliveryError,
  parseJsonBody,
  sendSmtpEmail,
} from '../_lib/authOtp.js';

const SUPPORT_EMAIL = 'support@connectupp.com';

const sanitizeSingleLine = (value: unknown, maxLen: number): string =>
  String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, maxLen);

export default async function handler(req: any, res: any) {
  if (!applySecurityAndCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (
    !checkRateLimit(
      req,
      res,
      'contact',
      5,
      15 * 60 * 1000,
      'Too many contact requests sent. Please wait a few minutes and try again.'
    )
  ) {
    return;
  }

  try {
    const body = await parseJsonBody(req);
    const cleanName = sanitizeSingleLine(body?.name, 120);
    const cleanEmail = sanitizeSingleLine(body?.email, 254).toLowerCase();
    const rawMessage = typeof body?.message === 'string' ? body.message.trim() : '';
    const cleanMessage = rawMessage.slice(0, 4000);

    if (!cleanName) {
      return res.status(400).json({ error: 'Please enter your name.' });
    }
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail) || /[\r\n]/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!cleanMessage) {
      return res.status(400).json({ error: 'Please enter a message.' });
    }

    const subject = `ConnectUp Contact Inquiry from ${cleanName}`.slice(0, 150);
    const text = [
      'New Contact Inquiry on ConnectUp',
      '',
      `Name: ${cleanName}`,
      `Email: ${cleanEmail}`,
      '',
      'Message:',
      cleanMessage,
    ].join('\n');

    const safeMessageHtml = escapeHtml(cleanMessage).replace(/\r?\n/g, '<br />');
    const html = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 28px 24px; color: #18181b; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 12px;">
      <div style="margin-bottom: 20px;">
        <span style="font-size: 20px; font-weight: 800; letter-spacing: -0.03em; color: #18181b;">connect<span style="color: #f59e0b;">up</span></span>
      </div>
      <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #09090b;">New Contact Page Inquiry</h2>
      <div style="background: #fafafa; border: 1px solid #e4e4e7; border-radius: 10px; padding: 16px; margin-bottom: 20px;">
        <p style="margin: 0 0 8px 0; font-size: 14px;"><strong>Name:</strong> ${escapeHtml(cleanName)}</p>
        <p style="margin: 0; font-size: 14px;"><strong>Reply-To Email:</strong> <a href="mailto:${escapeHtml(cleanEmail)}" style="color: #18181b;">${escapeHtml(cleanEmail)}</a></p>
      </div>
      <div style="font-size: 14px; line-height: 1.65; color: #27272a; padding: 16px; background: #FFFCF0; border: 1px solid #FFF2C2; border-radius: 10px;">
        ${safeMessageHtml}
      </div>
      <p style="margin: 20px 0 0 0; font-size: 12px; color: #71717a;">Delivered via ConnectUp Contact Form to ${SUPPORT_EMAIL}</p>
    </div>`;

    await sendSmtpEmail({
      to: SUPPORT_EMAIL,
      replyTo: cleanEmail,
      subject,
      text,
      html,
    });

    return res.status(200).json({ success: true });
  } catch (error: any) {
    const meta = error?.smtpMeta || {};
    console.warn(
      `[Contact] Serverless SMTP delivery issue (${meta.host || 'smtp.gmail.com'}:${meta.port || 465}):`,
      error?.message || error
    );
    const formatted = formatSmtpDeliveryError(error, 'Failed to send your message. Please try again shortly.');
    return res.status(formatted.status).json({ error: formatted.message });
  }
}
