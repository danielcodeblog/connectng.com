import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { safeHttpUrl, isSafeMediaUrl, safeMediaUrl } from '../lib/urlSafety';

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

  assert.equal(vercelJson.rewrites[0].source, '/((?!api/).*)');

  const apiOtpLib = readRepoFile('api/_lib/authOtp.ts');
  const apiRequestCode = readRepoFile('api/auth/request-code.ts');
  const apiResendCode = readRepoFile('api/auth/resend-code.ts');
  const apiVerifyCode = readRepoFile('api/auth/verify-code.ts');

  assert.match(apiOtpLib, /crypto\.timingSafeEqual/);
  assert.match(apiOtpLib, /aes-256-gcm/);
  assert.match(apiOtpLib, /Cache-Control', 'no-store'/);
  assert.equal(apiOtpLib.includes('mlsn.'), false);
  assert.equal(apiRequestCode.includes('/api/admin/'), false);
  assert.equal(apiResendCode.includes('/api/admin/'), false);
  assert.equal(apiVerifyCode.includes('/api/admin/'), false);
});
