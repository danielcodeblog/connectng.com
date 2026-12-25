export type ScamRiskLevel = 'safe' | 'caution' | 'high';

export type ScamFlagCategory =
  | 'advance_fee'
  | 'off_platform'
  | 'crypto_or_gift'
  | 'credential_phishing'
  | 'suspicious_link'
  | 'urgency_pressure';

export interface ScamSignal {
  id: string;
  category: ScamFlagCategory;
  severity: 'caution' | 'high';
  title: string;
  explanation: string;
  matchedText?: string;
}

export interface InspectedLinkResult {
  rawUrl: string;
  normalizedUrl: string;
  hostname: string;
  protocol: string;
  isSuspicious: boolean;
  isShortener: boolean;
  isTrustedPlatform: boolean;
  severity: ScamRiskLevel;
  status: 'verified' | 'clean' | 'caution' | 'high';
  reason: string | null;
  reasons: string[];
}

export interface ScamAnalysisResult {
  level: ScamRiskLevel;
  score: number;
  signals: ScamSignal[];
  summary: string;
  recommendation: string;
  urls: string[];
  inspectedLinks: InspectedLinkResult[];
}

export interface BlockedUserEntry {
  id: string;
  name: string;
  reason?: string;
  blockedAt: string;
}

export type ScamReportCategory =
  | 'advance_fee_scam'
  | 'fake_investor_impersonation'
  | 'crypto_or_wire_fraud'
  | 'phishing_or_malicious_link'
  | 'fake_traction_or_metrics'
  | 'off_platform_harassment'
  | 'other';

export const SCAM_REPORT_CATEGORIES: {
  id: ScamReportCategory;
  label: string;
  description: string;
}[] = [
  {
    id: 'advance_fee_scam',
    label: 'Upfront Fee / Retainer Scam',
    description: 'Asking for pitch, due diligence, onboarding, or escrow fees before funding.',
  },
  {
    id: 'fake_investor_impersonation',
    label: 'Impersonation / Fake Investor',
    description: 'Pretending to represent a real VC firm, angel syndicate, or founder.',
  },
  {
    id: 'crypto_or_wire_fraud',
    label: 'Crypto / Irreversible Transfer',
    description: 'Requesting USDT, BTC, gift cards, or unverified wire/Zelle payments.',
  },
  {
    id: 'phishing_or_malicious_link',
    label: 'Phishing / Suspicious Link',
    description: 'Sending shortened, lookalike, or credential-harvesting login links.',
  },
  {
    id: 'fake_traction_or_metrics',
    label: 'Fabricated Metrics / Pitch Fraud',
    description: 'Stolen pitch deck, falsified revenue proof, or deceptive identity.',
  },
  {
    id: 'off_platform_harassment',
    label: 'Off-Platform Pressure',
    description: 'Pressuring immediate migration to Telegram/WhatsApp with high urgency.',
  },
];

export const SCAM_GOLDEN_RULES = [
  {
    number: '01',
    title: 'Never pay an upfront fee to raise capital or pitch',
    detail:
      'Legitimate angels and venture funds never charge onboarding, processing, legal retainer, or due-diligence release fees before signing verified term sheets.',
  },
  {
    number: '02',
    title: 'Keep early diligence and deal terms inside Connect Up',
    detail:
      'Scammers rush targets onto Telegram, WhatsApp, or private emails to evade moderation logs before asking for transfers or sensitive credentials.',
  },
  {
    number: '03',
    title: 'Verify identity on live video and official firm domains',
    detail:
      'Confirm the person’s role via an official fund website or LinkedIn, match email domains, and meet over live video before sharing banking details or unredacted cap tables.',
  },
  {
    number: '04',
    title: 'Never send crypto, gift cards, OTPs, or banking logins',
    detail:
      'Equity investments use regulated legal counsel, licensed escrow, or documented SAFE/equity instruments—never irreversible crypto wallets or security codes.',
  },
];

