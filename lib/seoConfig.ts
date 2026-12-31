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
  ogImage: 'https://connectupp.com/og-image.png',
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
    name: 'About',
    path: '/about',
    description: 'Our mission to remove warm-intro bottlenecks in startup fundraising.',
  },
  {
    name: 'FAQ',
    path: '/faq',
    description: 'Answers about startup onboarding, investor matching, and pricing.',
  },
  {
    name: 'Blog',
    path: '/blog',
    description: 'Founder playbooks, investor insights, and seed fundraising guides.',
  },
  {
    name: 'Contact',
    path: '/contact',
    description: 'Support, founder onboarding, and ecosystem partnerships.',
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
    path: '/founders',
    changefreq: 'weekly',
    priority: '0.9',
    lastmod: '2026-12-30',
    title: 'For Founders | Connect Up',
    description:
      'Showcase your startup pitch, track investor readiness, model runway, and connect directly with angel investors on Connect Up.',
  },
  {
    path: '/investor',
    changefreq: 'weekly',
    priority: '0.9',
    lastmod: '2026-12-30',
    title: 'For Investors | Connect Up',
    description:
      'Discover early-stage startups filtered by stage, sector, and traction through mutual opt-in matching on Connect Up.',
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
    path: '/faq',
    changefreq: 'weekly',
    priority: '0.8',
    lastmod: '2026-12-31',
    title: 'Frequently Asked Questions | Connect Up',
    description:
      'Find answers on startup onboarding, investor matching, fundraising stages, pricing, and diligence on Connect Up.',
  },
  {
    path: '/blog',
    changefreq: 'weekly',
    priority: '0.8',
    lastmod: '2026-10-22',
    title: 'Founder & Investor Playbooks | Connect Up Blog',
    description:
      'Practical guides on seed fundraising, pitching angels, investor diligence, traction metrics, and cross-border startup networking.',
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
  robots: string;
  imageUrl: string;
  matchedPost?: SitemapBlogEntry;
  cleanPath: string;
}

const DEFAULT_INDEX_ROBOTS =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

export function getRouteSeoMeta(
  pathname: string,
  baseUrl: string = DEFAULT_SITE_URL,
  posts: SitemapBlogEntry[] = CORE_BLOG_ENTRIES
): RouteSeoMeta {
  const origin = normalizeBaseUrl(baseUrl);
  const cleanPath = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  const defaultImage = `${origin}/og-image.png`;

  if (cleanPath.startsWith('/blog/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/'.length));
    const matched = posts.find((p) => slugifyBlogTitle(p.slug || p.title) === slugifyBlogTitle(slug));
    if (matched) {
      return {
        title: `${matched.title} | ${SITE_META.name}`,
        description: matched.excerpt,
        canonicalUrl: `${origin}/blog/${encodeURIComponent(matched.slug)}`,
        ogType: 'article',
        robots: DEFAULT_INDEX_ROBOTS,
        imageUrl: sanitizeSitemapHttpUrl(matched.imageUrl) || defaultImage,
        matchedPost: matched,
        cleanPath: `/blog/${encodeURIComponent(matched.slug)}`,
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
      robots: DEFAULT_INDEX_ROBOTS,
      imageUrl: defaultImage,
      cleanPath: '/',
    };
  }

  if (
    cleanPath === '/auth' ||
    cleanPath.startsWith('/admin') ||
    cleanPath === '/chat' ||
    cleanPath === '/messages' ||
    cleanPath === '/settings' ||
    cleanPath === '/bookmarks' ||
    cleanPath === '/profile' ||
    cleanPath === '/community'
  ) {
    const authMatch = STATIC_PUBLIC_PAGES.find((p) => p.path === cleanPath);
    return {
      title: authMatch ? authMatch.title : 'Sign In | Connect Up',
      description: authMatch
        ? authMatch.description
        : 'Sign in to access your Connect Up founder or investor workspace.',
      canonicalUrl: `${origin}${cleanPath === '/auth' ? '/auth' : '/'}`,
      ogType: 'website',
      robots: 'noindex, follow',
      imageUrl: defaultImage,
      cleanPath,
    };
  }

  const pageMatch = STATIC_PUBLIC_PAGES.find((p) => p.path === cleanPath);
  if (pageMatch) {
    return {
      title: pageMatch.title,
      description: pageMatch.description,
      canonicalUrl: `${origin}${pageMatch.path}`,
      ogType: 'website',
      robots: DEFAULT_INDEX_ROBOTS,
      imageUrl: defaultImage,
      cleanPath: pageMatch.path,
    };
  }

  return {
    title: STATIC_PUBLIC_PAGES[0].title,
    description: SITE_META.description,
    canonicalUrl: `${origin}/`,
    ogType: 'website',
    robots: DEFAULT_INDEX_ROBOTS,
    imageUrl: defaultImage,
    cleanPath: '/',
  };
}

function escapeHtmlAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildRouteJsonLd(meta: RouteSeoMeta, origin: string): string | null {
  if (meta.cleanPath === '/') return null;

  const breadcrumbs: Array<{ name: string; item: string }> = [
    { name: 'Connect Up', item: `${origin}/` },
  ];

  if (meta.matchedPost) {
    breadcrumbs.push({ name: 'Blog', item: `${origin}/blog` });
    breadcrumbs.push({ name: meta.matchedPost.title, item: meta.canonicalUrl });
  } else {
    const label = meta.title.split(' | ')[0] || meta.cleanPath;
    breadcrumbs.push({ name: label, item: meta.canonicalUrl });
  }

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map((crumb, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: crumb.name,
        item: crumb.item,
      })),
    },
  ];

  if (meta.matchedPost) {
    graph.push({
      '@type': 'Article',
      headline: meta.matchedPost.title,
      description: meta.matchedPost.excerpt,
      articleSection: meta.matchedPost.category,
      datePublished: meta.matchedPost.datePublished,
      dateModified: meta.matchedPost.datePublished,
      image: meta.imageUrl,
      author: {
        '@type': 'Person',
        name: meta.matchedPost.author,
        jobTitle: meta.matchedPost.authorRole,
      },
      publisher: {
        '@type': 'Organization',
        name: SITE_META.name,
        url: `${origin}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${origin}/icon-512.png`,
        },
      },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': meta.canonicalUrl,
      },
    });
  }

  if (meta.cleanPath === '/faq') {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: AEO_FAQS.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });
  }

  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replace(/</g, '\\u003c');
}

function buildPreRenderedFallbackHtml(
  meta: RouteSeoMeta,
  origin: string,
  posts: SitemapBlogEntry[]
): string {
  const safeH1 = escapeHtmlAttr(
    meta.matchedPost
      ? meta.matchedPost.title
      : meta.cleanPath === '/'
        ? 'Fundraise without the friction.'
        : meta.title.split(' | ')[0]
  );
  const safeDesc = escapeHtmlAttr(meta.description);
  const navHtml = SITE_NAV_LINKS.map(
    (link) =>
      `<a href="${escapeHtmlAttr(link.path)}" style="color:#e4e4e7;text-decoration:none;font-size:14px;font-weight:500;">${escapeHtmlAttr(link.name)}</a>`
  ).join(' &middot; ');

  const extraSection = meta.matchedPost
    ? `<article style="margin-top:24px;color:#d4d4d8;line-height:1.7;">
        <p style="color:#facc15;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtmlAttr(meta.matchedPost.category)} &middot; ${escapeHtmlAttr(meta.matchedPost.readTime)}</p>
        <p>${escapeHtmlAttr(meta.matchedPost.excerpt)}</p>
        <p style="color:#a1a1aa;font-size:14px;">By ${escapeHtmlAttr(meta.matchedPost.author)} (${escapeHtmlAttr(meta.matchedPost.authorRole)})</p>
        ${
          meta.matchedPost.takeaways.length > 0
            ? `<ul style="margin-top:16px;padding-left:20px;">${meta.matchedPost.takeaways
                .map((t) => `<li style="margin-bottom:8px;">${escapeHtmlAttr(t)}</li>`)
                .join('')}</ul>`
            : ''
        }
      </article>`
    : meta.cleanPath === '/faq'
      ? `<section aria-label="Frequently Asked Questions" style="margin-top:28px;display:grid;gap:14px;">
          ${AEO_FAQS.map(
            (faq) =>
              `<div style="border:1px solid #27272a;border-radius:12px;padding:18px;background:#111114;"><h2 style="margin:0 0 8px;font-size:17px;color:#ffffff;">${escapeHtmlAttr(faq.question)}</h2><p style="margin:0;color:#a1a1aa;font-size:14px;line-height:1.6;">${escapeHtmlAttr(faq.answer)}</p></div>`
          ).join('')}
        </section>`
      : meta.cleanPath === '/blog'
      ? `<section aria-label="Featured Playbooks" style="margin-top:28px;">
          <h2 style="font-size:18px;color:#ffffff;margin-bottom:12px;">Latest Founder &amp; Investor Guides</h2>
          <ul style="list-style:none;padding:0;margin:0;display:grid;gap:14px;">
            ${posts
              .slice(0, 6)
              .map(
                (p) =>
                  `<li style="border:1px solid #27272a;border-radius:12px;padding:16px;background:#111114;"><a href="/blog/${encodeURIComponent(p.slug)}" style="color:#facc15;font-weight:600;text-decoration:none;">${escapeHtmlAttr(p.title)}</a><p style="margin:6px 0 0;color:#a1a1aa;font-size:14px;">${escapeHtmlAttr(p.excerpt)}</p></li>`
              )
              .join('')}
          </ul>
        </section>`
      : `<section aria-label="Platform Overview" style="margin-top:28px;display:grid;gap:14px;">
          <div style="border:1px solid #27272a;border-radius:12px;padding:18px;background:#111114;">
            <h2 style="margin:0 0 6px;font-size:17px;color:#ffffff;">For Early-Stage Founders</h2>
            <p style="margin:0;color:#a1a1aa;font-size:14px;">Showcase structured pitches with video intros, track readiness milestones, model runway and dilution, and connect directly with verified backers.</p>
          </div>
          <div style="border:1px solid #27272a;border-radius:12px;padding:18px;background:#111114;">
            <h2 style="margin:0 0 6px;font-size:17px;color:#ffffff;">For Angel Investors &amp; Funds</h2>
            <p style="margin:0;color:#a1a1aa;font-size:14px;">Discover vetted pre-seed and seed startups filtered by stage, sector, and check size through mutual opt-in matching.</p>
          </div>
        </section>`;

  return `<div style="min-height:100vh;background:#09090b;color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <header style="max-width:960px;margin:0 auto;padding:24px 20px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid #18181b;">
    <a href="/" style="display:inline-flex;align-items:center;gap:10px;color:#ffffff;font-weight:800;font-size:20px;text-decoration:none;">
      <img src="/favicon.svg" alt="Connect Up" width="28" height="28" style="border-radius:6px;" />
      <span>Connect Up</span>
    </a>
    <nav aria-label="Primary Navigation" style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;">${navHtml}</nav>
  </header>
  <main style="max-width:960px;margin:0 auto;padding:48px 20px;">
    <h1 style="font-size:36px;line-height:1.15;font-weight:800;margin:0 0 16px;color:#ffffff;">${safeH1}</h1>
    <p style="font-size:18px;line-height:1.6;color:#d4d4d8;margin:0 0 24px;">${safeDesc}</p>
    <div style="display:flex;flex-wrap:wrap;gap:12px;">
      <a href="/auth" style="display:inline-block;padding:12px 22px;background:#facc15;color:#09090b;font-weight:700;border-radius:9999px;text-decoration:none;">Get Started</a>
      <a href="/founders" style="display:inline-block;padding:12px 22px;border:1px solid #3f3f46;color:#ffffff;font-weight:600;border-radius:9999px;text-decoration:none;">For Founders</a>
      <a href="/investor" style="display:inline-block;padding:12px 22px;border:1px solid #3f3f46;color:#ffffff;font-weight:600;border-radius:9999px;text-decoration:none;">For Investors</a>
    </div>
    ${extraSection}
  </main>
  <footer style="max-width:960px;margin:0 auto;padding:24px 20px;border-top:1px solid #18181b;font-size:13px;color:#a1a1aa;display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;">
    <span>&copy; 2026 Connect Up &middot; <a href="${escapeHtmlAttr(`${origin}/`)}" style="color:#facc15;text-decoration:none;">connectupp.com</a></span>
    <span><a href="/about" style="color:#a1a1aa;text-decoration:none;">About</a> &middot; <a href="/blog" style="color:#a1a1aa;text-decoration:none;">Blog</a> &middot; <a href="/contact" style="color:#a1a1aa;text-decoration:none;">Contact</a> &middot; <a href="/privacy" style="color:#a1a1aa;text-decoration:none;">Privacy</a> &middot; <a href="/terms" style="color:#a1a1aa;text-decoration:none;">Terms</a></span>
  </footer>
</div>`;
}

