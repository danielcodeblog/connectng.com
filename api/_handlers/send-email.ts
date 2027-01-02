import {
  applySecurityAndCors,
  checkRateLimit,
  createAdminSupabase,
  createUserScopedSupabase,
  EMAIL_REGEX,
  escapeHtml,
  formatSmtpDeliveryError,
  isValidUuid,
  parseJsonBody,
  sendSmtpEmail,
} from '../_lib/authOtp.js';

const sanitizeLine = (value: unknown, maxLen = 200): string =>
  String(value ?? '').replace(/[\r\n]/g, ' ').trim().slice(0, maxLen);

const sanitizeSafeHttpUrl = (raw: unknown, maxLen = 500): string | null => {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return null;
  if (/^(javascript|vbscript|data|file|about|blob):/i.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? '' : `https://${trimmed}`);
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || parsed.hostname.includes(' ')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
};

export default async function handler(req: any, res: any) {
  if (!applySecurityAndCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (
    !checkRateLimit(
      req,
      res,
      'send_email',
      15,
      15 * 60 * 1000,
      'Too many notification emails sent. Please wait a few minutes and try again.'
    )
  ) {
    return;
  }

  try {
    const authHeader = String(req.headers?.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const adminSupabase = createAdminSupabase();
    const dbSupabase = adminSupabase || createUserScopedSupabase(token);
    if (!dbSupabase) {
      return res.status(503).json({
        error:
          'Database service unavailable: set VITE_SUPABASE_URL and either SUPABASE_SERVICE_ROLE_KEY or VITE_SUPABASE_ANON_KEY on your server environment.',
      });
    }

    const { data: userData, error: userErr } = await dbSupabase.auth.getUser(token);
    const user = userData?.user;
    if (userErr || !user || !isValidUuid(user.id)) {
      return res.status(401).json({ error: 'Invalid or expired authentication session' });
    }

    const body = await parseJsonBody(req);
    const { type, recipientId, to, data } = body || {};
    const allowedTypes = ['comment', 'message', 'meeting_scheduled', 'meeting_updated'];
    if (!type || typeof type !== 'string' || !allowedTypes.includes(type)) {
      return res.status(400).json({ error: 'Invalid or unsupported notification email type' });
    }

    let cleanTo = '';

    if (type === 'comment' || type === 'message') {
      if (!isValidUuid(recipientId) || recipientId === user.id) {
        return res.status(400).json({ error: 'Valid target recipientId is required' });
      }

      if (type === 'message') {
        const { data: sharedChat } = await dbSupabase
          .from('chats')
          .select('id')
          .or(`and(startup_id.eq.${user.id},investor_id.eq.${recipientId}),and(startup_id.eq.${recipientId},investor_id.eq.${user.id})`)
          .limit(1)
          .maybeSingle();
        if (!sharedChat) {
          return res.status(403).json({ error: 'Cannot notify a user outside an active conversation' });
        }
      } else {
        const postId = data?.postId;
        if (!isValidUuid(postId)) {
          return res.status(400).json({ error: 'Valid postId is required for comment notifications' });
        }
        const { data: postRow } = await dbSupabase
          .from('community_posts')
          .select('id, author_id, user_id')
          .eq('id', postId)
          .maybeSingle();
        const postOwner = (postRow as any)?.author_id || (postRow as any)?.user_id;
        if (!postRow || postOwner !== recipientId) {
          return res.status(403).json({ error: 'Target recipient does not match post author' });
        }
        const { data: commentRow } = await dbSupabase
          .from('community_comments')
          .select('id')
          .eq('post_id', postId)
          .or(`author_id.eq.${user.id},user_id.eq.${user.id}`)
          .limit(1)
          .maybeSingle();
        if (!commentRow) {
          return res.status(403).json({ error: 'No matching comment found for this notification' });
        }
      }

      const { data: recipientProfile } = await dbSupabase
        .from('profiles')
        .select('email, last_seen')
        .eq('id', recipientId)
        .maybeSingle();
      if (type === 'message' && (recipientProfile as any)?.last_seen) {
        const lastSeenMs = new Date((recipientProfile as any).last_seen).getTime();
        if (Number.isFinite(lastSeenMs) && (Date.now() - lastSeenMs) < 5 * 60 * 1000) {
          return res.status(200).json({ success: true, skipped: true, reason: 'recipient_online' });
        }
      }
      if (!(recipientProfile as any)?.email) {
        if (!adminSupabase) {
          return res.status(503).json({
            error: 'Server requires SUPABASE_SERVICE_ROLE_KEY to look up another member email for notifications.',
          });
        }
        return res.status(404).json({ error: 'Recipient email not found' });
      }
      cleanTo = String((recipientProfile as any).email).trim().toLowerCase();
    } else {
      if (!to || typeof to !== 'string') {
        return res.status(400).json({ error: 'Valid recipient email address is required' });
      }
      cleanTo = to.trim().toLowerCase();

      const isMissingColErr = (err: any) => {
        const msg = String(err?.message || '').toLowerCase();
        return Boolean(err && (msg.includes('column') || msg.includes('schema cache')));
      };

      const { data: callerMeetings, error: meetingsErr } = await dbSupabase
        .from('meetings')
        .select('id, guest_email')
        .or(`user_id.eq.${user.id},startup_id.eq.${user.id},investor_id.eq.${user.id}`);

      let meetingRows = callerMeetings;
      if (isMissingColErr(meetingsErr)) {
        const fallbackUserId = await dbSupabase
          .from('meetings')
          .select('id, guest_email')
          .eq('user_id', user.id);
        if (!isMissingColErr(fallbackUserId.error)) {
          meetingRows = fallbackUserId.data;
        } else {
          const fallbackParticipants = await dbSupabase
            .from('meetings')
            .select('id, guest_email')
            .or(`startup_id.eq.${user.id},investor_id.eq.${user.id}`);
          meetingRows = fallbackParticipants.data;
        }
      }

      const hasVerifiedMeeting =
        Array.isArray(meetingRows) &&
        meetingRows.some(
          (m: any) => String(m.guest_email || '').trim().toLowerCase() === cleanTo
        );
      if (!hasVerifiedMeeting) {
        return res.status(403).json({ error: 'Cannot send meeting notification to an unverified recipient' });
      }
    }

    if (!EMAIL_REGEX.test(cleanTo) || cleanTo.length > 254) {
      return res.status(400).json({ error: 'Invalid recipient email format' });
    }

    const d = data && typeof data === 'object' ? data : {};
    let cleanSubject = 'Notification from ConnectUp';
    let safeText = '';
    let safeHtml = '';

    if (type === 'comment') {
      const preview = sanitizeLine(d.preview, 300);
      cleanSubject = 'New Comment on ConnectUp';
      safeText = `You have a new comment on your post: "${preview}"`;
      safeHtml = `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a;"><h3>New Comment</h3><p>You have a new comment on your ConnectUp post:</p><blockquote>${escapeHtml(preview)}</blockquote></div>`;
    } else if (type === 'message') {
      const preview = sanitizeLine(d.preview, 300);
      cleanSubject = 'New Message on ConnectUp';
      safeText = `You received a new message on ConnectUp${preview ? `: "${preview}"` : '.'}`;
      safeHtml = `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a;"><h3>New Message</h3><p>You received a new message on ConnectUp${preview ? `: <strong>${escapeHtml(preview)}</strong>` : '.'}</p></div>`;
    } else {
      const guestName = sanitizeLine(d.guestName || 'there', 100);
      const organizerName = sanitizeLine(d.organizerName || 'A ConnectUp user', 100);
      const title = sanitizeLine(d.title || 'ConnectUp Meeting', 120);
      const formattedDate = sanitizeLine(d.formattedDate || '', 80);
      const meetingType = sanitizeLine(d.meetingType || 'Video Call', 60);
      const safeMeetingLink = sanitizeSafeHttpUrl(d.meetingLink, 500);
      const isUpdate = type === 'meeting_updated';

      cleanSubject = `${isUpdate ? 'Meeting Updated' : 'Meeting Scheduled'}: ${title}`.slice(0, 150);
      safeText = `Hi ${guestName},\n\n${organizerName} has ${isUpdate ? 'updated a' : 'scheduled a'} meeting with you.\n\nTitle: ${title}\nDate: ${formattedDate}\nType: ${meetingType}${safeMeetingLink ? `\nLink: ${safeMeetingLink}` : ''}`;
      safeHtml = `<div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
        <h2 style="color: #000; font-size: 24px; font-weight: 800;">${isUpdate ? 'Meeting Updated' : 'Meeting Scheduled'}</h2>
        <p>Hi <strong>${escapeHtml(guestName)}</strong>,</p>
        <p><strong>${escapeHtml(organizerName)}</strong> has ${isUpdate ? 'updated a' : 'scheduled a'} meeting with you on <strong>ConnectUp</strong>.</p>
        <div style="background-color: #FFFCF0; padding: 24px; border-radius: 16px; border: 1px solid #FFF2C2; margin: 24px 0;">
          <p style="margin: 0 0 10px 0;"><strong>Title:</strong> ${escapeHtml(title)}</p>
          <p style="margin: 0 0 10px 0;"><strong>Date:</strong> ${escapeHtml(formattedDate)}</p>
          <p style="margin: 0;"><strong>Type:</strong> ${escapeHtml(meetingType)}</p>
          ${safeMeetingLink ? `<p style="margin: 10px 0 0 0;"><strong>Link:</strong> <a href="${escapeHtml(safeMeetingLink)}" style="color: #000; font-weight: bold;">Join Meeting</a></p>` : ''}
        </div>
        <p style="font-size: 12px; color: #a1a1aa;">Sent via ConnectUp</p>
      </div>`;
    }

    await sendSmtpEmail({
      to: cleanTo,
      subject: cleanSubject,
      text: safeText,
      html: safeHtml,
    });

    return res.status(200).json({ success: true });
  } catch (error: any) {
    const meta = error?.smtpMeta || {};
    console.warn(
      `[Email] Serverless SMTP delivery issue (${meta.host || 'smtp.gmail.com'}:${meta.port || 465}):`,
      error?.message || error
    );
    const formatted = formatSmtpDeliveryError(error, 'Failed to send email due to delivery error');
    return res.status(formatted.status).json({ error: formatted.message });
  }
}
