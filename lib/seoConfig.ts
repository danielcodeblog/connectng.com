/**
 * Shared SEO & AEO (Answer Engine Optimization) configuration for Connect Up.
 * Keep this module pure TypeScript (no asset/image imports) so both server.ts
 * (Node/tsx) and client React components can import it safely.
 */

export const DEFAULT_SITE_URL = 'https://connectupp.com';

export const SITE_META = {
  name: 'Connect Up',
  alternateName: 'ConnectUp',
  tagline: 'The fluid ecosystem for visionaries. Raise faster. Build better.',
  description:
    'Connect with verified investors, showcase your startup pitch, and raise capital faster with Connect Up—built for founders and early-stage backers.',
  contactEmail: 'support@connectupp.com',
  ogImage:
    'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=1200&h=630&q=80',
  faviconSvg: '/favicon.svg',
  faviconPng: '/icon-512.png',
  language: 'en-US',
} as const;

export interface SiteNavLink {
  name: string;
  path: string;
  description: string;
}

export const SITE_NAV_LINKS: SiteNavLink[] = [
  {
    name: 'Home',
    path: '/',
    description: 'Founder and early-stage investor matching platform.',
  },
  {
    name: 'About',
    path: '/about',
    description: 'Our mission to remove warm-intro bottlenecks in startup fundraising.',
  },
  {
    name: 'Blog',
    path: '/blog',
    description: 'Founder playbooks, investor insights, and seed fundraising guides.',
  },
  {
    name: 'For Founders',
    path: '/founders',
    description: 'Create a startup pitch and connect directly with aligned backers.',
  },
  {
    name: 'For Investors',
    path: '/investor',
    description: 'Discover vetted early-stage startups filtered by stage and sector.',
  },
  {
    name: 'Pricing',
    path: '/#pricing',
    description: 'Free Access, 7-day Pro Trial, and Pro Connect membership plans.',
  },
  {
    name: 'Contact',
    path: '/contact',
    description: 'Support, founder onboarding, and ecosystem partnerships.',
  },
  {
    name: 'Sign In',
    path: '/auth',
    description: 'Sign in or create a free founder or investor Connect Up account.',
  },
];

export interface SitemapPageEntry {
  path: string;
  changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority: string;
  lastmod: string;
  title: string;
  description: string;
  image?: {
    loc: string;
    title: string;
    caption?: string;
  };
  images?: Array<{
    loc: string;
  }>;
}

