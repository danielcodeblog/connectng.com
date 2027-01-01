import crypto from 'crypto';
import dns from 'dns';
import { createClient } from '@supabase/supabase-js';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore on runtimes without setDefaultResultOrder
}

let cachedNodemailer: typeof import('nodemailer') | null = null;
async function getNodemailer(): Promise<typeof import('nodemailer')> {
  if (!cachedNodemailer) {
    const mod = await import('nodemailer');
    const raw = mod as any;
    cachedNodemailer = (
      typeof raw?.createTransport === 'function' ? raw : raw?.default || raw
    ) as typeof import('nodemailer');
  }
  return cachedNodemailer;
}

const cachedSmtpTransporters = new Map<string, any>();
let preferredGmailPort: number | null = null;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isValidUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_REGEX.test(value.trim());

export const escapeHtml = (input: unknown): string =>
  String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export interface SealedAuthChallenge {
  challengeId: string;
  mode: 'signin' | 'signup' | 'reset_password';
  email: string;
  codeHash: string; // base64 HMAC-SHA256
  expiresAt: number;
  attempts: number;
  resends: number;
  lastSentAt: number;
  userId?: string;
  payload: Record<string, any>;
}

const getOtpSigningKey = (): Buffer | null => {
  const rawSecret = (
    process.env.OTP_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.PAYSTACK_SECRET_KEY ||
    ''
  ).trim();
  if (!rawSecret) return null;
  return crypto.createHash('sha256').update(`connectup-serverless-otp:${rawSecret}`).digest();
};

export const isOtpSecretConfigured = (): boolean => getOtpSigningKey() !== null;

export const hashAuthOtp = (challengeId: string, code: string): string => {
  const key = getOtpSigningKey();
  if (!key) throw new Error('OTP signing secret is not configured');
  return crypto.createHmac('sha256', key).update(`${challengeId}:${code}`).digest('base64');
};

export const verifyAuthOtp = (challengeId: string, candidateCode: string, expectedBase64: string): boolean => {
  try {
    const key = getOtpSigningKey();
    if (!key) return false;
    const candidateBuf = crypto.createHmac('sha256', key).update(`${challengeId}:${candidateCode}`).digest();
    const expectedBuf = Buffer.from(expectedBase64, 'base64');
    if (candidateBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(candidateBuf, expectedBuf);
  } catch {
    return false;
  }
};

export const sealChallenge = (data: SealedAuthChallenge): string => {
  const key = getOtpSigningKey();
  if (!key) throw new Error('OTP signing secret is not configured');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString('base64url'), tag.toString('base64url'), ct.toString('base64url')].join('.');
};

export const unsealChallenge = (token: unknown): SealedAuthChallenge | null => {
  if (typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  const key = getOtpSigningKey();
  if (!key) return null;
  try {
    const iv = Buffer.from(parts[0], 'base64url');
    const tag = Buffer.from(parts[1], 'base64url');
    const ct = Buffer.from(parts[2], 'base64url');
    if (iv.length !== 12 || tag.length !== 16 || ct.length === 0) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(plaintext);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !isValidUuid(parsed.challengeId) ||
      (parsed.mode !== 'signin' && parsed.mode !== 'signup' && parsed.mode !== 'reset_password') ||
      typeof parsed.email !== 'string' ||
      typeof parsed.codeHash !== 'string' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return null;
    }
    return parsed as SealedAuthChallenge;
  } catch {
    return null;
  }
};

// Best-effort in-instance rate limiter (protects warm serverless containers)
interface RateBucket {
  count: number;
  resetTime: number;
}
const rateBuckets = new Map<string, RateBucket>();

