/**
 * Shared browser-safe Newsletter types, templates, sanitizers, and email HTML builder.
 * Imported by both AdminNewsletterManager (client) and server.ts / api/newsletter/* (server).
 */

export type NewsletterAudience =
  | 'subscribers'
  | 'all_active'
  | 'founders'
  | 'investors'
  | 'pro'
  | 'all_and_subscribers'
  | 'test';

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name?: string | null;
  role?: string | null;
  source: string;
  status: 'subscribed' | 'unsubscribed';
  subscribedAt: string;
  unsubscribedAt?: string | null;
}

export interface NewsletterCampaign {
  id: string;
  subject: string;
  preheader?: string;
  headline: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  audience: NewsletterAudience;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  status: 'draft' | 'sending' | 'sent' | 'partial' | 'failed';
  sentByEmail: string;
  sentAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface NewsletterAudienceOption {
  id: NewsletterAudience;
  label: string;
  description: string;
}

export const NEWSLETTER_AUDIENCE_OPTIONS: NewsletterAudienceOption[] = [
  {
    id: 'subscribers',
    label: 'Newsletter Subscribers',
    description: 'Opted-in subscribers from the blog & admin list',
  },
  {
    id: 'all_active',
    label: 'All Active Members',
    description: 'All active Founders, Investors & platform accounts',
  },
  {
    id: 'founders',
    label: 'Founders Only',
    description: 'Active startup founders building on ConnectUp',
  },
  {
    id: 'investors',
    label: 'Investors Only',
    description: 'Active angels, scouts, and VC backers',
  },
  {
    id: 'pro',
    label: 'Pro Connect Members',
    description: 'Active paying & trial Pro members',
  },
  {
    id: 'all_and_subscribers',
    label: 'Everyone (Members + Subscribers)',
    description: 'Combined deduplicated active audience',
  },
  {
    id: 'test',
    label: 'Single Test Email',
    description: 'Send a preview to one address before broadcasting',
  },
];

export type NewsletterTemplateStyle = 'editorial' | 'executive' | 'founder_note';

export interface NewsletterTemplateStyleOption {
  id: NewsletterTemplateStyle;
  label: string;
  description: string;
}

export const NEWSLETTER_TEMPLATE_STYLES: NewsletterTemplateStyleOption[] = [
  {
    id: 'editorial',
    label: 'Editorial',
    description: 'Warm publication layout with amber rule & clean hierarchy',
  },
  {
    id: 'executive',
    label: 'Executive',
    description: 'High-contrast dark header with crisp white letter body',
  },
  {
    id: 'founder_note',
    label: 'Founder Note',
    description: 'Minimal personal-letter stationery with light masthead',
  },
];

export interface NewsletterStarterTemplate {
  id: string;
  name: string;
  badge: string;
  style: NewsletterTemplateStyle;
  subject: string;
  preheader: string;
  headline: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
}

export const NEWSLETTER_TEMPLATES: NewsletterStarterTemplate[] = [
  {
    id: 'deal_dispatch',
    name: 'Weekly Dispatch',
    badge: 'WEEKLY DISPATCH',
    style: 'editorial',
    subject: 'ConnectUp Dispatch: High-conviction startups raising this week',
    preheader: 'Fresh pre-seed & seed pitches, founder milestones, and investor activity across ConnectUp.',
    headline: 'This week inside the ConnectUp ecosystem.',
    body: `Hello builders and backers,

Here is what stood out across ConnectUp over the past seven days as founders and early-stage investors connect directly without warm-intro bottlenecks.

## Ecosystem Highlights
- **New structured pitches**: Early-stage teams in AI infrastructure, fintech, and climate published live 60-second pitch intros.
- **Direct investor matches**: Active angels and micro-VCs moved directly from pitch review to scheduled diligence calls.
- **Runway & readiness tools**: Founders updated quarterly traction metrics and equity scenarios ahead of upcoming raises.

> "Clarity in your first 90 seconds beats a 30-slide deck. Investors want to see the problem, proof of traction, and the round ask upfront."

---

## Featured Reading
Explore our latest playbooks on closing seed rounds without warm intros on the [ConnectUp Editorial Blog](https://connectupp.com/blog).`,
    ctaLabel: 'Explore ConnectUp Blog',
    ctaUrl: 'https://connectupp.com/blog',
  },
  {
    id: 'product_update',
    name: 'Product Release',
    badge: 'PRODUCT UPDATE',
    style: 'executive',
    subject: 'What is new on ConnectUp: faster matching & cleaner diligence',
    preheader: 'New tools to help founders sharpen their pitch and investors evaluate aligned deals.',
    headline: 'Built to help you raise faster and back sooner.',
    body: `We shipped a set of focused improvements to make discovery, pitching, and follow-up even smoother across ConnectUp.

## What Just Shipped
1. **Sharper Pitch Readiness**: Guided readiness checks so your executive summary, ask, and metrics answer investor questions upfront.
2. **Faster Direct Messaging**: Seamless transitions from mutual match into direct chat and scheduled diligence calls.
3. **Updated Strategy Playbooks**: Actionable fundraising guides curated directly for pre-seed and seed teams.

---

Log in anytime to review your profile, refine your deck notes, and connect with aligned partners.`,
    ctaLabel: 'Open ConnectUp',
    ctaUrl: 'https://connectupp.com/auth',
  },
  {
    id: 'townhall_invite',
    name: 'Town Hall',
    badge: 'TOWN HALL',
    style: 'founder_note',
    subject: 'You are invited: Upcoming ConnectUp Live Town Hall',
    preheader: 'Join founders and active angels live for candid Q&A and rapid pitch teardowns.',
    headline: 'Join us live for our next ConnectUp Town Hall.',
    body: `We are hosting an interactive Town Hall bringing founders and early-stage investors together for live Q&A and candid pitch feedback.

## Session Agenda
- **Live Pitch Teardowns**: Real-time feedback on positioning, traction signals, and round structure.
- **Investor AMA**: Candid answers on what angels are backing right now and how to run a tight raise.
- **Open Networking**: Connect directly with attendees inside the ConnectUp community feed after the session.

> Open to both active founders preparing a raise and verified early-stage backers looking for high-conviction teams.

Reserve your spot inside the platform before seats fill up.`,
    ctaLabel: 'View Town Hall Schedule',
    ctaUrl: 'https://connectupp.com/auth',
  },
  {
    id: 'blank',
    name: 'Blank',
    badge: 'NEWSLETTER',
    style: 'editorial',
    subject: '',
    preheader: '',
    headline: '',
    body: '',
    ctaLabel: '',
    ctaUrl: 'https://connectupp.com',
  },
];

export const NEWSLETTER_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export function escapeNewsletterHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeNewsletterLine(input: unknown, maxLen = 200): string {
  return String(input ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeNewsletterHttpUrl(raw: unknown, maxLen = 500): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return null;
  if (/^(javascript|vbscript|data|file|about|blob):/i.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
      ? ''
      : `https://${trimmed}`;
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || parsed.hostname.includes(' ')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function renderInlineSegment(rawSegment: string): string {
  let html = escapeNewsletterHtml(rawSegment);
  html = html.replace(
    /`([^`]+)`/g,
    '<code style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:13px;background-color:#f4f4f5;color:#18181b;padding:2px 6px;border-radius:4px;">$1</code>'
  );
  html = html.replace(
    /\*\*([^*]+)\*\*/g,
    '<strong style="color:#09090b;font-weight:700;">$1</strong>'
  );
  html = html.replace(
    /(^|[^*])\*([^*\n]+)\*/g,
    '$1<em style="color:#27272a;font-style:italic;">$2</em>'
  );
  return html;
}

function renderInlineEscapedFormatting(rawLine: string): string {
  const linkRegex = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;
  let result = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(rawLine)) !== null) {
    if (match.index > lastIndex) {
      result += renderInlineSegment(rawLine.slice(lastIndex, match.index));
    }
    const labelHtml = renderInlineSegment(match[1]);
    const safeUrl = sanitizeNewsletterHttpUrl(match[2], 500);
    if (safeUrl) {
      result += `<a href="${escapeNewsletterHtml(safeUrl)}" style="color:#09090b;font-weight:600;text-decoration:underline;text-decoration-color:#FFBF00;text-underline-offset:3px;">${labelHtml}</a>`;
    } else {
      result += labelHtml;
    }
    lastIndex = linkRegex.lastIndex;
  }

  if (lastIndex < rawLine.length) {
    result += renderInlineSegment(rawLine.slice(lastIndex));
  }

  return result;
}

function renderBulletListHtml(lines: string[]): string {
  const items = lines
    .map((l) => {
      const text = l.trim().replace(/^[-*]\s+/, '');
      return `<li style="margin:0 0 10px 0;padding-left:4px;color:#3f3f46;font-size:15.5px;line-height:1.7;">${renderInlineEscapedFormatting(text)}</li>`;
    })
    .join('');
  return `<ul style="margin:0 0 20px 0;padding-left:20px;">${items}</ul>`;
}

function renderOrderedListHtml(lines: string[]): string {
  const items = lines
    .map((l) => {
      const text = l.trim().replace(/^\d+\.\s+/, '');
      return `<li style="margin:0 0 10px 0;padding-left:4px;color:#3f3f46;font-size:15.5px;line-height:1.7;font-variant-numeric:tabular-nums;">${renderInlineEscapedFormatting(text)}</li>`;
    })
    .join('');
  return `<ol style="margin:0 0 20px 0;padding-left:22px;">${items}</ol>`;
}

export function formatNewsletterBodyHtml(rawBody: string): string {
  const clean = String(rawBody || '').replace(/\r\n/g, '\n').trim();
  if (!clean) return '';

  const blocks = clean.split(/\n{2,}/);
  return blocks
    .map((block) => {
      const lines = block
        .split('\n')
        .map((l) => l.trimEnd())
        .filter((l) => l.trim().length > 0);
      if (lines.length === 0) return '';

      const firstTrimmed = lines[0].trim();

      if (lines.length === 1 && /^(-{3,}|\*{3,})$/.test(firstTrimmed)) {
        return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0;"><tr><td style="border-top:1px solid #e4e4e7;font-size:0;line-height:0;">&nbsp;</td></tr></table>`;
      }

      if (lines.length === 1 && firstTrimmed.startsWith('## ')) {
        const headingText = firstTrimmed.slice(3).trim();
        return `<h2 style="margin:26px 0 10px 0;font-size:18px;line-height:1.35;font-weight:700;color:#09090b;letter-spacing:-0.02em;">${escapeNewsletterHtml(headingText)}</h2>`;
      }

      if (lines.length === 1 && firstTrimmed.startsWith('### ')) {
        const subHeadingText = firstTrimmed.slice(4).trim();
        return `<h3 style="margin:20px 0 8px 0;font-size:15px;line-height:1.4;font-weight:700;color:#18181b;letter-spacing:-0.01em;">${escapeNewsletterHtml(subHeadingText)}</h3>`;
      }

      if (lines.every((l) => l.trim().startsWith('> '))) {
        const quoteHtml = lines
          .map((l) => renderInlineEscapedFormatting(l.trim().slice(2).trim()))
          .join('<br />');
        return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0;"><tr><td style="background-color:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:16px 20px;color:#27272a;font-size:15px;line-height:1.68;">${quoteHtml}</td></tr></table>`;
      }

      if (lines.every((l) => /^[-*]\s+/.test(l.trim()))) {
        return renderBulletListHtml(lines);
      }

      if (lines.every((l) => /^\d+\.\s+/.test(l.trim()))) {
        return renderOrderedListHtml(lines);
      }

      if (firstTrimmed.startsWith('## ') || firstTrimmed.startsWith('### ')) {
        const isH3 = firstTrimmed.startsWith('### ');
        const headingText = firstTrimmed.slice(isH3 ? 4 : 3).trim();
        const headingHtml = isH3
          ? `<h3 style="margin:20px 0 8px 0;font-size:15px;line-height:1.4;font-weight:700;color:#18181b;letter-spacing:-0.01em;">${escapeNewsletterHtml(headingText)}</h3>`
          : `<h2 style="margin:26px 0 10px 0;font-size:18px;line-height:1.35;font-weight:700;color:#09090b;letter-spacing:-0.02em;">${escapeNewsletterHtml(headingText)}</h2>`;
        const restLines = lines.slice(1);
        if (restLines.length > 0 && restLines.every((l) => /^[-*]\s+/.test(l.trim()))) {
          return `${headingHtml}${renderBulletListHtml(restLines)}`;
        }
        if (restLines.length > 0 && restLines.every((l) => /^\d+\.\s+/.test(l.trim()))) {
          return `${headingHtml}${renderOrderedListHtml(restLines)}`;
        }
        return `${headingHtml}<p style="margin:0 0 16px 0;color:#3f3f46;font-size:15.5px;line-height:1.72;">${restLines.map((l) => renderInlineEscapedFormatting(l.trim())).join('<br />')}</p>`;
      }

      return `<p style="margin:0 0 16px 0;color:#3f3f46;font-size:15.5px;line-height:1.72;">${lines.map((l) => renderInlineEscapedFormatting(l.trim())).join('<br />')}</p>`;
    })
    .filter(Boolean)
    .join('\n');
}

