import { getFeedPosts } from '../services';

const SITE_URL = 'https://www.sebastian-gomez.com';
const FEED_URL = `${SITE_URL}/rss.xml`;
const CACHE_CONTROL_HEADER = 'public, s-maxage=86400, stale-while-revalidate=604800';

export function escapeXml(value = '') {
  return String(value)
    // Strip characters disallowed in XML 1.0
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function toRfc2822(dateInput) {
  if (!dateInput) {
    return '';
  }
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toUTCString();
}

export function buildRssXml(posts = []) {
  const validPosts = [];
  const seenSlugs = new Set();

  if (Array.isArray(posts)) {
    for (const post of posts) {
      if (!post?.slug || seenSlugs.has(post.slug)) {
        continue;
      }
      seenSlugs.add(post.slug);
      validPosts.push(post);
    }
  }

  // Ensure newest posts appear first (createdAt_DESC)
  validPosts.sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
  });

  const latestTimestamp = validPosts.reduce((latest, post) => {
    const candidate = post.updatedAt || post.createdAt;
    if (!candidate) {
      return latest;
    }
    const time = new Date(candidate).getTime();
    if (!Number.isNaN(time) && time > latest) {
      return time;
    }
    return latest;
  }, 0);

  const lastBuildDate = latestTimestamp > 0
    ? new Date(latestTimestamp).toUTCString()
    : new Date().toUTCString();

  const itemsXml = validPosts.map((post) => {
    const postUrl = `${SITE_URL}/post/${post.slug}`;
    const pubDate = toRfc2822(post.createdAt);
    const authorName = post.author?.name || 'Sebastian Gomez';
    const categories = Array.isArray(post.categories) ? post.categories : [];

    const lines = [
      '    <item>',
      `      <title>${escapeXml(post.title || post.slug)}</title>`,
      `      <link>${escapeXml(postUrl)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(postUrl)}</guid>`,
      `      <description>${escapeXml(post.excerpt || '')}</description>`,
    ];

    if (pubDate) {
      lines.push(`      <pubDate>${escapeXml(pubDate)}</pubDate>`);
    }

    if (authorName) {
      lines.push(`      <dc:creator>${escapeXml(authorName)}</dc:creator>`);
    }

    for (const category of categories) {
      if (category?.name) {
        lines.push(`      <category>${escapeXml(category.name)}</category>`);
      }
    }

    lines.push('    </item>');
    return lines.join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '  <channel>',
    '    <title>Sebastian Gomez — Tech Blog</title>',
    `    <link>${SITE_URL}</link>`,
    '    <description>Artículos técnicos sobre Inteligencia Artificial, Google ADK, Desarrollo Web, Next.js, Chrome Extensions y Go por Sebastián Gómez (Google Developer Expert en Web Technologies).</description>',
    '    <language>es</language>',
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    `    <atom:link href="${FEED_URL}" rel="self" type="application/rss+xml" />`,
    ...itemsXml,
    '  </channel>',
    '</rss>',
  ].join('\n');
}

export default function RssFeed() {
  return null;
}

export async function getServerSideProps({ res }) {
  const posts = await getFeedPosts();
  const xml = buildRssXml(posts);

  res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
  res.setHeader('Cache-Control', CACHE_CONTROL_HEADER);
  res.write(xml);
  res.end();

  return { props: {} };
}