export const ROLE_SCAM_SIGNS: {
  founders: { title: string; sign: string }[];
  investors: { title: string; sign: string }[];
} = {
  founders: [
    {
      title: 'Due-diligence or legal retainer fee',
      sign: 'Claims a commitment is approved if you first pay $200–$5,000 for compliance, notarization, or platform release.',
    },
    {
      title: 'Instant term sheet without diligence',
      sign: 'Offers hundreds of thousands within hours without reviewing product traction, customer metrics, or a live call.',
    },
    {
      title: 'Lookalike VC domain or free webmail',
      sign: 'Uses Gmail, Proton, or misspelled fund domains (e.g., sequoia-capital-partners.co) instead of verified firm addresses.',
    },
  ],
  investors: [
    {
      title: 'Urgent bridge round via crypto or wire',
      sign: 'Pushes for immediate USDT, Bitcoin, or personal-account wire transfer to "hold allocation" before paperwork.',
    },
    {
      title: 'Unverified deck & camera-off calls',
      sign: 'Refuses live video walkthroughs, hides team identities, or shares mismatched revenue screenshots.',
    },
    {
      title: 'Fake data-room login prompts',
      sign: 'Sends shortened URLs or lookalike Google/DocSend login pages asking for your email password or 2FA code.',
    },
  ],
};

const SHORTENER_DOMAINS = new Set([
  'bit.ly',
  'bitly.com',
  'tinyurl.com',
  'tinyurl.one',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'rebrand.ly',
  'cutt.ly',
  'shorturl.at',
  'rb.gy',
  'tiny.cc',
  'tiny.one',
  't.me',
  'wa.me',
  'chat.whatsapp.com',
  'linktr.ee',
  'lnkd.in',
  't.ly',
  'dub.sh',
  'v.gd',
  'x.co',
  'clck.ru',
  'surl.li',
]);

const HIGH_RISK_TLDS = new Set([
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'zip',
  'mov',
  'top',
  'click',
  'buzz',
  'cfd',
  'sbs',
  'rest',
  'work',
  'icu',
]);

const TRUSTED_BRAND_RULES: { keyword: string; officialDomains: string[]; label: string }[] = [
  { keyword: 'connectupp', officialDomains: ['connectupp.com'], label: 'Connect Up' },
  { keyword: 'connectup', officialDomains: ['connectupp.com', 'connectup.com'], label: 'Connect Up' },
  { keyword: 'docsend', officialDomains: ['docsend.com'], label: 'DocSend' },
  { keyword: 'docusign', officialDomains: ['docusign.com', 'docusign.net'], label: 'DocuSign' },
  { keyword: 'carta', officialDomains: ['carta.com'], label: 'Carta' },
  { keyword: 'angellist', officialDomains: ['angellist.com', 'wellfound.com'], label: 'AngelList' },
  { keyword: 'ycombinator', officialDomains: ['ycombinator.com', 'startupschool.org'], label: 'Y Combinator' },
  { keyword: 'sequoia', officialDomains: ['sequoiacap.com'], label: 'Sequoia Capital' },
  { keyword: 'a16z', officialDomains: ['a16z.com'], label: 'a16z' },
  { keyword: 'calendly', officialDomains: ['calendly.com'], label: 'Calendly' },
  { keyword: 'metamask', officialDomains: ['metamask.io'], label: 'MetaMask' },
  { keyword: 'coinbase', officialDomains: ['coinbase.com'], label: 'Coinbase' },
  { keyword: 'binance', officialDomains: ['binance.com', 'binance.us'], label: 'Binance' },
  { keyword: 'paypal', officialDomains: ['paypal.com'], label: 'PayPal' },
  { keyword: 'stripe', officialDomains: ['stripe.com'], label: 'Stripe' },
  { keyword: 'dropbox', officialDomains: ['dropbox.com', 'dropboxusercontent.com'], label: 'Dropbox' },
  { keyword: 'google', officialDomains: ['google.com', 'googleapis.com', 'goo.gle'], label: 'Google' },
  { keyword: 'linkedin', officialDomains: ['linkedin.com', 'lnkd.in'], label: 'LinkedIn' },
  { keyword: 'zoom', officialDomains: ['zoom.us', 'zoom.com'], label: 'Zoom' },
  { keyword: 'notion', officialDomains: ['notion.so', 'notion.site', 'notion.com'], label: 'Notion' },
];

