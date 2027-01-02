import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { safeHttpUrl, isSafeMediaUrl, safeMediaUrl } from '../lib/urlSafety';
import { analyzeMessageSafety, inspectExternalLink } from '../lib/scamProtection';

const ROOT = path.resolve(import.meta.dirname, '..');
const readRepoFile = (relPath: string) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

test('safeHttpUrl blocks dangerous URI schemes and smuggling vectors', () => {
  const maliciousInputs = [
    'javascript:alert(1)',
    '  JaVaScRiPt:alert(document.cookie) ',
    'vbscript:msgbox(1)',
    'data:text/html,<script>alert(1)</script>',
    'file:///etc/passwd',
    'about:blank',
    'blob:https://example.com/123',
    'http:javascript:alert(1)',
    'customscheme://evil.test/payload',
    '',
    null,
    undefined
  ];

  for (const input of maliciousInputs) {
    assert.equal(safeHttpUrl(input), null, `Expected null for ${String(input)}`);
  }
});

test('safeHttpUrl allows and normalizes valid HTTP/HTTPS URLs', () => {
  assert.equal(safeHttpUrl('https://connectupp.com/deck'), 'https://connectupp.com/deck');
  assert.equal(safeHttpUrl('http://localhost:3000/callback'), 'http://localhost:3000/callback');
  assert.equal(safeHttpUrl('meet.google.com/abc-defg-hij'), 'https://meet.google.com/abc-defg-hij');
});

