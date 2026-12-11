import { getSitemapData } from '../services';

const SITE_URL = 'https://www.sebastian-gomez.com';

export function escapeXml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function renderUrlEntry({ loc, lastmod, changefreq, priority, alternates }) {
  const lines = ['  <url>', `    <loc>${escapeXml(loc)}</loc>`];

  if (lastmod) {
    lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
  }
  if (changefreq) {
    lines.push(`    <changefreq>${escapeXml(changefreq)}</changefreq>`);
  }
  if (priority) {
    lines.push(`    <priority>${escapeXml(priority)}</priority>`);
  }
  if (Array.isArray(alternates)) {
    for (const alt of alternates) {
      lines.push(
        `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}" />`
      );
    }
  }

  lines.push('  </url>');
  return lines.join('\n');
}

export function buildSitemapXml({ posts = [], categories = [], conferences = [] } = {}) {
  const urls = [];

  const aboutAlternates = [
    { hreflang: 'es', href: `${SITE_URL}/about` },
    { hreflang: 'en', href: `${SITE_URL}/en/about` },
    { hreflang: 'x-default', href: `${SITE_URL}/about` },
  ];

  // Core static pages
  urls.push(
    renderUrlEntry({
      loc: `${SITE_URL}/`,
      changefreq: 'weekly',
      priority: '1.0',
    })
  );
  urls.push(
    renderUrlEntry({
      loc: `${SITE_URL}/about`,
      changefreq: 'monthly',
      priority: '0.8',
      alternates: aboutAlternates,
    })
  );
  urls.push(
    renderUrlEntry({
      loc: `${SITE_URL}/en/about`,
      changefreq: 'monthly',
      priority: '0.8',
      alternates: aboutAlternates,
    })
  );
  urls.push(
    renderUrlEntry({
      loc: `${SITE_URL}/talks`,
      changefreq: 'monthly',
      priority: '0.7',
    })
  );
  urls.push(
    renderUrlEntry({
      loc: `${SITE_URL}/portafolio`,
      changefreq: 'monthly',
      priority: '0.8',
    })
  );

  // Blog posts (ES + reciprocal EN alternates when English localization exists)
  const seenPostSlugs = new Set();
  for (const post of posts) {
    if (!post?.slug || seenPostSlugs.has(post.slug)) continue;
    seenPostSlugs.add(post.slug);

    const esUrl = `${SITE_URL}/post/${post.slug}`;
    const enUrl = `${SITE_URL}/en/post/${post.slug}`;
    const lastmod = post.updatedAt || post.createdAt || undefined;
    const hasEnglish = Array.isArray(post.localizations)
      ? post.localizations.some((l) => l?.locale === 'en')
      : false;

    const alternates = hasEnglish
      ? [
          { hreflang: 'es', href: esUrl },
          { hreflang: 'en', href: enUrl },
          { hreflang: 'x-default', href: esUrl },
        ]
      : undefined;

    urls.push(
      renderUrlEntry({
        loc: esUrl,
        lastmod,
        changefreq: 'monthly',
        priority: '0.9',
        alternates,
      })
    );

    if (hasEnglish) {
      urls.push(
        renderUrlEntry({
          loc: enUrl,
          lastmod,
          changefreq: 'monthly',
          priority: '0.9',
          alternates,
        })
      );
    }
  }

  // Categories
  const seenCategorySlugs = new Set();
  for (const category of categories) {
    if (!category?.slug || seenCategorySlugs.has(category.slug)) continue;
    seenCategorySlugs.add(category.slug);

    urls.push(
      renderUrlEntry({
        loc: `${SITE_URL}/category/${category.slug}`,
        changefreq: 'weekly',
        priority: '0.7',
      })
    );
  }

  // Conferences
  const seenConferenceSlugs = new Set();
  for (const conference of conferences) {
    if (!conference?.slug || seenConferenceSlugs.has(conference.slug)) continue;
    seenConferenceSlugs.add(conference.slug);

    urls.push(
      renderUrlEntry({
        loc: `${SITE_URL}/conferences/${conference.slug}`,
        lastmod: conference.updatedAt || undefined,
        changefreq: 'monthly',
        priority: '0.6',
      })
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
  ].join('\n');
}

export default function SiteMap() {
  return null;
}

export async function getServerSideProps({ res }) {
  const data = await getSitemapData();
  const xml = buildSitemapXml(data);

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    'public, s-maxage=86400, stale-while-revalidate=604800'
  );
  res.write(xml);
  res.end();

  return { props: {} };
}