const OFFICIAL_VERIFIED_DOMAINS = new Set([
  'connectupp.com',
  'docsend.com',
  'docusign.com',
  'docusign.net',
  'carta.com',
  'angellist.com',
  'wellfound.com',
  'ycombinator.com',
  'sequoiacap.com',
  'a16z.com',
  'calendly.com',
  'zoom.us',
  'notion.so',
  'notion.site',
  'dropbox.com',
  'google.com',
  'github.com',
  'stripe.com',
  'linkedin.com',
  'pitch.com',
  'loom.com',
  'figma.com',
]);

const KNOWN_GENERIC_TLDS =
  'com|org|net|io|co|ai|app|dev|vc|fund|xyz|info|biz|me|us|uk|ca|de|fr|nl|ch|sg|in|gg|so|sh|ly|to|cc|tv|tk|ml|ga|cf|gq|top|click|buzz|zip|mov|cfd|sbs|work|icu|rest|site|online|tech|club|pro|law|capital|ventures|partners|finance|cash|money';

const FULL_URL_REGEX = /\b(?:https?:\/\/|www\.)[^\s<>"'`)\]]+/gi;
const DANGEROUS_SCHEME_REGEX = /\b(?:javascript|vbscript|file):[^\s<>"'`)\]]*|data:(?:text\/html|image\/svg\+xml)[^\s<>"'`)\]]*/gi;
const BARE_IP_URL_REGEX = /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?(?:\/[^\s<>"'`)\]]*)?/g;
const BARE_DOMAIN_URL_REGEX = new RegExp(
  `(^|[\\s(\\[<{"'])((?:[a-z0-9-]+\\.)+(?:${KNOWN_GENERIC_TLDS})(?::\\d{1,5})?(?:\\/[^\\s<>"'\`)\\]]*)?)(?=$|[\\s.,!?;:)\\]}>"'])`,
  'gi'
);

const DANGEROUS_FILE_EXT_REGEX = /\.(exe|scr|apk|bat|cmd|ps1|vbs|msi|dmg|iso|lnk|hta)(?:$|[?#])/i;
const PHISHING_PATH_KEYWORDS_REGEX =
  /(login|signin|sign-in|verify|verification|wallet|claim|airdrop|escrow|unlock|auth|seed-?phrase|recover|webmail|passcode|kyc-?release)/i;
const REDIRECT_PARAM_KEYS = new Set(['redirect', 'redirect_uri', 'redirect_url', 'url', 'next', 'target', 'dest', 'destination', 'continue', 'return', 'return_to', 'u']);

function matchesDomain(hostname: string, baseDomain: string): boolean {
  const host = hostname.toLowerCase();
  const base = baseDomain.toLowerCase();
  return host === base || host.endsWith(`.${base}`);
}

function cleanMatchedUrl(raw: string): string {
  return raw.trim().replace(/[.,!?;:'")\]>]+$/g, '');
}

export function extractUrlsFromText(text: string): string[] {
  if (!text || typeof text !== 'string') return [];

  const found: string[] = [];
  const seenNormalized = new Set<string>();

  const pushCandidate = (candidate: string) => {
    const cleaned = cleanMatchedUrl(candidate);
    if (!cleaned || cleaned.length < 4) return;
    const dedupeKey = cleaned.toLowerCase();
    if (!seenNormalized.has(dedupeKey)) {
      seenNormalized.add(dedupeKey);
      found.push(cleaned);
    }
  };

  for (const match of text.match(DANGEROUS_SCHEME_REGEX) || []) {
    pushCandidate(match);
  }

  for (const match of text.match(FULL_URL_REGEX) || []) {
    pushCandidate(match);
  }

  for (const match of text.match(BARE_IP_URL_REGEX) || []) {
    const cleaned = cleanMatchedUrl(match);
    const octets = cleaned.split('/')[0].split(':')[0].split('.').map(Number);
    if (octets.length === 4 && octets.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
      const alreadyCovered = found.some((u) => u.includes(cleaned));
      if (!alreadyCovered) pushCandidate(cleaned);
    }
  }

  let domainMatch: RegExpExecArray | null;
  BARE_DOMAIN_URL_REGEX.lastIndex = 0;
  while ((domainMatch = BARE_DOMAIN_URL_REGEX.exec(text)) !== null) {
    const prefixIndex = domainMatch.index + (domainMatch[1]?.length || 0);
    // Ignore email address hostnames (preceded by '@')
    if (prefixIndex > 0 && text[prefixIndex - 1] === '@') {
      continue;
    }
    const candidate = cleanMatchedUrl(domainMatch[2]);
    if (!candidate) continue;
    const lowerCandidate = candidate.toLowerCase();
    // Skip if already part of a captured http(s):// or www. URL
    const alreadyCovered = found.some((existing) => existing.toLowerCase().includes(lowerCandidate));
    if (!alreadyCovered) {
      pushCandidate(candidate);
    }
  }

  return found;
}

interface PatternRule {
  id: string;
  category: ScamFlagCategory;
  severity: 'caution' | 'high';
  title: string;
  explanation: string;
  regex: RegExp;
}

const TEXT_SCAM_RULES: PatternRule[] = [
  {
    id: 'advance-fee-demand',
    category: 'advance_fee',
    severity: 'high',
    title: 'Possible upfront fee or retainer demand',
    explanation:
      'Requests for processing, verification, compliance, escrow release, or retainer fees before funding are a primary investment scam pattern.',
    regex:
      /\b(upfront\s+fee|processing\s+fee|due\s+diligence\s+fee|onboarding\s+fee|verification\s+fee|escrow\s+(release\s+)?fee|release\s+fee|retainer\s+fee|registration\s+fee|clearance\s+fee|compliance\s+fee|notary\s+fee|audit\s+fee|application\s+fee|activation\s+fee|stamp\s+duty|admin(?:istrative)?\s+fee|wire\s+charges?|pay\s+first|deposit\s+first|wire\s+first|refundable\s+(?:security\s+)?deposit|pay\s+(?:our|the)\s+(?:lawyer|attorney|notary)|(?:send|wire|pay|transfer)\s+\$?\d{2,6}(?:\s+(?:upfront|for\s+fees?|for\s+compliance|for\s+escrow|to\s+release)))\b/i,
  },
  {
    id: 'crypto-gift-payment',
    category: 'crypto_or_gift',
    severity: 'high',
    title: 'Irreversible crypto, wallet, or gift-card request',
    explanation:
      'Scammers favor cryptocurrency, wallet approvals, gift cards, or peer-to-peer transfers because payments cannot be reversed.',
    regex:
      /\b(usdt|usdc|trc-?20|erc-?20|bep-?20|bitcoin|btc\s+address|eth\s+address|sol\s+address|crypto\s+wallet|wallet\s+address|(?:connect|validate|verify|sync)\s+(?:your\s+)?wallet|metamask|trust\s+wallet|seed\s+phrase|recovery\s+phrase|gift\s+card|itunes\s+card|steam\s+card|apple\s+card|western\s+union|moneygram|binance\s+pay|friends\s+(?:&|and)\s+family|(?:pay|send|wire|transfer)\s+(?:via|with|on|through)\s+(?:zelle|cash\s*app|cashapp|venmo|crypto))\b/i,
  },
  {
    id: 'credential-phishing',
    category: 'credential_phishing',
    severity: 'high',
    title: 'Sensitive credential, OTP, or remote-access request',
    explanation:
      'Never share one-time passcodes, passwords, private keys, banking PINs, or remote desktop access with any contact.',
    regex:
      /\b(otp\s+code|one-?time\s+pass(?:word|code)|verification\s+code|2fa\s+code|security\s+code|bank\s+login|banking\s+pin|atm\s+pin|cvv|routing\s+pin|share\s+your\s+password|send\s+(?:me\s+)?your\s+(?:code|otp|password)|confirm\s+your\s+password|private\s+key|teamviewer|anydesk)\b/i,
  },
  {
    id: 'off-platform-migration',
    category: 'off_platform',
    severity: 'caution',
    title: 'Push to move conversation off Connect Up',
    explanation:
      'Moving quickly to Telegram, WhatsApp, or private channels removes platform audit trails—verify identity before leaving Connect Up.',
    regex:
      /\b(?:message|text|dm|ping|reach|add|chat|move|switch|contact|write|continue|talk)(?:\s+(?:me|us|my\s+(?:partner|manager|assistant)))?\s+(?:on|via|to|over)\s+(?:telegram|whatsapp|signal|wechat|viber|discord)\b|\b(?:t\.me\/|wa\.me\/|chat\.whatsapp\.com\/|telegram\s*@[\w.]+|whatsapp\s*\+?\d{6,})/i,
  },
  {
    id: 'urgency-guarantee',
    category: 'urgency_pressure',
    severity: 'caution',
    title: 'Artificial urgency or guaranteed funding claim',
    explanation:
      'Claims of guaranteed funding without diligence or countdown pressure to pay immediately are common manipulation tactics.',
    regex:
      /\b(guaranteed\s+funding|100%\s+approved|pre-?approved\s+for\s+funding|approved\s+without\s+(?:a\s+)?(?:call|pitch|diligence)|wire\s+within\s+\d+\s+(?:hours?|minutes?)|send\s+within\s+\d+\s+(?:hours?|minutes?)|pay\s+within\s+\d+\s+(?:hours?|minutes?)|last\s+chance\s+to\s+claim|urgent\s+release\s+of\s+funds)\b/i,
  },
  {
    id: 'vc-webmail-impersonation',
    category: 'credential_phishing',
    severity: 'caution',
    title: 'Free webmail address used for investment or escrow claim',
    explanation:
      'Established funds and escrow counsel communicate from verified firm domains rather than free Gmail, Yahoo, Outlook, or Proton accounts.',
    regex:
      /\b(?:(?:vc|venture|fund|investor|partner|capital|syndicate|escrow|grant|investment\s+committee)[\s\S]{0,90}@(?:gmail\.com|yahoo\.com|hotmail\.com|outlook\.com|proton\.me|protonmail\.com|mail\.com|aol\.com)|@(?:gmail\.com|yahoo\.com|hotmail\.com|outlook\.com|proton\.me|protonmail\.com|mail\.com|aol\.com)[\s\S]{0,90}(?:vc|venture|fund|investor|investment\s+committee|escrow|funding\s+approved))\b/i,
  },
];

export function inspectExternalLink(rawUrl: string): InspectedLinkResult {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return {
      rawUrl: '',
      normalizedUrl: '',
      hostname: '',
      protocol: '',
      isSuspicious: false,
      isShortener: false,
      isTrustedPlatform: false,
      severity: 'safe',
      status: 'clean',
      reason: null,
      reasons: [],
    };
  }

  const cleaned = cleanMatchedUrl(rawUrl);

  // Immediately flag dangerous non-HTTP(S) URI schemes
  if (/^(javascript|vbscript|data|file|about):/i.test(cleaned)) {
    const scheme = cleaned.split(':')[0].toLowerCase();
    const reasons = [`Dangerous executable or script URI scheme (${scheme}:)`];
    return {
      rawUrl: cleaned,
      normalizedUrl: cleaned,
      hostname: '',
      protocol: `${scheme}:`,
      isSuspicious: true,
      isShortener: false,
      isTrustedPlatform: false,
      severity: 'high',
      status: 'high',
      reason: reasons[0],
      reasons,
    };
  }

  const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;

  try {
    const parsed = new URL(normalized);
    const hostname = parsed.hostname.toLowerCase();
    const bareHost = hostname.replace(/^www\./, '');
    const reasons: string[] = [];
    const state: { severity: ScamRiskLevel } = { severity: 'safe' };

    const escalate = (next: ScamRiskLevel, reason: string) => {
      if (!reasons.includes(reason)) reasons.push(reason);
      if (next === 'high' || (next === 'caution' && state.severity === 'safe')) {
        state.severity = next;
      }
    };

    const isShortener = SHORTENER_DOMAINS.has(bareHost);
    const isTrustedPlatform =
      Array.from(OFFICIAL_VERIFIED_DOMAINS).some((d) => matchesDomain(bareHost, d)) &&
      parsed.protocol === 'https:';

    if (parsed.username || parsed.password) {
      escalate('high', 'Deceptive @ login credential embedded in URL (common domain-spoofing trick)');
    }

    if (hostname.includes('xn--')) {
      escalate('high', `Punycode/homograph internationalized domain (${hostname})`);
    } else if (/[\u0400-\u04FF\u0370-\u03FF]/.test(rawUrl)) {
      escalate('high', `Mixed-script lookalike characters detected in URL (${hostname})`);
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.startsWith('[')) {
      escalate('high', `Direct IP address URL instead of a verified domain (${hostname})`);
    }

    if (parsed.protocol === 'http:' && bareHost !== 'localhost' && bareHost !== '127.0.0.1') {
      escalate('caution', 'Unencrypted HTTP link (not protected with HTTPS)');
    }

    if (isShortener) {
      const hasSuspiciousSlug = PHISHING_PATH_KEYWORDS_REGEX.test(parsed.pathname + parsed.search);
      escalate(
        hasSuspiciousSlug ? 'high' : 'caution',
        `Shortened or off-platform redirect link (${bareHost}) hides the final destination`
      );
    }

    // Check open-redirect parameters pointing elsewhere
    for (const [key, val] of parsed.searchParams.entries()) {
      if (REDIRECT_PARAM_KEYS.has(key.toLowerCase()) && /^(https?:\/\/|\/\/)/i.test(val.trim())) {
        escalate('caution', `Contains open-redirect parameter (${key}=) forwarding to an external site`);
        break;
      }
    }

    // Brand lookalike check (ensure subdomains of the real brand are allowed, but evil-docsend.com is flagged)
    for (const brand of TRUSTED_BRAND_RULES) {
      if (bareHost.includes(brand.keyword)) {
        const isOfficial = brand.officialDomains.some((official) => matchesDomain(bareHost, official));
        if (!isOfficial) {
          escalate('high', `Potential ${brand.label} lookalike or impersonation domain (${bareHost})`);
          break;
        }
      }
    }

    // Check dangerous downloadable binaries
    if (DANGEROUS_FILE_EXT_REGEX.test(parsed.pathname)) {
      escalate('high', 'Links directly to an executable, archive installer, or script file');
    }

    // Phishing path/domain keywords on non-official hosts
    const isOfficialAuthHost =
      matchesDomain(bareHost, 'docsend.com') ||
      matchesDomain(bareHost, 'docusign.com') ||
      matchesDomain(bareHost, 'docusign.net') ||
      matchesDomain(bareHost, 'google.com') ||
      matchesDomain(bareHost, 'connectupp.com') ||
      matchesDomain(bareHost, 'carta.com') ||
      matchesDomain(bareHost, 'stripe.com');

    if (PHISHING_PATH_KEYWORDS_REGEX.test(`${bareHost}${parsed.pathname}`) && !isOfficialAuthHost) {
      const hasRiskyTld = HIGH_RISK_TLDS.has(bareHost.split('.').pop() || '');
      escalate(
        hasRiskyTld ? 'high' : 'caution',
        'Contains login, wallet, claim, or verification keywords on an unverified domain'
      );
    } else {
      const tld = bareHost.split('.').pop() || '';
      if (HIGH_RISK_TLDS.has(tld)) {
        escalate('caution', `Uses a high-abuse top-level domain (.${tld}); verify the sender independently`);
      }
    }

    const labelCount = bareHost.split('.').length;
    if (labelCount >= 4 && !isOfficialAuthHost) {
      escalate('caution', `Deeply nested subdomain (${bareHost}) often used to mask phishing sites`);
    }

    const severity = state.severity;
    const isSuspicious = reasons.length > 0;
    const status: InspectedLinkResult['status'] =
      severity === 'high'
        ? 'high'
        : severity === 'caution'
          ? 'caution'
          : isTrustedPlatform
            ? 'verified'
            : 'clean';

    return {
      rawUrl: cleaned,
      normalizedUrl: parsed.toString(),
      hostname,
      protocol: parsed.protocol,
      isSuspicious,
      isShortener,
      isTrustedPlatform: isTrustedPlatform && !isSuspicious,
      severity,
      status,
      reason: reasons[0] || null,
      reasons,
    };
  } catch {
    const reasons = ['Malformed or unverified URL format'];
    return {
      rawUrl: cleaned,
      normalizedUrl: normalized,
      hostname: '',
      protocol: '',
      isSuspicious: true,
      isShortener: false,
      isTrustedPlatform: false,
      severity: 'high',
      status: 'high',
      reason: reasons[0],
      reasons,
    };
  }
}

export function analyzeMessageSafety(text: string | null | undefined): ScamAnalysisResult {
  if (!text || typeof text !== 'string') {
    return {
      level: 'safe',
      score: 0,
      signals: [],
      summary: 'No suspicious signals detected.',
      recommendation: 'Still verify new contacts over live video before sharing sensitive documents.',
      urls: [],
      inspectedLinks: [],
    };
  }

  const trimmed = text.trim();
  if (!trimmed) {
    return {
      level: 'safe',
      score: 0,
      signals: [],
      summary: 'No suspicious signals detected.',
      recommendation: 'Still verify new contacts over live video before sharing sensitive documents.',
      urls: [],
      inspectedLinks: [],
    };
  }

  const signals: ScamSignal[] = [];
  const seenIds = new Set<string>();

  for (const rule of TEXT_SCAM_RULES) {
    const match = trimmed.match(rule.regex);
    if (match && !seenIds.has(rule.id)) {
      seenIds.add(rule.id);
      signals.push({
        id: rule.id,
        category: rule.category,
        severity: rule.severity,
        title: rule.title,
        explanation: rule.explanation,
        matchedText: match[0].trim(),
      });
    }
  }

  const urls = extractUrlsFromText(trimmed);
  const inspectedLinks: InspectedLinkResult[] = [];

  for (const url of urls) {
    const check = inspectExternalLink(url);
    inspectedLinks.push(check);
    const linkSignalKey = `link-${check.hostname || check.normalizedUrl || url}`;
    if (check.isSuspicious && !seenIds.has(linkSignalKey)) {
      seenIds.add(linkSignalKey);
      const linkSeverity: 'caution' | 'high' = check.severity === 'high' ? 'high' : 'caution';
      signals.push({
        id: linkSignalKey,
        category: 'suspicious_link',
        severity: linkSeverity,
        title:
          linkSeverity === 'high'
            ? 'High-risk or deceptive link detected'
            : check.isShortener
              ? 'Shortened or off-platform redirect link'
              : 'Unverified external link',
        explanation: `${check.reasons.join('. ')}. Do not enter passwords, 2FA codes, or wallet approvals unless you verified the official domain.`,
        matchedText: url,
      });
    }
  }

  const highCount = signals.filter((s) => s.severity === 'high').length;
  const cautionCount = signals.filter((s) => s.severity === 'caution').length;
  const level: ScamRiskLevel =
    highCount > 0 || cautionCount >= 2 ? 'high' : signals.length > 0 ? 'caution' : 'safe';

  const score = Math.min(100, highCount * 45 + cautionCount * 22);

  const summary =
    level === 'high'
      ? 'High-risk scam patterns detected. Do not pay upfront fees, send crypto, click deceptive links, or share logins/OTPs.'
      : level === 'caution'
        ? 'Caution advised. Verify the sender identity and true destination domain before clicking links or moving off-platform.'
        : inspectedLinks.length > 0
          ? `Scanned ${inspectedLinks.length} link${inspectedLinks.length === 1 ? '' : 's'} and message text — no common scam or phishing indicators matched.`
          : 'No common scam indicators matched in this text.';

  const recommendation =
    level === 'high'
      ? 'Stop engaging, do not send money or credentials, and report + block this account in Trust & Safety.'
      : level === 'caution'
        ? 'Keep conversation inside Connect Up, confirm identity on live video, and avoid unverified redirects.'
        : 'Looks clean on pattern check. Always confirm investment terms through verified company emails and live video.';

  return {
    level,
    score,
    signals,
    summary,
    recommendation,
    urls,
    inspectedLinks,
  };
}

export function analyzeConversationSafety(
  messages: Array<{ text?: string; isMe?: boolean; type?: string }>
): ScamAnalysisResult {
  const peerText = messages
    .filter((m) => !m.isMe && m.type === 'text' && typeof m.text === 'string')
    .slice(-15)
    .map((m) => m.text as string)
    .join('\n');

  return analyzeMessageSafety(peerText);
}

export function getFlaggedMessageSnippet(
  messages: Array<{ text?: string; isMe?: boolean; type?: string }>
): string {
  const peerMessages = messages
    .filter((m) => !m.isMe && m.type === 'text' && typeof m.text === 'string')
    .slice(-15)
    .reverse();

  for (const msg of peerMessages) {
    const res = analyzeMessageSafety(msg.text);
    if (res.level === 'high') {
      return (msg.text || '').trim().slice(0, 480);
    }
  }
  for (const msg of peerMessages) {
    const res = analyzeMessageSafety(msg.text);
    if (res.level === 'caution') {
      return (msg.text || '').trim().slice(0, 480);
    }
  }
  return '';
}