test('isSafeMediaUrl and safeMediaUrl allow raster base64 images and block SVG/HTML payloads', () => {
  assert.equal(isSafeMediaUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=='), true);
  assert.equal(isSafeMediaUrl('blob:https://connectupp.com/550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isSafeMediaUrl('https://cdn.example.com/pitch.pdf'), true);

  assert.equal(isSafeMediaUrl('data:image/svg+xml,<svg onload=alert(1)>'), false);
  assert.equal(isSafeMediaUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeMediaUrl('data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=='), false);
  assert.equal(safeMediaUrl('javascript:alert(1)'), null);
});

test('Backend security controls are enforced in server.ts', () => {
  const serverCode = readRepoFile('server.ts');

  assert.match(serverCode, /Content-Security-Policy/);
  assert.match(serverCode, /frame-ancestors 'self' https:\/\/aistudio\.google\.com/);
  assert.match(serverCode, /Cross-origin request blocked by CORS policy/);
  assert.match(serverCode, /app\.post\('\/api\/user\/delete-account',\s*requireAuth,\s*accountLifecycleLimiter/);
  assert.match(serverCode, /app\.post\('\/api\/user\/deactivate',\s*requireAuth,\s*accountLifecycleLimiter/);
  assert.match(serverCode, /app\.post\('\/api\/user\/reactivate',\s*requireAuth,\s*accountLifecycleLimiter/);
  assert.match(serverCode, /app\.post\('\/api\/user\/cancel-subscription',\s*requireAuth,\s*accountLifecycleLimiter/);

  // Ensure PostgREST string interpolation injection on delete-account was removed
  assert.equal(
    serverCode.includes('.or(`user_id.eq.${userId},guest_email.eq.${userEmail}`)'),
    false,
    'Raw PostgREST .or() email interpolation must remain removed'
  );

  // Payment verification replay & trial TOCTOU protections
  assert.match(serverCode, /txInsertError\.code === '23505'/);
  assert.match(serverCode, /\.neq\('plan', 'pro'\)/);
  assert.match(serverCode, /if \(!isValidUuid\(userId\)\)/);
  assert.match(serverCode, /if \(!isValidUuid\(challengeId\)\)/);

  // Email provider credentials must come from process.env (Gmail SMTP), never hardcoded secrets
  assert.match(serverCode, /smtp\.gmail\.com/);
  assert.match(serverCode, /process\.env\.GMAIL_APP_PASSWORD/);
  assert.equal(serverCode.includes('mlsn.'), false, 'Email provider tokens must not be hardcoded');

  // Auth OTP endpoints for sign-in & sign-up (rate-limited, timingSafeEqual, encrypted payload)
  assert.match(serverCode, /app\.post\('\/api\/auth\/request-code',\s*authCodeRequestLimiter/);
  assert.match(serverCode, /app\.post\('\/api\/auth\/resend-code',\s*authCodeRequestLimiter/);
  assert.match(serverCode, /app\.post\('\/api\/auth\/verify-code',\s*authCodeVerifyLimiter/);
  assert.match(serverCode, /crypto\.timingSafeEqual/);
  assert.match(serverCode, /aes-256-gcm/);

  // Ensure server-side admin backdoor / admin endpoints remain removed
  assert.equal(serverCode.includes('/api/admin/'), false, 'Server admin endpoints must not exist');
  assert.equal(serverCode.includes('requireAdmin'), false, 'requireAdmin middleware must not exist');
});

test('Frontend authorization and UI safety invariants hold', () => {
  const appCode = readRepoFile('App.tsx');
  const adminDashCode = readRepoFile('components/AdminDashboard.tsx');
  const adminAuthCode = readRepoFile('components/AdminAuthScreen.tsx');
  const chatCode = readRepoFile('components/ChatInterface.tsx');

  assert.match(appCode, /const \[verifiedAdmin, setVerifiedAdmin\] = useState<boolean>\(false\)/);
  assert.match(appCode, /role === UserRole\.ADMIN && verifiedAdmin/);
  assert.match(appCode, /role !== UserRole\.ADMIN/);

  assert.equal(adminDashCode.includes('idx !== 4 && idx !== 5 && idx !== 6'), false);
  assert.equal(adminAuthCode.includes("localStorage.setItem('connectup_admin_session_token'"), false);
  assert.match(chatCode, /window\.open\('https:\/\/meet\.google\.com\/new',\s*'_blank',\s*'noopener,noreferrer'\)/);
});

test('Database RLS schemas and Vercel routing exclude bypasses', () => {
  const supaSql = readRepoFile('supabase_schema.sql');
  const svcSql = readRepoFile('services/schema.sql');
  const msgSql = readRepoFile('realtime_chat_read_receipts.sql');
  const vercelJson = JSON.parse(readRepoFile('vercel.json'));

  assert.match(supaSql, /\(storage\.foldername\(name\)\)\[1\] = auth\.uid\(\)::text/);
  assert.match(supaSql, /CREATE OR REPLACE VIEW public\.public_profiles AS/);
  assert.match(supaSql, /TO authenticated\s+USING \(true\)/);

  assert.match(svcSql, /reference text unique/);
  assert.match(svcSql, /\(storage\.foldername\(name\)\)\[1\] = auth\.uid\(\)::text/);

  assert.match(msgSql, /ELSIF auth\.role\(\) = 'authenticated' AND auth\.uid\(\) = OLD\.sender_id THEN[\s\S]*NEW\.content := OLD\.content;/);

  assert.ok(
    vercelJson.rewrites.some(
      (r: { source?: string; destination?: string }) =>
        r.source === '/((?!api/).*)' && r.destination === '/index.html'
    )
  );
  assert.equal(vercelJson.rewrites.some((r: { source?: string }) => r.source === '/(.*)'), false);

  const apiOtpLib = readRepoFile('api/_lib/authOtp.ts');
  const apiRequestCode = readRepoFile('api/_handlers/auth/request-code.ts');
  const apiResendCode = readRepoFile('api/_handlers/auth/resend-code.ts');
  const apiVerifyCode = readRepoFile('api/_handlers/auth/verify-code.ts');

  assert.match(apiOtpLib, /crypto\.timingSafeEqual/);
  assert.match(apiOtpLib, /aes-256-gcm/);
  assert.match(apiOtpLib, /Cache-Control', 'no-store'/);
  assert.equal(apiOtpLib.includes('mlsn.'), false);
  assert.equal(apiRequestCode.includes('/api/admin/'), false);
  assert.equal(apiResendCode.includes('/api/admin/'), false);
  assert.equal(apiVerifyCode.includes('/api/admin/'), false);
});

test('Scammer Beware engine detects advance-fee, crypto, off-platform traps, and suspicious links', () => {
  const cleanResult = analyzeMessageSafety('Hi Maya, loved your product demo! Let us schedule a Google Meet next Tuesday to review Q3 retention.');
  assert.equal(cleanResult.level, 'safe');
  assert.equal(cleanResult.signals.length, 0);

  const scamResult = analyzeMessageSafety(
    'Your round is approved! Message me on Telegram @fake_vc and send a $450 processing fee in USDT TRC20 via https://bit.ly/escrow-claim'
  );
  assert.equal(scamResult.level, 'high');
  assert.ok(scamResult.signals.some((s) => s.category === 'advance_fee'));
  assert.ok(scamResult.signals.some((s) => s.category === 'crypto_or_gift'));
  assert.ok(scamResult.signals.some((s) => s.category === 'off_platform'));
  assert.ok(scamResult.signals.some((s) => s.category === 'suspicious_link'));

  assert.equal(inspectExternalLink('https://bit.ly/claim-now').isSuspicious, true);
  assert.equal(inspectExternalLink('https://connectupp.com/founders').isSuspicious, false);
  assert.equal(inspectExternalLink('https://docsend.com/view/abc').status, 'verified');
  assert.equal(inspectExternalLink('https://evil-docsend.com/login').severity, 'high');
  assert.equal(inspectExternalLink('https://google.com@evil.xyz/deck').severity, 'high');
  assert.equal(inspectExternalLink('http://192.168.1.50/verify').severity, 'high');
  assert.equal(inspectExternalLink('javascript:alert(1)').severity, 'high');

  const bareLinkScan = analyzeMessageSafety('bit.ly/escrow-claim');
  assert.equal(bareLinkScan.urls.length, 1);
  assert.equal(bareLinkScan.level, 'high');
  assert.equal(bareLinkScan.inspectedLinks[0]?.isShortener, true);

  const webmailVcScan = analyzeMessageSafety('Hi founder, our venture fund investment committee is ready—reply to partner@gmail.com');
  assert.ok(webmailVcScan.signals.some((s) => s.id === 'vc-webmail-impersonation'));

  const serverCode = readRepoFile('server.ts');
  assert.match(serverCode, /app\.post\('\/api\/safety\/report-scam',\s*requireAuth,\s*scamReportLimiter/);
});

test('Unread message deletion enforces sender ownership, auth, and unread state across server, SQL, and UI', () => {
  const serverCode = readRepoFile('server.ts');
  const supaSql = readRepoFile('supabase_schema.sql');
  const msgSql = readRepoFile('realtime_chat_read_receipts.sql');
  const chatCode = readRepoFile('components/ChatInterface.tsx');

  assert.match(serverCode, /app\.delete\('\/api\/messages\/:messageId',\s*requireAuth,\s*messageDeleteLimiter/);
  assert.match(serverCode, /if \(!isValidUuid\(messageId\)\)/);
  assert.match(serverCode, /if \(msg\.sender_id !== user\.id\)/);
  assert.match(serverCode, /if \(msg\.status === 'read' \|\| Boolean\(existingReadAt\)\)/);
  assert.match(serverCode, /\.is\('read_at',\s*null\)/);

  assert.match(supaSql, /CREATE POLICY "Senders can delete their unread messages" ON public\.messages FOR DELETE/);
  assert.match(supaSql, /CREATE OR REPLACE FUNCTION public\.delete_unread_message\(p_message_id UUID\)/);
  assert.match(msgSql, /CREATE POLICY "Senders can delete their unread messages" ON public\.messages/);
  assert.match(msgSql, /CREATE OR REPLACE FUNCTION public\.delete_unread_message\(p_message_id UUID\)/);

  assert.match(chatCode, /msg\.status !== 'read' &&\s*!msg\.readAt/);
  assert.match(chatCode, /payload\.type === 'DELETE'/);
});

test('Profile banner is strictly database-backed with authenticated upload validation', () => {
  const serverCode = readRepoFile('server.ts');
  const storageCode = readRepoFile('services/storageService.ts');
  const appCode = readRepoFile('App.tsx');

  assert.match(serverCode, /app\.post\('\/api\/user\/banner',\s*requireAuth,\s*bannerUploadLimiter/);
  assert.match(serverCode, /app\.delete\('\/api\/user\/banner',\s*requireAuth,\s*bannerUploadLimiter/);
  assert.match(serverCode, /verifyRasterImageBuffer/);
  assert.equal(storageCode.includes('localStorage.setItem(`connectup_profile_banner_'), false);
  assert.match(appCode, /bannerUrl: _omitBanner/);
});

test('Forgot password uses 6-digit OTP codes (no URL links) with replay protection and anti-enumeration', () => {
  const serverCode = readRepoFile('server.ts');
  const apiForgotCode = readRepoFile('api/_handlers/auth/forgot-password.ts');
  const apiResetCode = readRepoFile('api/_handlers/auth/reset-password.ts');
  const apiResendCode = readRepoFile('api/_handlers/auth/resend-code.ts');
  const apiVerifyCode = readRepoFile('api/_handlers/auth/verify-code.ts');
  const apiOtpLib = readRepoFile('api/_lib/authOtp.ts');
  const authScreenCode = readRepoFile('components/AuthScreen.tsx');
  const appCode = readRepoFile('App.tsx');

  assert.match(serverCode, /app\.post\('\/api\/auth\/forgot-password',\s*forgotPasswordLimiter/);
  assert.match(serverCode, /app\.post\('\/api\/auth\/reset-password',\s*authCodeVerifyLimiter/);
  assert.match(serverCode, /sendAuthCodeEmail\(cleanEmail, otpCode, 'reset_password'\)/);
  assert.match(serverCode, /last_reset_challenge_id === challengeId/);
  assert.equal(serverCode.includes('linkData?.properties?.action_link'), true); // only in resend-confirmation
  assert.equal(serverCode.includes('Reset Your ConnectUp Password'), false);

  assert.match(apiOtpLib, /mode:\s*'signin' \| 'signup' \| 'reset_password'/);
  assert.match(apiForgotCode, /if \(!adminSupabase \|\| !isSmtpConfigured\(\) \|\| !isOtpSecretConfigured\(\)\)/);
  assert.match(apiForgotCode, /sendAuthCodeEmail\(cleanEmail, otpCode, 'reset_password'\)/);
  assert.equal(apiForgotCode.includes('action_link'), false);

  assert.match(apiResetCode, /verifyAuthOtp\(challengeId, cleanCode, challenge\.codeHash\)/);
  assert.match(apiResetCode, /last_reset_challenge_id === challengeId/);
  assert.match(apiResendCode, /if \(challenge\.mode !== 'reset_password' \|\| challenge\.userId\)/);
  assert.match(apiVerifyCode, /if \(challenge\.mode === 'reset_password'\)/);

  assert.equal(authScreenCode.includes('resetPasswordForEmail'), false);
  assert.match(authScreenCode, /\/api\/auth\/reset-password/);
  assert.match(authScreenCode, /forgotCooldown/);

  assert.match(appCode, /\}, \[newPassword, confirmPassword\]\);/);
});

test('XML sitemaps emit valid host-matched URLs without deprecated image tags or duplicate entries', async () => {
  const {
    buildPrimarySitemapXml,
    buildPagesSitemapXml,
    buildBlogSitemapXml,
    buildSitemapIndexXml,
    buildRobotsTxt,
  } = await import('../lib/seoConfig');

  const origin = 'https://connectupp.com';
  const primary = buildPrimarySitemapXml(origin);
  const pages = buildPagesSitemapXml(origin);
  const blog = buildBlogSitemapXml(origin);
  const index = buildSitemapIndexXml(origin, '2026-10-22');
  const robots = buildRobotsTxt(origin);

  for (const xml of [primary, pages, blog, index]) {
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.equal(/<image:(title|caption|geo_location|license)>/i.test(xml), false);
    assert.equal(/xmlns:xhtml=/i.test(xml), false);
    assert.equal(/ais-pre-|ais-dev-/i.test(xml), false);
  }

  assert.equal(/xmlns:image=/.test(blog), false, 'Blog sitemap with no post images must omit unused xmlns:image');
  assert.ok(primary.includes('<loc>https://connectupp.com/</loc>'));
  assert.ok(primary.includes('<loc>https://connectupp.com/faq</loc>'));
  assert.equal(primary.includes('/home</loc>'), false);
  assert.ok(primary.includes('<image:loc>https://connectupp.com/icon-512.png</image:loc>'));
  assert.ok(primary.includes('<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>'));
  assert.equal(primary.includes('/auth</loc>'), false);
  assert.ok(index.includes('<loc>https://connectupp.com/sitemap-pages.xml</loc>'));
  assert.ok(index.includes('<loc>https://connectupp.com/sitemap-blog.xml</loc>'));
  assert.ok(robots.includes('Sitemap: https://connectupp.com/sitemap_index.xml'));
  assert.ok(robots.includes('Sitemap: https://connectupp.com/sitemap.xml'));
});

test('Homepage sitelinks JSON-LD, canonicals, real favicons, and per-route SEO metadata resolve to connectupp.com', async () => {
  const { DEFAULT_SITE_URL, SITE_NAV_LINKS, getRouteSeoMeta } = await import('../lib/seoConfig');
  const indexHtml = readRepoFile('index.html');
  const publicSitemap = readRepoFile('public/sitemap.xml');

  assert.equal(DEFAULT_SITE_URL, 'https://connectupp.com');
  assert.ok(SITE_NAV_LINKS.length >= 5);
  assert.equal(SITE_NAV_LINKS.some((l) => l.path === '/about'), false);
  assert.match(indexHtml, /<link rel="canonical" href="https:\/\/connectupp\.com\/" \/>/);
  assert.match(indexHtml, /<link rel="icon" href="\/favicon\.ico" sizes="48x48" \/>/);
  assert.match(indexHtml, /<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg" \/>/);
  assert.match(indexHtml, /<link rel="icon" type="image\/png" sizes="96x96" href="\/favicon-96x96\.png" \/>/);
  assert.equal(/rel="icon"[^>]*href="data:/i.test(indexHtml), false);
  assert.match(indexHtml, /<meta name="application-name" content="Connect Up" \/>/);
  assert.match(indexHtml, /<meta property="og:image" content="https:\/\/connectupp\.com\/og-image\.png" \/>/);
  assert.match(indexHtml, /"url":\s*"https:\/\/connectupp\.com\/icon-512\.png"/);
  assert.match(indexHtml, /"@type":\s*"SiteNavigationElement"/);
  assert.match(indexHtml, /<!--ssr-root-start-->[\s\S]*<h1[\s\S]*<!--ssr-root-end-->/);
  assert.equal(/ais-pre-|ais-dev-/i.test(indexHtml), false);
  assert.ok(publicSitemap.includes('<loc>https://connectupp.com/faq</loc>'));
  assert.equal(publicSitemap.includes('https://connectupp.com/home</loc>'), false);
  assert.ok(publicSitemap.includes('<image:loc>https://connectupp.com/icon-512.png</image:loc>'));
  assert.ok(publicSitemap.includes('<image:loc>https://connectupp.com/og-image.png</image:loc>'));
  assert.ok(publicSitemap.includes('href="/sitemap.xsl"'));
  assert.equal(publicSitemap.includes('//blog/'), false);

  for (const asset of [
    'public/favicon.svg',
    'public/favicon.ico',
    'public/favicon-48x48.png',
    'public/favicon-96x96.png',
    'public/icon-192.png',
    'public/icon-512.png',
    'public/apple-touch-icon.png',
    'public/og-image.png',
    'public/site.webmanifest',
    'public/sitemap.xsl',
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, asset)), `Missing favicon/sitemap asset ${asset}`);
  }

  const { injectSeoHtml } = await import('../lib/seoConfig');
  assert.equal(publicSitemap.includes('/about'), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'components/AboutPage.tsx')), false);
  const injectedFaq = injectSeoHtml(indexHtml, '/faq', 'https://connectupp.com');
  assert.match(injectedFaq, /<link rel="canonical" href="https:\/\/connectupp\.com\/faq" \/>/);
  assert.match(injectedFaq, /"@type":"FAQPage"/);
  const injectedAuth = injectSeoHtml(indexHtml, '/auth', 'https://connectupp.com');
  assert.match(injectedAuth, /<meta name="robots" content="noindex, follow" \/>/);
  const injectedSignIn = injectSeoHtml(indexHtml, '/signin', 'https://connectupp.com');
  assert.match(injectedSignIn, /<meta name="robots" content="noindex, follow" \/>/);
  assert.match(injectedSignIn, /<link rel="canonical" href="https:\/\/connectupp\.com\/signin" \/>/);
  const injectedSignUp = injectSeoHtml(indexHtml, '/signup', 'https://connectupp.com');
  assert.match(injectedSignUp, /<meta name="robots" content="noindex, follow" \/>/);
  assert.match(injectedSignUp, /<link rel="canonical" href="https:\/\/connectupp\.com\/signup" \/>/);

  const heroComponent = readRepoFile('components/ui/component.tsx');
  assert.match(heroComponent, /<h1 className=/);

  const expectedRoutes: Array<[string, string]> = [
    ['/', 'https://connectupp.com/'],
    ['/home', 'https://connectupp.com/'],
    ['/faq', 'https://connectupp.com/faq'],
    ['/blog', 'https://connectupp.com/blog'],
    ['/founders', 'https://connectupp.com/founders'],
    ['/investor', 'https://connectupp.com/investor'],
    ['/contact', 'https://connectupp.com/contact'],
    ['/privacy', 'https://connectupp.com/privacy'],
    ['/terms', 'https://connectupp.com/terms'],
  ];

  for (const [routePath, expectedCanonical] of expectedRoutes) {
    const meta = getRouteSeoMeta(routePath, 'https://connectupp.com');
    assert.equal(meta.canonicalUrl, expectedCanonical);
    assert.ok(meta.title.length >= 20, `Expected non-empty title for ${routePath}`);
    assert.ok(meta.description.length >= 40, `Expected descriptive meta description for ${routePath}`);
  }
});

test('Newsletter HTML builder escapes XSS, sanitizes URLs, and signs/verifies unsubscribe tokens', async () => {
  const { renderNewsletterEmail, sanitizeNewsletterHttpUrl } = await import('../lib/newsletter');
  const { createUnsubscribeToken, verifyUnsubscribeToken } = await import('../api/_lib/newsletterService');

  assert.equal(sanitizeNewsletterHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeNewsletterHttpUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeNewsletterHttpUrl('https://connectupp.com/blog'), 'https://connectupp.com/blog');

  const rendered = renderNewsletterEmail({
    subject: 'Weekly <script>alert(1)</script> Dispatch',
    preheader: 'Concise editorial summary.',
    headline: 'Hello <img src=x onerror=alert(1)> Builders',
    body: '## Section <script>bad()</script>\n\n- **Bold <svg onload=alert(1)>** item\n\n1. First step on [ConnectUp Blog](https://connectupp.com/blog) and [Bad](javascript:alert(1))\n\n> Spotlight callout\n\n---',
    ctaLabel: 'Open App',
    ctaUrl: 'javascript:alert(document.cookie)',
    unsubscribeUrl: 'https://connectupp.com/api/newsletter/unsubscribe?token=abc',
  });

  assert.equal(rendered.html.includes('<script>'), false);
  assert.equal(rendered.html.includes('<img src=x'), false);
  assert.equal(rendered.html.includes('javascript:alert'), false);
  assert.ok(rendered.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(rendered.html.includes('<strong'));
  assert.ok(rendered.html.includes('<ol '));
  assert.ok(rendered.html.includes('https://connectupp.com/blog'));
  assert.ok(rendered.html.includes('Spotlight callout'));
  assert.ok(rendered.html.includes('Concise editorial summary.'));
  assert.ok(rendered.html.includes('Unsubscribe from newsletters'));

  const executiveHtml = renderNewsletterEmail({
    subject: 'Release',
    headline: 'New Features',
    body: 'Body text',
    templateStyle: 'executive',
  }).html;
  assert.ok(executiveHtml.includes('#09090b'));

  const founderNoteText = renderNewsletterEmail({
    subject: 'Town Hall',
    headline: 'Join us live',
    body: 'See you there',
    templateStyle: 'founder_note',
  }).text;
  assert.ok(founderNoteText.includes('The ConnectUp Team'));

  const token = createUnsubscribeToken('Founder@ConnectUpp.com');
  assert.equal(verifyUnsubscribeToken(token), 'founder@connectupp.com');
  assert.equal(verifyUnsubscribeToken(`${token}tampered`), null);
  assert.equal(verifyUnsubscribeToken('invalid-token'), null);

  const serverCode = readRepoFile('server.ts');
  const serviceCode = readRepoFile('api/_lib/newsletterService.ts');
  const adminDashCode = readRepoFile('components/AdminDashboard.tsx');
  assert.match(serverCode, /app\.post\('\/api\/newsletter\/subscribe'/);
  assert.match(serverCode, /app\.all\('\/api\/newsletter\/unsubscribe'/);
  assert.match(serverCode, /app\.all\('\/api\/newsletter\/manage'/);
  assert.match(serviceCode, /verifyNewsletterAdminCaller/);
  assert.match(serviceCode, /unsubscribedSet\.has\(em\)/);
  assert.match(adminDashCode, /AdminNewsletterManager/);
});