export function injectSeoHtml(
  html: string,
  reqPath: string,
  baseUrl: string = DEFAULT_SITE_URL,
  posts: SitemapBlogEntry[] = CORE_BLOG_ENTRIES
): string {
  const origin = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(baseUrl)
    ? DEFAULT_SITE_URL
    : normalizeBaseUrl(baseUrl);
  const meta = getRouteSeoMeta(reqPath, origin, posts);
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeCanonical = escapeHtmlAttr(meta.canonicalUrl);
  const safeType = escapeHtmlAttr(meta.ogType);
  const safeRobots = escapeHtmlAttr(meta.robots);
  const safeImage = escapeHtmlAttr(meta.imageUrl);

  let updated = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="robots" content="${safeRobots}" />`
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${safeCanonical}" />`
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:type" content="${safeType}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${safeCanonical}" />`
    )
    .replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:image" content="${safeImage}" />`
    )
    .replace(
      /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:url" content="${safeCanonical}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:image" content="${safeImage}" />`
    );

  const routeJsonLd = buildRouteJsonLd(meta, origin);
  if (routeJsonLd) {
    const routeScript = `<script id="route-jsonld" type="application/ld+json">${routeJsonLd}</script>`;
    updated = updated.replace('</head>', `  ${routeScript}\n  </head>`);
  }

  const ssrHtml = buildPreRenderedFallbackHtml(meta, origin, posts);
  if (updated.includes('<!--ssr-root-start-->')) {
    updated = updated.replace(
      /<!--ssr-root-start-->[\s\S]*?<!--ssr-root-end-->/,
      `<!--ssr-root-start-->${ssrHtml}<!--ssr-root-end-->`
    );
  } else {
    updated = updated.replace(
      /<div id="root"><\/div>/i,
      `<div id="root"><!--ssr-root-start-->${ssrHtml}<!--ssr-root-end--></div>`
    );
  }

  return updated;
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
    'Allow: /founders',
    'Allow: /investor',
    'Allow: /about',
    'Allow: /faq',
    'Allow: /blog',
    'Allow: /blog/',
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
    'Allow: /og-image.png',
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