export function renderNewsletterEmail(opts: {
  subject: string;
  preheader?: string;
  headline: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  unsubscribeUrl?: string;
  siteUrl?: string;
  badge?: string;
  templateStyle?: NewsletterTemplateStyle;
  issueDate?: string;
}): { subject: string; text: string; html: string } {
  const cleanSubject = sanitizeNewsletterLine(opts.subject, 160) || 'Update from ConnectUp';
  const cleanPreheader = sanitizeNewsletterLine(opts.preheader || '', 200);
  const cleanHeadline = sanitizeNewsletterLine(opts.headline, 220) || cleanSubject;
  const cleanBadge = sanitizeNewsletterLine(opts.badge || 'DISPATCH', 40).toUpperCase();
  const cleanCtaLabel = sanitizeNewsletterLine(opts.ctaLabel || '', 80);
  const safeCtaUrl = cleanCtaLabel ? sanitizeNewsletterHttpUrl(opts.ctaUrl, 500) : null;
  const safeUnsubUrl = sanitizeNewsletterHttpUrl(opts.unsubscribeUrl, 600);
  const safeSiteUrl = sanitizeNewsletterHttpUrl(opts.siteUrl || 'https://connectupp.com', 200) || 'https://connectupp.com';
  const style: NewsletterTemplateStyle =
    opts.templateStyle === 'executive' || opts.templateStyle === 'founder_note'
      ? opts.templateStyle
      : 'editorial';

  const dateLabel =
    sanitizeNewsletterLine(opts.issueDate || '', 40) ||
    new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const kickerText = cleanBadge ? `${cleanBadge} · ${dateLabel}` : dateLabel;
  const bodyHtml = formatNewsletterBodyHtml(opts.body);

  const preheaderBlock = cleanPreheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${escapeNewsletterHtml(cleanPreheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>`
    : '';

  const deckHtml = cleanPreheader
    ? `<p style="margin:12px 0 0 0;font-size:15.5px;line-height:1.58;color:${
        style === 'executive' ? '#a1a1aa' : '#52525b'
      };font-weight:400;">${escapeNewsletterHtml(cleanPreheader)}</p>`
    : '';

  const ctaBlock =
    safeCtaUrl && cleanCtaLabel
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:28px 0 4px 0;">
          <tr>
            <td style="padding-top:20px;border-top:1px solid #e4e4e7;">
              <a href="${escapeNewsletterHtml(safeCtaUrl)}" style="display:inline-block;padding:13px 26px;background-color:${
                style === 'founder_note' ? '#09090b' : '#FFBF00'
              };color:${
                style === 'founder_note' ? '#ffffff' : '#09090b'
              };font-weight:700;font-size:14px;text-decoration:none;border-radius:8px;">
                ${escapeNewsletterHtml(cleanCtaLabel)} &rarr;
              </a>
              <p style="margin:10px 0 0 0;font-size:12px;color:#71717a;line-height:1.5;">
                Or visit <a href="${escapeNewsletterHtml(safeCtaUrl)}" style="color:#52525b;text-decoration:underline;">${escapeNewsletterHtml(safeCtaUrl)}</a>
              </p>
            </td>
          </tr>
        </table>`
      : '';

  const signOffBlock =
    style === 'founder_note'
      ? `<p style="margin:22px 0 0 0;font-size:15px;line-height:1.6;color:#18181b;">
          Warmly,<br />
          <strong style="font-weight:700;">The ConnectUp Team</strong>
        </p>`
      : '';

  let topBandHtml = '';
  let headlineBandHtml = '';

  if (style === 'executive') {
    topBandHtml = `
      <tr>
        <td style="background-color:#09090b;border-top:3px solid #FFBF00;padding:28px 32px 26px 32px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td align="left" valign="middle">
                <a href="${escapeNewsletterHtml(safeSiteUrl)}" style="text-decoration:none;font-size:20px;font-weight:800;letter-spacing:-0.03em;color:#ffffff;">
                  connect<span style="color:#FFBF00;">up</span>
                </a>
              </td>
              <td align="right" valign="middle">
                <span style="font-size:11px;font-weight:600;letter-spacing:0.08em;color:#a1a1aa;text-transform:uppercase;">
                  ${escapeNewsletterHtml(kickerText)}
                </span>
              </td>
            </tr>
          </table>
          <h1 style="margin:22px 0 0 0;font-size:26px;line-height:1.22;font-weight:800;color:#ffffff;letter-spacing:-0.03em;">
            ${escapeNewsletterHtml(cleanHeadline)}
          </h1>
          ${deckHtml}
        </td>
      </tr>`;
  } else if (style === 'founder_note') {
    topBandHtml = `
      <tr>
        <td style="background-color:#ffffff;padding:28px 32px 0 32px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding-bottom:18px;border-bottom:1px solid #e4e4e7;">
            <tr>
              <td align="left" valign="middle">
                <a href="${escapeNewsletterHtml(safeSiteUrl)}" style="text-decoration:none;font-size:19px;font-weight:800;letter-spacing:-0.03em;color:#09090b;">
                  connect<span style="color:#EAB308;">up</span>
                </a>
              </td>
              <td align="right" valign="middle">
                <span style="font-size:11px;font-weight:600;letter-spacing:0.06em;color:#71717a;text-transform:uppercase;">
                  ${escapeNewsletterHtml(kickerText)}
                </span>
              </td>
            </tr>
          </table>
        </td>
      </tr>`;
    headlineBandHtml = `
      <h1 style="margin:0 0 18px 0;font-size:23px;line-height:1.28;font-weight:700;color:#09090b;letter-spacing:-0.025em;">
        ${escapeNewsletterHtml(cleanHeadline)}
      </h1>
      ${deckHtml ? `<div style="margin:-8px 0 22px 0;">${deckHtml}</div>` : ''}`;
  } else {
    // Editorial Dispatch (default)
    topBandHtml = `
      <tr>
        <td style="background-color:#ffffff;border-top:3px solid #FFBF00;padding:24px 32px 20px 32px;border-bottom:1px solid #e4e4e7;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td align="left" valign="middle">
                <a href="${escapeNewsletterHtml(safeSiteUrl)}" style="text-decoration:none;font-size:21px;font-weight:800;letter-spacing:-0.03em;color:#09090b;">
                  connect<span style="color:#EAB308;">up</span>
                </a>
              </td>
              <td align="right" valign="middle">
                <span style="font-size:11px;font-weight:600;letter-spacing:0.08em;color:#71717a;text-transform:uppercase;">
                  ${escapeNewsletterHtml(kickerText)}
                </span>
              </td>
            </tr>
          </table>
        </td>
      </tr>`;
    headlineBandHtml = `
      <div style="margin:0 0 22px 0;padding-bottom:20px;border-bottom:1px solid #f4f4f5;">
        <h1 style="margin:0;font-size:26px;line-height:1.22;font-weight:800;color:#09090b;letter-spacing:-0.03em;">
          ${escapeNewsletterHtml(cleanHeadline)}
        </h1>
        ${deckHtml}
      </div>`;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <title>${escapeNewsletterHtml(cleanSubject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased;color:#18181b;">
  ${preheaderBlock}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f4f5;padding:32px 16px;">
    <tr>
      <td align="center">
        <!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0" align="center"><tr><td><![endif]-->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden;border-collapse:collapse;">
          ${topBandHtml}
          <tr>
            <td style="padding:30px 32px 32px 32px;">
              ${headlineBandHtml}
              ${bodyHtml}
              ${signOffBlock}
              ${ctaBlock}
            </td>
          </tr>
          <tr>
            <td style="background-color:#fafafa;padding:22px 32px;border-top:1px solid #e4e4e7;">
              <p style="margin:0 0 8px 0;font-size:12px;color:#52525b;line-height:1.5;">
                <a href="${escapeNewsletterHtml(safeSiteUrl)}" style="color:#09090b;font-weight:600;text-decoration:none;">ConnectUp</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeNewsletterHtml(`${safeSiteUrl}/blog`)}" style="color:#71717a;text-decoration:none;">Blog</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeNewsletterHtml(`${safeSiteUrl}/faq`)}" style="color:#71717a;text-decoration:none;">FAQ</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeNewsletterHtml(`${safeSiteUrl}/contact`)}" style="color:#71717a;text-decoration:none;">Contact</a>
              </p>
              <p style="margin:0;font-size:11.5px;color:#a1a1aa;line-height:1.55;">
                ${
                  safeUnsubUrl
                    ? `You are receiving updates from ConnectUp. <a href="${escapeNewsletterHtml(safeUnsubUrl)}" style="color:#71717a;text-decoration:underline;">Unsubscribe from newsletters</a>.`
                    : `Sent from ConnectUp (${escapeNewsletterHtml(safeSiteUrl)}).`
                }
              </p>
            </td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;

  const plainBody = String(opts.body || '')
    .replace(/\r\n/g, '\n')
    .replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      const safe = sanitizeNewsletterHttpUrl(url, 500);
      return safe ? `${label} (${safe})` : label;
    })
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .trim();

  const textParts = [
    kickerText,
    cleanHeadline,
    cleanPreheader ? `${cleanPreheader}` : '',
    '',
    plainBody,
    style === 'founder_note' ? '\nWarmly,\nThe ConnectUp Team' : '',
    safeCtaUrl && cleanCtaLabel ? `\n${cleanCtaLabel}: ${safeCtaUrl}` : '',
    '\n---',
    `ConnectUp · ${safeSiteUrl}`,
    safeUnsubUrl ? `Unsubscribe: ${safeUnsubUrl}` : '',
  ].filter((part) => part !== '');

  return {
    subject: cleanSubject,
    text: textParts.join('\n'),
    html,
  };
}

export const NEWSLETTER_SQL_SCHEMA = `-- ==============================================================================
-- CONNECTUP: NEWSLETTER SUBSCRIBERS & CAMPAIGNS SCHEMA + RLS POLICIES
-- Run this script in the Supabase SQL Editor
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    name TEXT,
    role TEXT DEFAULT 'SUBSCRIBER',
    source TEXT DEFAULT 'website',
    status TEXT NOT NULL DEFAULT 'subscribed' CHECK (status IN ('subscribed', 'unsubscribed')),
    subscribed_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    unsubscribed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_email ON public.newsletter_subscribers(email);
CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_status ON public.newsletter_subscribers(status);

CREATE TABLE IF NOT EXISTS public.newsletter_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subject TEXT NOT NULL,
    preheader TEXT,
    headline TEXT NOT NULL,
    body TEXT NOT NULL,
    cta_label TEXT,
    cta_url TEXT,
    audience TEXT NOT NULL DEFAULT 'subscribers',
    recipient_count INTEGER NOT NULL DEFAULT 0,
    sent_count INTEGER NOT NULL DEFAULT 0,
    failed_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sending', 'sent', 'partial', 'failed')),
    sent_by_email TEXT,
    sent_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_newsletter_campaigns_created_at ON public.newsletter_campaigns(created_at DESC);

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins and newsletter staff can manage subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Admins and newsletter staff can manage subscribers"
ON public.newsletter_subscribers
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'ADMIN'
    )
    OR EXISTS (
        SELECT 1 FROM public.admin_staff
        WHERE admin_staff.user_id = auth.uid()
        AND admin_staff.is_active = true
        AND 'newsletter' = ANY(admin_staff.permissions)
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'ADMIN'
    )
    OR EXISTS (
        SELECT 1 FROM public.admin_staff
        WHERE admin_staff.user_id = auth.uid()
        AND admin_staff.is_active = true
        AND 'newsletter' = ANY(admin_staff.permissions)
    )
);

DROP POLICY IF EXISTS "Admins and newsletter staff can manage campaigns" ON public.newsletter_campaigns;
CREATE POLICY "Admins and newsletter staff can manage campaigns"
ON public.newsletter_campaigns
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'ADMIN'
    )
    OR EXISTS (
        SELECT 1 FROM public.admin_staff
        WHERE admin_staff.user_id = auth.uid()
        AND admin_staff.is_active = true
        AND 'newsletter' = ANY(admin_staff.permissions)
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'ADMIN'
    )
    OR EXISTS (
        SELECT 1 FROM public.admin_staff
        WHERE admin_staff.user_id = auth.uid()
        AND admin_staff.is_active = true
        AND 'newsletter' = ANY(admin_staff.permissions)
    )
);`;