export interface SitemapBlogEntry {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  authorRole: string;
  datePublished: string; // ISO YYYY-MM-DD
  dateLabel: string;
  readTime: string;
  takeaways: string[];
  imageUrl?: string;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export function slugifyBlogTitle(input: string): string {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function escapeXml(value: string): string {
  return String(value || '')
    // Strip characters disallowed in XML 1.0
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function sanitizeSitemapHttpUrl(raw?: string | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || /[\s\u0000-\u001F<>]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function normalizeIsoDate(raw?: string | null, fallback = '2026-10-22'): string {
  const todayIso = new Date().toISOString().slice(0, 10);
  const safeFallback = /^\d{4}-\d{2}-\d{2}$/.test(fallback) && fallback <= todayIso ? fallback : todayIso;
  if (!raw || typeof raw !== 'string') return safeFallback;
  const trimmed = raw.trim();
  let candidate: string | null = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00Z`);
    if (!Number.isNaN(parsed.getTime())) {
      candidate = trimmed;
    }
  } else {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      candidate = parsed.toISOString().slice(0, 10);
    }
  }
  if (!candidate) return safeFallback;
  return candidate > todayIso ? todayIso : candidate;
}

export function normalizeBaseUrl(raw?: string | null): string {
  if (!raw) return DEFAULT_SITE_URL;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(trimmed)) {
    return DEFAULT_SITE_URL;
  }
  return trimmed;
}

export const STATIC_PUBLIC_PAGES: SitemapPageEntry[] = [
  {
    path: '/',
    changefreq: 'daily',
    priority: '1.0',
    lastmod: '2026-12-30',
    title: 'Connect Up | Founder & Investor Matching Platform',
    description:
      'Connect with verified investors, showcase your startup pitch, and raise capital faster with Connect Up.',
    image: {
      loc: SITE_META.ogImage,
      title: 'Connect Up Founder & Investor Ecosystem',
      caption: 'Founders and early-stage investors collaborating on Connect Up.',
    },
    images: [
      { loc: '/icon-512.png' },
      { loc: SITE_META.ogImage },
    ],
  },
  {
    path: '/home',
    changefreq: 'weekly',
    priority: '0.9',
    lastmod: '2026-12-24',
    title: 'Ecosystem Overview | Connect Up',
    description:
      'Explore how Connect Up connects early-stage founders and active investors through structured matching, pitch tools, and direct messaging.',
  },
  {
    path: '/blog',
    changefreq: 'weekly',
    priority: '0.9',
    lastmod: '2026-10-22',
    title: 'Founder & Investor Playbooks | Connect Up Blog',
    description:
      'Practical guides on seed fundraising, pitching angels, investor diligence, traction metrics, and cross-border startup networking.',
  },
  {
    path: '/about',
    changefreq: 'monthly',
    priority: '0.8',
    lastmod: '2026-12-24',
    title: 'About Connect Up | Our Mission & Protocol',
    description:
      'Learn why Connect Up was built to remove warm-intro bottlenecks and create direct, transparent capital matching worldwide.',
  },
  {
    path: '/contact',
    changefreq: 'monthly',
    priority: '0.7',
    lastmod: '2026-12-24',
    title: 'Contact Connect Up | Support & Partnerships',
    description:
      'Reach the Connect Up team at support@connectupp.com for founder support, investor inquiries, and ecosystem partnerships.',
  },
  {
    path: '/auth',
    changefreq: 'monthly',
    priority: '0.6',
    lastmod: '2026-12-24',
    title: 'Sign In or Join Connect Up',
    description:
      'Create a free founder or investor account to pitch startups, match with aligned backers, and start direct diligence conversations.',
  },
  {
    path: '/founders',
    changefreq: 'weekly',
    priority: '0.8',
    lastmod: '2026-12-24',
    title: 'For Founders | Connect Up',
    description:
      'Showcase your startup pitch, track investor readiness, model runway, and connect directly with angel investors on Connect Up.',
  },
  {
    path: '/investor',
    changefreq: 'weekly',
    priority: '0.8',
    lastmod: '2026-12-24',
    title: 'For Investors | Connect Up',
    description:
      'Discover early-stage startups filtered by stage, sector, and traction through mutual opt-in matching on Connect Up.',
  },
  {
    path: '/privacy',
    changefreq: 'yearly',
    priority: '0.4',
    lastmod: '2026-12-24',
    title: 'Privacy Policy | Connect Up',
    description:
      'Read how Connect Up protects account data, pitch materials, messages, and privacy preferences.',
  },
  {
    path: '/terms',
    changefreq: 'yearly',
    priority: '0.4',
    lastmod: '2026-12-24',
    title: 'Terms of Service | Connect Up',
    description:
      'Review the terms governing use of Connect Up by founders, investors, and partners.',
  },
];

export interface RouteSeoMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'article';
}

export function getRouteSeoMeta(
  pathname: string,
  baseUrl: string = DEFAULT_SITE_URL,
  posts: SitemapBlogEntry[] = CORE_BLOG_ENTRIES
): RouteSeoMeta {
  const origin = normalizeBaseUrl(baseUrl);
  const cleanPath = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';

  if (cleanPath.startsWith('/blog/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/'.length));
    const matched = posts.find((p) => slugifyBlogTitle(p.slug || p.title) === slugifyBlogTitle(slug));
    if (matched) {
      return {
        title: `${matched.title} | ${SITE_META.name}`,
        description: matched.excerpt,
        canonicalUrl: `${origin}/blog/${encodeURIComponent(matched.slug)}`,
        ogType: 'article',
      };
    }
  }

  if (cleanPath === '/home' || cleanPath === '/') {
    const rootPage = STATIC_PUBLIC_PAGES[0];
    return {
      title: rootPage.title,
      description: SITE_META.description,
      canonicalUrl: `${origin}/`,
      ogType: 'website',
    };
  }

  const pageMatch = STATIC_PUBLIC_PAGES.find((p) => p.path === cleanPath);
  if (pageMatch) {
    return {
      title: pageMatch.title,
      description: pageMatch.description,
      canonicalUrl: `${origin}${pageMatch.path}`,
      ogType: 'website',
    };
  }

  return {
    title: STATIC_PUBLIC_PAGES[0].title,
    description: SITE_META.description,
    canonicalUrl: `${origin}/`,
    ogType: 'website',
  };
}

export const CORE_BLOG_ENTRIES: SitemapBlogEntry[] = [
  {
    slug: 'how-first-time-founders-close-seed-rounds-without-warm-intros',
    title: 'How First-Time Founders Close Seed Rounds Without Warm Intros',
    excerpt:
      'Why verified traction profiles and thesis-based matching are replacing months of cold emails for early-stage teams.',
    category: 'Fundraising',
    author: 'Sarah Chen',
    authorRole: 'Head of Founder Community',
    datePublished: '2026-10-22',
    dateLabel: 'Oct 22, 2026',
    readTime: '4 min read',
    takeaways: [
      'Lead with real customer traction, retention cohorts, and clear unit economics from slide one.',
      'Target investors whose active stage, sector focus, and check size match your exact round.',
      'Replace scattered email attachments with a single structured pitch and diligence room.',
    ],
  },
  {
    slug: 'what-active-angel-investors-look-for-in-a-3-minute-product-pitch',
    title: 'What Active Angel Investors Look For in a 3-Minute Product Pitch',
    excerpt:
      'Experienced angels share the exact signals—problem urgency, founder speed, and customer love—that earn a second meeting.',
    category: 'Pitching',
    author: 'Marcus Vance',
    authorRole: 'Angel Investor & Advisor',
    datePublished: '2026-10-14',
    dateLabel: 'Oct 14, 2026',
    readTime: '6 min read',
    takeaways: [
      'Explain who experiences the pain daily and why existing workarounds fail within the first 45 seconds.',
      'Demonstrate live product velocity rather than static mockups whenever possible.',
      'Be candid about early bottlenecks and the specific milestones your next round unlocks.',
    ],
  },
  {
    slug: 'from-first-swipe-to-signed-term-sheet-building-trust-between-founders-and-backers',
    title: 'From First Swipe to Signed Term Sheet: Building Trust Between Founders and Backers',
    excerpt:
      'How structured discovery, transparent founder profiles, and aligned expectations accelerate early-stage partnerships.',
    category: 'Matching',
    author: 'Elena Rostova',
    authorRole: 'Product Lead, Founder Experience',
    datePublished: '2026-09-29',
    dateLabel: 'Sep 29, 2026',
    readTime: '5 min read',
    takeaways: [
      'Mutual opt-in matching ensures every conversation starts with genuine interest on both sides.',
      'Clear check-size and stage visibility eliminates mismatched meetings before they reach your calendar.',
      'Shared diligence workspaces keep founders and investors aligned from first chat to close.',
    ],
  },
  {
    slug: 'why-clarity-in-storytelling-beats-overstuffed-30-slide-pitch-decks',
    title: 'Why Clarity in Storytelling Beats Overstuffed 30-Slide Pitch Decks',
    excerpt:
      'Founders who raised oversubscribed pre-seed rounds explain how trimming their narrative doubled investor reply rates.',
    category: 'Founder Stories',
    author: 'Arthur Pendelton',
    authorRole: 'Founder & Two-Time Operator',
    datePublished: '2026-09-18',
    dateLabel: 'Sep 18, 2026',
    readTime: '7 min read',
    takeaways: [
      'Keep your core narrative to 10–12 sharp slides where every headline tells the story on its own.',
      'Put your strongest traction metric or customer quote in the opening third of the deck.',
      'Use an appendix for detailed financial projections and technical architecture.',
    ],
  },
  {
    slug: 'how-early-stage-investors-evaluate-startup-traction-before-series-a',
    title: 'How Early-Stage Investors Evaluate Startup Traction Before Series A',
    excerpt:
      'Beyond top-line revenue: the retention, payback, and customer engagement metrics investors examine in diligence.',
    category: 'Investor Insights',
    author: 'Claire Bennett',
    authorRole: 'Early-Stage Investor',
    datePublished: '2026-09-04',
    dateLabel: 'Sep 04, 2026',
    readTime: '8 min read',
    takeaways: [
      'Cohort retention and repeat usage matter more than one-time launch spikes.',
      'Investors test how efficiently customer acquisition translates into durable gross margin.',
      'Clean, organized financial notes signal operational maturity far beyond company age.',
    ],
  },
  {
    slug: 'connecting-local-founders-with-global-investors-beyond-traditional-tech-hubs',
    title: 'Connecting Local Founders With Global Investors Beyond Traditional Tech Hubs',
    excerpt:
      'How founders outside San Francisco and London are building international investor networks right from day one.',
    category: 'Fundraising',
    author: 'David Okafor',
    authorRole: 'Ecosystem Partnerships',
    datePublished: '2026-08-26',
    dateLabel: 'Aug 26, 2026',
    readTime: '5 min read',
    takeaways: [
      'Remote discovery tools let standout startups meet relevant angels regardless of time zone.',
      'Local market expertise paired with global investor backing creates resilient category leaders.',
      'Async video pitches help bridge geographic and scheduling gaps effortlessly.',
    ],
  },
];

export const AEO_FAQS: FaqEntry[] = [
  {
    question: 'What is Connect Up?',
    answer:
      'Connect Up (ConnectUp) is a startup fundraising and investor matching platform where early-stage founders showcase structured pitches and connect directly with aligned angel investors and funds without relying on warm introductions.',
  },
  {
    question: 'How does Connect Up work for founders?',
    answer:
      'Founders create a venture profile with a pitch video, target raise, valuation cap, traction milestones, and links. They can track pitch readiness, schedule investor calls, calculate dilution and runway, and chat directly with interested backers.',
  },
  {
    question: 'How does Connect Up work for investors?',
    answer:
      'Investors discover startups filtered by stage, sector, and round goals using mutual opt-in matching, review structured pitch summaries and video intros, bookmark promising ventures, and move directly into messaging and diligence calls.',
  },
  {
    question: 'How much does Connect Up cost?',
    answer:
      'Connect Up offers Free Access ($0/month) with 1 startup listing and standard matching, a 7-day free Pro Trial, and Pro Connect at $5/month or $29/year, which unlocks up to 2 startup listings, full community feed access, a verified Pro badge, and interactive strategy guides.',
  },
  {
    question: 'Do founders need warm introductions to raise on Connect Up?',
    answer:
      'No. Connect Up replaces warm-intro gatekeeping with transparent, thesis-based discovery so founders anywhere in the world can connect directly with active investors based on traction and round fit.',
  },
  {
    question: 'How can I contact Connect Up support?',
    answer:
      'You can reach the Connect Up team directly at support@connectupp.com or through the contact page at /contact for founder onboarding, investor inquiries, and partnerships.',
  },
];

interface NormalizedUrlItem {
  loc: string;
  lastmod: string;
  changefreq: SitemapPageEntry['changefreq'];
  priority: string;
  imageLocs?: string[];
}

function renderUrlsetXml(items: NormalizedUrlItem[]): string {
  const seen = new Set<string>();
  const uniqueItems: NormalizedUrlItem[] = [];
  for (const item of items) {
    if (!item.loc || seen.has(item.loc)) continue;
    seen.add(item.loc);
    uniqueItems.push(item);
  }
  const hasImages = uniqueItems.some((item) => Boolean(item.imageLocs && item.imageLocs.length > 0));
  const urlBlocks = uniqueItems.map((item) => {
    const imageBlock =
      item.imageLocs && item.imageLocs.length > 0
        ? item.imageLocs
            .map((loc) => `\n    <image:image>\n      <image:loc>${escapeXml(loc)}</image:loc>\n    </image:image>`)
            .join('')
        : '';
    return `  <url>\n    <loc>${escapeXml(item.loc)}</loc>\n    <lastmod>${escapeXml(item.lastmod)}</lastmod>\n    <changefreq>${item.changefreq}</changefreq>\n    <priority>${item.priority}</priority>${imageBlock}\n  </url>`;
  });

  const nsAttrs = hasImages
    ? `xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"`
    : `xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
<urlset ${nsAttrs}>
${urlBlocks.join('\n')}
</urlset>
`;
}

function mapStaticPagesToItems(origin: string): NormalizedUrlItem[] {
  return STATIC_PUBLIC_PAGES.filter((page) => page.path !== '/auth').map((page) => {
    const rawImageLocs =
      page.images && page.images.length > 0
        ? page.images.map((img) => img.loc)
        : page.image?.loc
          ? [page.image.loc]
          : [];
    const imageLocs = rawImageLocs
      .map((raw) => sanitizeSitemapHttpUrl(raw.startsWith('/') ? `${origin}${raw}` : raw))
      .filter((u): u is string => Boolean(u));
    return {
      loc: `${origin}${page.path === '/' ? '/' : page.path}`,
      lastmod: normalizeIsoDate(page.lastmod, '2026-12-24'),
      changefreq: page.changefreq,
      priority: page.priority,
      imageLocs: imageLocs.length > 0 ? imageLocs : undefined,
    };
  });
}

function mapBlogPostsToItems(origin: string, posts: SitemapBlogEntry[]): NormalizedUrlItem[] {
  const effectivePosts = posts.length > 0 ? posts : CORE_BLOG_ENTRIES;
  return effectivePosts
    .map((post): NormalizedUrlItem | null => {
      const cleanSlug = slugifyBlogTitle(post.slug || post.title);
      if (!cleanSlug) return null;
      const cleanImg = sanitizeSitemapHttpUrl(post.imageUrl);
      return {
        loc: `${origin}/blog/${encodeURIComponent(cleanSlug)}`,
        lastmod: normalizeIsoDate(post.datePublished, '2026-10-22'),
        changefreq: 'monthly',
        priority: '0.8',
        imageLocs: cleanImg ? [cleanImg] : undefined,
      };
    })
    .filter((entry): entry is NormalizedUrlItem => Boolean(entry));
}

export function getLatestPageLastmod(): string {
  return STATIC_PUBLIC_PAGES.filter((page) => page.path !== '/auth').reduce(
    (max, page) => {
      const d = normalizeIsoDate(page.lastmod, '2026-12-24');
      return d > max ? d : max;
    },
    '2026-10-22'
  );
}

export function buildPagesSitemapXml(baseUrl: string): string {
  const origin = normalizeBaseUrl(baseUrl);
  return renderUrlsetXml(mapStaticPagesToItems(origin));
}

export function buildPrimarySitemapXml(baseUrl: string, posts: SitemapBlogEntry[] = CORE_BLOG_ENTRIES): string {
  const origin = normalizeBaseUrl(baseUrl);
  return renderUrlsetXml([
    ...mapStaticPagesToItems(origin),
    ...mapBlogPostsToItems(origin, posts),
  ]);
}

export function buildBlogSitemapXml(baseUrl: string, posts: SitemapBlogEntry[] = CORE_BLOG_ENTRIES): string {
  const origin = normalizeBaseUrl(baseUrl);
  return renderUrlsetXml(mapBlogPostsToItems(origin, posts));
}

export function buildSitemapIndexXml(baseUrl: string, latestBlogDate = '2026-10-22'): string {
  const origin = normalizeBaseUrl(baseUrl);
  const pagesLastmod = getLatestPageLastmod();
  const blogLastmod = normalizeIsoDate(latestBlogDate, '2026-10-22');
  return `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${escapeXml(`${origin}/sitemap-pages.xml`)}</loc>
    <lastmod>${escapeXml(pagesLastmod)}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${escapeXml(`${origin}/sitemap-blog.xml`)}</loc>
    <lastmod>${escapeXml(blogLastmod)}</lastmod>
  </sitemap>
</sitemapindex>
`;
}

export function buildRobotsTxt(baseUrl: string): string {
  const origin = normalizeBaseUrl(baseUrl);
  const privatePaths = [
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /chat',
    'Disallow: /messages',
    'Disallow: /settings',
    'Disallow: /bookmarks',
    'Disallow: /profile',
    'Disallow: /community',
  ].join('\n');

  const publicAllows = [
    'Allow: /',
    'Allow: /home',
    'Allow: /about',
    'Allow: /blog',
    'Allow: /blog/',
    'Allow: /founders',
    'Allow: /investor',
    'Allow: /contact',
    'Allow: /privacy',
    'Allow: /terms',
    'Allow: /auth',
    'Allow: /favicon.ico',
    'Allow: /favicon.svg',
    'Allow: /favicon-48x48.png',
    'Allow: /favicon-96x96.png',
    'Allow: /icon-192.png',
    'Allow: /icon-512.png',
    'Allow: /apple-touch-icon.png',
    'Allow: /site.webmanifest',
    'Allow: /sitemap.xsl',
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
  ].join('\n');

  const aiCrawlers = [
    'OAI-SearchBot',
    'GPTBot',
    'ChatGPT-User',
    'ClaudeBot',
    'Claude-Web',
    'PerplexityBot',
    'Google-Extended',
    'Applebot-Extended',
  ]
    .map((bot) => `User-agent: ${bot}\n${publicAllows}\n${privatePaths}`)
    .join('\n\n');

  return `# Connect Up — Robots & AI Answer Engine Indexing Policy
User-agent: *
${publicAllows}
${privatePaths}

# Explicitly welcome Answer Engine & AI search crawlers on public content
${aiCrawlers}

# Sitemaps
Sitemap: ${origin}/sitemap_index.xml
Sitemap: ${origin}/sitemap.xml
`;
}

export function buildLlmsTxt(baseUrl: string, posts: SitemapBlogEntry[] = CORE_BLOG_ENTRIES): string {
  const origin = normalizeBaseUrl(baseUrl);
  const pageLines = STATIC_PUBLIC_PAGES.filter((p) => p.path !== '/auth').map(
    (p) => `- [${p.title.split(' | ')[0]}](${origin}${p.path === '/' ? '/' : p.path}): ${p.description}`
  );
  const postLines = posts.map(
    (post) =>
      `- [${post.title}](${origin}/blog/${encodeURIComponent(post.slug)}): ${post.excerpt} (${post.category} · ${post.readTime})`
  );

  return `# Connect Up

> ${SITE_META.tagline} Connect Up is a founder and early-stage investor matching platform that replaces warm-intro bottlenecks with structured pitches, thesis-aligned discovery, direct messaging, and fundraising tools.

## Core Pages
${pageLines.join('\n')}

## Pricing Overview
- **Free Access ($0/month)**: 1 startup/pitch listing, standard profile listing, basic matching & swipe deck, limited direct messaging.
- **Pro Trial ($0 for 7 days)**: Full Pro access for one week for founders or investors.
- **Pro Connect ($5/month or $29/year)**: Up to 2 startup/pitch listings, full community feed access, verified Pro badge, interactive strategy & pitch guides.

## Founder & Investor Guides
${postLines.join('\n')}

## Extended Reference
- [Full AEO Knowledge Base & FAQs](${origin}/llms-full.txt)
- [Primary XML Sitemap](${origin}/sitemap.xml)
- [Sitemap Index](${origin}/sitemap_index.xml)
- [Blog XML Sitemap](${origin}/sitemap-blog.xml)

## Contact
- Support & Partnerships: ${SITE_META.contactEmail}
`;
}

export function buildLlmsFullTxt(baseUrl: string, posts: SitemapBlogEntry[] = CORE_BLOG_ENTRIES): string {
  const origin = normalizeBaseUrl(baseUrl);
  const faqBlock = AEO_FAQS.map((f) => `### ${f.question}\n${f.answer}`).join('\n\n');
  const postDetails = posts
    .map(
      (post) =>
        `### ${post.title}\n- URL: ${origin}/blog/${encodeURIComponent(post.slug)}\n- Category: ${post.category}\n- Author: ${post.author} (${post.authorRole})\n- Published: ${post.datePublished} · ${post.readTime}\n- Summary: ${post.excerpt}\n- Key Takeaways:\n${post.takeaways.map((t) => `  - ${t}`).join('\n')}`
    )
    .join('\n\n');

  return `# Connect Up — Full Knowledge & Answer Engine Reference

> ${SITE_META.description}

Canonical URL: ${origin}/
Contact Email: ${SITE_META.contactEmail}
Primary Audience: Pre-seed & seed startup founders, angel investors, micro-VCs, and early-stage advisors.

## Frequently Asked Questions

${faqBlock}

## Platform Capabilities
- **For Founders**: Create up to 2 structured venture pitches (Pro), attach a 60-second pitch video, track pitch readiness across 6 essentials, model dilution/post-money/runway, rehearse with an interactive pitch studio, manage follow-ups, and schedule investor calls.
- **For Investors**: Browse startups aligned by stage, sector, and round terms using mutual opt-in matching, bookmark startups, review executive summaries and traction milestones, and jump directly into real-time messaging and Google Meet calls.
- **Messaging & Calls**: Real-time encrypted chat with read receipts, typing indicators, document attachments, and one-click Google Meet launch.

## Published Editorial Guides

${postDetails}

## Sitemaps & Crawling
- Sitemap Index: ${origin}/sitemap_index.xml
- Primary Sitemap: ${origin}/sitemap.xml
- Blog Sitemap: ${origin}/sitemap-blog.xml
- Robots Policy: ${origin}/robots.txt
`;
}