export const checkRateLimit = (
  req: any,
  res: any,
  prefix: string,
  max: number,
  windowMs: number,
  message: string
): boolean => {
  const fwd = req.headers?.['x-forwarded-for'];
  const clientIp = (Array.isArray(fwd) ? fwd[0] : String(fwd || '')).split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  const key = `${prefix}:${clientIp}`;
  const now = Date.now();
  let bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetTime) {
    bucket = { count: 1, resetTime: now + windowMs };
    rateBuckets.set(key, bucket);
  } else {
    bucket.count += 1;
  }
  res.setHeader('X-RateLimit-Limit', String(max));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - bucket.count)));
  res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetTime / 1000)));
  if (bucket.count > max) {
    res.status(429).json({
      error: message,
      retryAfterSeconds: Math.ceil((bucket.resetTime - now) / 1000),
    });
    return false;
  }
  return true;
};

export const applySecurityAndCors = (req: any, res: any): boolean => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');

  const origin = req.headers?.origin;
  if (origin && typeof origin === 'string') {
    const rawHost = String(req.headers?.host || '').split(',')[0].trim();
    const hostName = rawHost.split(':')[0].toLowerCase();
    const rawFwdHost = String(req.headers?.['x-forwarded-host'] || '').split(',')[0].trim();
    const fwdHostName = rawFwdHost.split(':')[0].toLowerCase();
    const configured = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const appOrigins = [process.env.APP_URL, process.env.VITE_APP_URL]
      .map((raw) => {
        try { return raw ? new URL(raw.trim()).origin : ''; } catch { return ''; }
      })
      .filter(Boolean);

    let allowed = configured.includes(origin) || appOrigins.includes(origin);
    try {
      const parsed = new URL(origin);
      const originHost = parsed.hostname.toLowerCase();
      if (rawHost && (parsed.host === rawHost || (parsed.protocol === 'https:' && originHost === hostName))) {
        allowed = true;
      } else if (rawFwdHost && parsed.protocol === 'https:' && (parsed.host === rawFwdHost || originHost === fwdHostName)) {
        allowed = true;
      } else if (
        parsed.protocol === 'https:' &&
        (originHost === 'aistudio.google.com' ||
          originHost.endsWith('.googleusercontent.com') ||
          (/^ais-(dev|pre)-/.test(originHost) && originHost.endsWith('.run.app')))
      ) {
        allowed = true;
      } else if (process.env.NODE_ENV !== 'production' && (originHost === 'localhost' || originHost === '127.0.0.1')) {
        allowed = true;
      }
    } catch {
      allowed = false;
    }

    if (!allowed) {
      res.status(403).json({ error: 'Cross-origin request blocked by CORS policy' });
      return false;
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return false;
  }
  return true;
};

export const parseJsonBody = async (req: any): Promise<Record<string, any>> => {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 1024 * 1024) {
      throw new Error('Request payload too large');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
};

const getProjectRefFromKey = (key?: string): string | null => {
  try {
    if (!key || typeof key !== 'string' || !key.includes('.')) return null;
    const parts = key.split('.');
    if (parts.length < 2) return null;
    let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const payload = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
    return payload.ref || null;
  } catch {
    return null;
  }
};

export const sanitizeSafeHttpUrl = (rawUrl: unknown, maxLen = 500): string | null => {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
};

export const sanitizeAllowedRedirectUrl = (rawUrl: unknown, req: any, maxLen = 250): string | null => {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const originHost = parsed.hostname.toLowerCase();
    const rawHost = String(req.headers?.host || '').split(',')[0].trim();
    const hostName = rawHost.split(':')[0].toLowerCase();
    const rawFwdHost = String(req.headers?.['x-forwarded-host'] || '').split(',')[0].trim();
    const fwdHostName = rawFwdHost.split(':')[0].toLowerCase();
    const configured = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const appOrigins = [process.env.APP_URL, process.env.VITE_APP_URL]
      .map((raw) => {
        try { return raw ? new URL(raw.trim()).origin : ''; } catch { return ''; }
      })
      .filter(Boolean);

    const allowed =
      configured.includes(parsed.origin) ||
      appOrigins.includes(parsed.origin) ||
      (Boolean(rawHost) && (parsed.host === rawHost || (parsed.protocol === 'https:' && originHost === hostName))) ||
      (Boolean(rawFwdHost) && parsed.protocol === 'https:' && (parsed.host === rawFwdHost || originHost === fwdHostName)) ||
      (parsed.protocol === 'https:' && /^ais-(dev|pre)-/.test(originHost) && originHost.endsWith('.run.app')) ||
      (process.env.NODE_ENV !== 'production' && (originHost === 'localhost' || originHost === '127.0.0.1'));

    if (!allowed) return null;
    return parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname);
  } catch {
    return null;
  }
};

