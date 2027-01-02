import healthHandler from './_handlers/health.js';
import contactHandler from './_handlers/contact.js';
import sendEmailHandler from './_handlers/send-email.js';
import seoHandler from './_handlers/seo.js';
import forgotPasswordHandler from './_handlers/auth/forgot-password.js';
import requestCodeHandler from './_handlers/auth/request-code.js';
import resendCodeHandler from './_handlers/auth/resend-code.js';
import resendConfirmationHandler from './_handlers/auth/resend-confirmation.js';
import resetPasswordHandler from './_handlers/auth/reset-password.js';
import verifyCodeHandler from './_handlers/auth/verify-code.js';
import newsletterManageHandler from './_handlers/newsletter/manage.js';
import newsletterSubscribeHandler from './_handlers/newsletter/subscribe.js';
import newsletterUnsubscribeHandler from './_handlers/newsletter/unsubscribe.js';

type ApiHandler = (req: any, res: any) => any;

const ROUTE_HANDLERS = new Map<string, ApiHandler>([
  ['health', healthHandler],
  ['contact', contactHandler],
  ['send-email', sendEmailHandler],
  ['seo', seoHandler],
  ['auth/forgot-password', forgotPasswordHandler],
  ['auth/request-code', requestCodeHandler],
  ['auth/resend-code', resendCodeHandler],
  ['auth/resend-confirmation', resendConfirmationHandler],
  ['auth/reset-password', resetPasswordHandler],
  ['auth/verify-code', verifyCodeHandler],
  ['newsletter/manage', newsletterManageHandler],
  ['newsletter/subscribe', newsletterSubscribeHandler],
  ['newsletter/unsubscribe', newsletterUnsubscribeHandler],
]);

function normalizePath(raw: string): string {
  const trimmed = raw.replace(/^\/+|\/+$/g, '');
  if (!trimmed || trimmed.includes('..') || trimmed.includes('\\')) {
    return '';
  }
  return trimmed;
}

function resolveApiPath(req: any): string {
  if (typeof req?.url === 'string' && req.url.length > 0) {
    try {
      const rawPath = req.url.split('?')[0].split('#')[0];
      const decodedRaw = decodeURIComponent(rawPath);
      if (decodedRaw.includes('..') || decodedRaw.includes('\\')) {
        return '';
      }
      const parsed = new URL(req.url, 'http://localhost');
      const pathname = decodeURIComponent(parsed.pathname);
      if (pathname.startsWith('/api/')) {
        return normalizePath(pathname.slice('/api/'.length));
      }
    } catch {
      // Fall back to req.query.slug below
    }
  }

  const slug = req?.query?.slug;
  if (Array.isArray(slug)) {
    return normalizePath(slug.map((segment) => String(segment ?? '')).join('/'));
  }
  if (typeof slug === 'string') {
    return normalizePath(slug);
  }
  return '';
}

export default async function handler(req: any, res: any) {
  const routePath = resolveApiPath(req);
  const targetHandler = ROUTE_HANDLERS.get(routePath);

  if (!targetHandler) {
    if (typeof res?.setHeader === 'function') {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    }
    return res.status(404).json({ error: 'Route not found' });
  }

  return targetHandler(req, res);
}
