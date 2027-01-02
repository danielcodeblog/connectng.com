import { createClient } from '@supabase/supabase-js';
import {
  buildBlogSitemapXml,
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildPagesSitemapXml,
  buildPrimarySitemapXml,
  buildRobotsTxt,
  buildSitemapIndexXml,
  CORE_BLOG_ENTRIES,
  injectSeoHtml,
  normalizeBaseUrl,
  normalizeIsoDate,
  sanitizeSitemapHttpUrl,
  slugifyBlogTitle,
  type SitemapBlogEntry,
} from '../../lib/seoConfig.js';

function resolveOrigin(req: any): string {
  const protoHeader = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim().toLowerCase();
  const proto = protoHeader === 'http' ? 'http' : 'https';
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const hostnameOnly = hostHeader.split(':')[0].toLowerCase();
  const isLocalHost =
    !hostnameOnly ||
    hostnameOnly === 'localhost' ||
    hostnameOnly === '127.0.0.1' ||
    hostnameOnly === '0.0.0.0' ||
    hostnameOnly === '[::1]';
  if (!isLocalHost && /^[a-z0-9.-]+(:\d+)?$/i.test(hostHeader)) {
    return normalizeBaseUrl(`${proto}://${hostHeader}`);
  }
  if (process.env.APP_URL) return normalizeBaseUrl(process.env.APP_URL);
  if (process.env.VITE_APP_URL) return normalizeBaseUrl(process.env.VITE_APP_URL);
  if (process.env.VERCEL_URL) return normalizeBaseUrl(`https://${process.env.VERCEL_URL}`);
  return normalizeBaseUrl();
}

async function getBlogPosts(): Promise<SitemapBlogEntry[]> {
  const merged = new Map<string, SitemapBlogEntry>();
  for (const entry of CORE_BLOG_ENTRIES) {
    merged.set(entry.slug, entry);
  }
  try {
    const sbUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const sbKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
    if (sbUrl && sbKey) {
      const client = createClient(sbUrl, sbKey, { auth: { persistSession: false } });
      const { data, error } = await client
        .from('blogs')
        .select('slug, title, excerpt, category, author, author_role, date, read_time, image_url, takeaways, updated_at, created_at')
        .limit(200);
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          const title = String(row?.title || '').trim();
          const slug = slugifyBlogTitle(row?.slug || title);
          if (!slug || !title) continue;
          const rawDate = row?.updated_at || row?.created_at || row?.date;
          const datePublished = normalizeIsoDate(
            typeof rawDate === 'string' ? rawDate : rawDate ? String(rawDate) : null,
            '2026-10-22'
          );
          const img = sanitizeSitemapHttpUrl(row?.image_url) || undefined;
          merged.set(slug, {
            slug,
            title,
            excerpt: String(row?.excerpt || title).trim().slice(0, 260),
            category: String(row?.category || 'Fundraising').trim(),
            author: String(row?.author || 'Connect Up Editorial').trim(),
            authorRole: String(row?.author_role || 'Editorial Team').trim(),
            datePublished,
            dateLabel: String(row?.date || datePublished),
            readTime: String(row?.read_time || '5 min read'),
            takeaways: Array.isArray(row?.takeaways)
              ? row.takeaways.map((t: unknown) => String(t)).filter(Boolean).slice(0, 5)
              : [],
            imageUrl: img,
          });
        }
      }
    }
  } catch {
    // Safe fallback to built-in editorial entries
  }
  return Array.from(merged.values());
}

let cachedBaseHtml: string | null = null;

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const origin = resolveOrigin(req);
  const rawRoute = Array.isArray(req.query?.route) ? req.query.route[0] : req.query?.route;
  if (typeof rawRoute === 'string' && rawRoute.trim()) {
    const cleanRoute = rawRoute.startsWith('/') ? rawRoute : `/${rawRoute}`;
    try {
      if (!cachedBaseHtml) {
        const htmlResp = await fetch(`${origin}/index.html`, {
          headers: { 'User-Agent': 'ConnectUp-SEO-Renderer' },
        });
        if (htmlResp.ok) {
          cachedBaseHtml = await htmlResp.text();
        }
      }
      if (cachedBaseHtml) {
        const lowerRoute = cleanRoute.toLowerCase();
        const posts =
          lowerRoute === '/blog' || lowerRoute.startsWith('/blog/')
            ? await getBlogPosts()
            : CORE_BLOG_ENTRIES;
        const rendered = injectSeoHtml(cachedBaseHtml, cleanRoute, origin, posts);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
        res.setHeader('Vary', 'Host, X-Forwarded-Host');
        return res.status(200).send(rendered);
      }
    } catch {
      // Fall through cleanly if base HTML fetch fails
    }
  }

  const rawFile = Array.isArray(req.query?.file) ? req.query.file[0] : req.query?.file;
  const file = String(rawFile || 'sitemap.xml').toLowerCase();

  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('Vary', 'Host, X-Forwarded-Host');

  if (file === 'robots.txt') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(200).send(buildRobotsTxt(origin));
  }

  if (file === 'sitemap-pages.xml') {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    return res.status(200).send(buildPagesSitemapXml(origin));
  }

  const posts = await getBlogPosts();

  if (file === 'sitemap-blog.xml') {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    return res.status(200).send(buildBlogSitemapXml(origin, posts));
  }

  if (file === 'sitemap_index.xml') {
    const latest = posts.reduce(
      (max, p) => (p.datePublished > max ? p.datePublished : max),
      '2026-10-22'
    );
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    return res.status(200).send(buildSitemapIndexXml(origin, latest));
  }

  if (file === 'llms.txt') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(200).send(buildLlmsTxt(origin, posts));
  }

  if (file === 'llms-full.txt') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(200).send(buildLlmsFullTxt(origin, posts));
  }

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  return res.status(200).send(buildPrimarySitemapXml(origin, posts));
}