const cleanSupabaseEnvVal = (val: string | undefined): string => {
  if (!val) return '';
  let s = val.replace(/[\r\n]/g, '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  if (s.startsWith('=')) {
    s = s.slice(1).trim();
  }
  return s.replace(/,+$/, '').trim();
};

const readFirstSupabaseEnv = (keys: string[]): string => {
  for (const key of keys) {
    const val = cleanSupabaseEnvVal(process.env[key] ?? process.env[`${key}=`]);
    if (val) return val;
  }
  return '';
};

export const getSupabaseConfig = () => {
  const rawUrl = readFirstSupabaseEnv([
    'VITE_SUPABASE_URL',
    'SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_URL',
  ]);
  const anonKey = readFirstSupabaseEnv([
    'VITE_SUPABASE_ANON_KEY',
    'SUPABASE_ANON_KEY',
    'SUPABASE_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  ]);
  const serviceRoleKey = readFirstSupabaseEnv([
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_SERVICE_KEY',
    'SUPABASE_SECRET_KEY',
  ]);

  const keyRef = getProjectRefFromKey(serviceRoleKey) || getProjectRefFromKey(anonKey);
  let supabaseUrl = rawUrl;
  if (keyRef) {
    const expectedUrl = `https://${keyRef}.supabase.co`;
    if (!supabaseUrl || !supabaseUrl.includes(keyRef)) {
      supabaseUrl = expectedUrl;
    }
  }

  return { supabaseUrl, anonKey, serviceRoleKey };
};

let cachedEphemeralClient: { key: string; client: any } | null = null;
let cachedAdminClient: { key: string; client: any } | null = null;

export const createEphemeralSupabase = () => {
  const { supabaseUrl, anonKey } = getSupabaseConfig();
  if (!supabaseUrl || !anonKey) return null;
  const key = `${supabaseUrl}:${anonKey}`;
  if (!cachedEphemeralClient || cachedEphemeralClient.key !== key) {
    cachedEphemeralClient = {
      key,
      client: createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    };
  }
  return cachedEphemeralClient.client;
};

export const createAdminSupabase = () => {
  const { supabaseUrl, serviceRoleKey } = getSupabaseConfig();
  if (!supabaseUrl || !serviceRoleKey) return null;
  const key = `${supabaseUrl}:${serviceRoleKey}`;
  if (!cachedAdminClient || cachedAdminClient.key !== key) {
    cachedAdminClient = {
      key,
      client: createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    };
  }
  return cachedAdminClient.client;
};

export const createUserScopedSupabase = (token?: string) => {
  const { supabaseUrl, anonKey } = getSupabaseConfig();
  if (!supabaseUrl || !anonKey || !token) return null;
  return createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
};

const cleanSmtpEnvVal = (val: string | undefined): string => {
  if (!val) return '';
  let s = val.replace(/[\r\n]/g, '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  if (s.startsWith('=')) s = s.slice(1).trim();
  return s.replace(/,+$/, '').trim();
};

const readSmtpEnv = (key: string): string =>
  cleanSmtpEnvVal(process.env[key] ?? process.env[`${key}=`]);

const resolveSmtpConfig = () => {
  const gmailUser = cleanSmtpEnvVal(process.env.GMAIL_USER ?? process.env['GMAIL_USER=']);
  const gmailPass = cleanSmtpEnvVal(process.env.GMAIL_APP_PASSWORD ?? process.env['GMAIL_APP_PASSWORD=']);
  const envHostRaw = readSmtpEnv('SMTP_HOST');
  const envHost = envHostRaw ? envHostRaw.split(',')[0].trim() : '';

  const smtpPortRaw = readSmtpEnv('SMTP_PORT') || '465';
  const parsedPort = parseInt(smtpPortRaw, 10);
  const smtpPort = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 465;

  const envSmtpUser = readSmtpEnv('SMTP_USER');
  const envSmtpPass = readSmtpEnv('SMTP_PASS');
  const envSmtpPassword = readSmtpEnv('SMTP_PASSWORD');
  const envMailFromAddress = readSmtpEnv('MAIL_FROM_ADDRESS');

  const isGmailAddress = (addr: string) => /@(gmail|googlemail)\.com$/i.test(addr.trim());
  const hasGmailSignal = Boolean(
    gmailUser ||
    gmailPass ||
    envSmtpPass ||
    isGmailAddress(envSmtpUser) ||
    isGmailAddress(envMailFromAddress)
  );
  const isLegacyHostingerHost = envHost.toLowerCase().includes('hostinger.com');
  const smtpHost = !envHost || (isLegacyHostingerHost && hasGmailSignal) ? 'smtp.gmail.com' : envHost;
  const isGmailHost = smtpHost.toLowerCase().includes('gmail.com');

  let userSource = 'SMTP_USER';
  let smtpUser = envSmtpUser;
  if (isGmailHost) {
    if (gmailUser) {
      smtpUser = gmailUser;
      userSource = 'GMAIL_USER';
    } else if (isGmailAddress(envSmtpUser)) {
      smtpUser = envSmtpUser;
      userSource = 'SMTP_USER';
    } else if (isGmailAddress(envMailFromAddress)) {
      smtpUser = envMailFromAddress;
      userSource = 'MAIL_FROM_ADDRESS';
    } else if (envSmtpUser) {
      smtpUser = envSmtpUser;
      userSource = 'SMTP_USER';
    } else if (envMailFromAddress && envMailFromAddress.includes('@')) {
      smtpUser = envMailFromAddress;
      userSource = 'MAIL_FROM_ADDRESS';
    }
  } else if (!smtpUser) {
    if (gmailUser) {
      smtpUser = gmailUser;
      userSource = 'GMAIL_USER';
    } else if (envMailFromAddress && envMailFromAddress.includes('@')) {
      smtpUser = envMailFromAddress;
      userSource = 'MAIL_FROM_ADDRESS';
    }
  }
  smtpUser = smtpUser.replace(/\s+/g, '');

  let passSource = 'SMTP_PASS';
  let rawPassword = envSmtpPass;
  if (isGmailHost && gmailPass) {
    rawPassword = gmailPass;
    passSource = 'GMAIL_APP_PASSWORD';
  } else if (!rawPassword && envSmtpPassword) {
    rawPassword = envSmtpPassword;
    passSource = 'SMTP_PASSWORD';
  } else if (!rawPassword && gmailPass) {
    rawPassword = gmailPass;
    passSource = 'GMAIL_APP_PASSWORD';
  }
  const sanitizedPassword = rawPassword.replace(/^pass\s*=\s*/i, '');
  const smtpPassword = isGmailHost ? sanitizedPassword.replace(/\s+/g, '') : sanitizedPassword;

  const mailFromName = readSmtpEnv('MAIL_FROM_NAME') || 'ConnectUp';
  const mailFromAddress =
    isGmailHost && gmailUser && (!envMailFromAddress || !isGmailAddress(envMailFromAddress))
      ? gmailUser
      : (envMailFromAddress || smtpUser).replace(/\s+/g, '');

  return {
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPassword,
    mailFromName,
    mailFromAddress,
    userSource,
    passSource,
    isGmailHost,
    isLegacyHostingerHost: smtpHost.toLowerCase().includes('hostinger.com'),
  };
};

export const isSmtpConfigured = (): boolean => {
  const cfg = resolveSmtpConfig();
  return Boolean(cfg.smtpHost && cfg.smtpUser && cfg.smtpPassword);
};

const isSmtpNetworkError = (err: any): boolean => {
  const code = String(err?.code || '').toUpperCase();
  const msg = String(err?.message || '').toLowerCase();
  return (
    ['ETIMEDOUT', 'ECONNREFUSED', 'ENETUNREACH', 'EHOSTUNREACH', 'ESOCKET', 'ECONNRESET', 'EPIPE'].includes(code) ||
    msg.includes('greeting never received') ||
    msg.includes('connection timeout') ||
    msg.includes('timed out')
  );
};

export const formatSmtpDeliveryError = (err: any, fallback: string): { status: number; message: string } => {
  if (err?.code === 'SMTP_NOT_CONFIGURED') {
    return { status: 503, message: err.message };
  }
  const errText = String(err?.message || '');
  const lowerErr = errText.toLowerCase();
  const meta = err?.smtpMeta || {};
  if (errText.includes('535') || lowerErr.includes('invalid login')) {
    if (meta.isLegacyHostingerHost) {
      return {
        status: 502,
        message: `Production environment still has legacy Hostinger secrets (${meta.host} with ${meta.userSource} + ${meta.passSource}). Remove SMTP_HOST=smtp.hostinger.com and SMTP_PASSWORD, set GMAIL_USER and GMAIL_APP_PASSWORD (or SMTP_PASS), and redeploy.`,
      };
    }
    return {
      status: 502,
      message: `Gmail SMTP rejected credentials (535) from ${meta.userSource || 'SMTP_USER'} + ${meta.passSource || 'SMTP_PASS'}. Verify GMAIL_USER matches the exact Google account that generated the 16-character App Password.`,
    };
  }
  if (errText.includes('534') || lowerErr.includes('web login required') || lowerErr.includes('application-specific password')) {
    return {
      status: 502,
      message: `Google blocked SMTP sign-in (534) from ${meta.userSource || 'SMTP_USER'}. Enable 2-Step Verification and use a 16-character Google App Password in GMAIL_APP_PASSWORD / SMTP_PASS.`,
    };
  }
  if (isSmtpNetworkError(err)) {
    return {
      status: 502,
      message: `Could not reach ${meta.host || 'smtp.gmail.com'} on port ${meta.port || 465} or fallback port 587 (${err?.code || 'network timeout'}). Check outbound SMTP access on your production host.`,
    };
  }
  return { status: 502, message: fallback };
};

export const sendSmtpEmail = async (opts: {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  headers?: Record<string, string>;
}) => {
  const cfg = resolveSmtpConfig();
  if (!cfg.smtpHost || !cfg.smtpUser || !cfg.smtpPassword) {
    const cfgErr = new Error(
      'Gmail SMTP configuration missing (set GMAIL_USER or SMTP_USER, and GMAIL_APP_PASSWORD or SMTP_PASS)'
    );
    (cfgErr as any).code = 'SMTP_NOT_CONFIGURED';
    throw cfgErr;
  }

  const nodemailer = await getNodemailer();
  const attemptSend = async (port: number) => {
    const poolKey = `${cfg.smtpHost}:${port}:${cfg.smtpUser}:${cfg.smtpPassword}`;
    let transporter = cachedSmtpTransporters.get(poolKey);
    if (!transporter) {
      transporter = nodemailer.createTransport({
        pool: true,
        maxConnections: 3,
        maxMessages: 100,
        host: cfg.smtpHost,
        port,
        secure: port === 465,
        requireTLS: port === 587,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
        auth: {
          user: cfg.smtpUser,
          pass: cfg.smtpPassword,
        },
      });
      cachedSmtpTransporters.set(poolKey, transporter);
    }
    try {
      await transporter.sendMail({
        from: `"${cfg.mailFromName}" <${cfg.mailFromAddress}>`,
        to: opts.to,
        ...(opts.replyTo ? { replyTo: opts.replyTo } : {}),
        ...(opts.headers ? { headers: opts.headers } : {}),
        subject: opts.subject,
        text: opts.text,
        html: opts.html,
      });
      if (cfg.isGmailHost) preferredGmailPort = port;
    } catch (sendErr) {
      cachedSmtpTransporters.delete(poolKey);
      try { transporter.close?.(); } catch { /* ignore */ }
      throw sendErr;
    }
  };

  const primaryPort = cfg.isGmailHost && preferredGmailPort ? preferredGmailPort : cfg.smtpPort;
  try {
    await attemptSend(primaryPort);
  } catch (primaryErr: any) {
    if (cfg.isGmailHost && isSmtpNetworkError(primaryErr)) {
      const fallbackPort = primaryPort === 465 ? 587 : 465;
      try {
        await attemptSend(fallbackPort);
        return;
      } catch (fallbackErr: any) {
        (fallbackErr as any).smtpMeta = {
          host: cfg.smtpHost,
          port: `${primaryPort}->${fallbackPort}`,
          userSource: cfg.userSource,
          passSource: cfg.passSource,
          isLegacyHostingerHost: cfg.isLegacyHostingerHost,
        };
        throw fallbackErr;
      }
    }
    (primaryErr as any).smtpMeta = {
      host: cfg.smtpHost,
      port: primaryPort,
      userSource: cfg.userSource,
      passSource: cfg.passSource,
      isLegacyHostingerHost: cfg.isLegacyHostingerHost,
    };
    throw primaryErr;
  }
};

export const sendAuthCodeEmail = async (
  targetEmail: string,
  code: string,
  mode: 'signin' | 'signup' | 'reset_password'
) => {
  const isReset = mode === 'reset_password';
  const actionLabel = isReset
    ? 'reset your password'
    : mode === 'signup'
    ? 'complete your registration'
    : 'sign in to your account';
  const subject = isReset
    ? 'Your ConnectUp Password Reset Code'
    : 'Your ConnectUp Verification Code';
  const heading = isReset ? 'Password Reset Code' : 'Verification Code';
  const text = `Your ConnectUp ${isReset ? 'password reset' : 'verification'} code is: ${code}\n\nEnter this 6-digit code in the app to ${actionLabel}. It expires in 10 minutes.\n\nIf you did not request this code, you can safely ignore this email.`;
  const html = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; padding: 32px 24px; color: #18181b; background: #ffffff; border: 1px solid #e4e4e7;">
    <div style="margin-bottom: 24px;">
      <span style="font-size: 22px; font-weight: 800; letter-spacing: -0.03em; color: #18181b;">connect<span style="color: #f59e0b;">up</span></span>
    </div>
    <h2 style="margin: 0 0 12px 0; font-size: 20px; font-weight: 700; color: #09090b;">${escapeHtml(heading)}</h2>
    <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.6; color: #52525b;">Enter the 6-digit code below in the ConnectUp app to ${escapeHtml(actionLabel)}:</p>
    <div style="background: #fefce8; border: 1px solid #fde047; padding: 20px; text-align: center; margin-bottom: 24px;">
      <span style="font-family: 'Courier New', monospace; font-size: 32px; font-weight: 800; letter-spacing: 0.28em; color: #18181b;">${escapeHtml(code)}</span>
    </div>
    <p style="margin: 0 0 8px 0; font-size: 12px; color: #71717a;">This code expires in <strong>10 minutes</strong>. Never share it with anyone.</p>
    <p style="margin: 0; font-size: 12px; color: #a1a1aa;">If you didn't request this, you can safely ignore this email.</p>
  </div>`;

  await sendSmtpEmail({
    to: targetEmail,
    subject,
    text,
    html,
  });
};
