import { getFeedPosts, getCategories } from '../services';

const SITE_URL = 'https://www.sebastian-gomez.com';
const CACHE_CONTROL_HEADER = 'public, s-maxage=86400, stale-while-revalidate=604800';

const FLAGSHIP_SERIES = [
  {
    name: 'Google ADK (Agentes de IA)',
    description: 'Step-by-step hands-on course on building production AI agents with Google Agent Developer Kit (ADK), tools, multi-agent orchestration, callbacks, and Gemini.',
    match: (slug) => /^adk-clase-/i.test(slug),
  },
  {
    name: 'Chrome Extensions (Manifest V3)',
    description: 'Comprehensive series covering Chrome Extension architecture with Manifest V3, service workers, content scripts, messaging, storage, debugging, and bundling.',
    match: (slug) => /^chrome-extensions-capitulo-/i.test(slug),
  },
  {
    name: 'Go (Golang) y Estructuras de Datos',
    description: 'Practical guides to Go fundamentals, structs, OOP composition, and classic data structures (stacks, queues, linked lists, trees) implemented in Go.',
    match: (slug) => /(^|-)(en-go|go-)/i.test(slug),
  },
  {
    name: 'Next.js desde Cero',
    description: 'End-to-end guide to building, routing, data fetching, rendering, and deploying web applications with Next.js.',
    match: (slug) => /nextjs/i.test(slug),
  },
];

function sanitizeInline(value = '') {
  return String(value).replace(/\s+/g, ' ').trim();
}

function escapeLinkLabel(value = '') {
  return sanitizeInline(value)
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]');
}

function deriveCategoriesFromPosts(posts) {
  const map = new Map();
  for (const post of posts) {
    for (const cat of post.categories || []) {
      if (!cat?.slug) continue;
      const existing = map.get(cat.slug);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(cat.slug, {
          slug: cat.slug,
          name: cat.name || cat.slug,
          count: 1,
        });
      }
    }
  }
  return Array.from(map.values());
}

export function buildLlmsTxt({ posts = [], categories = [] } = {}) {
  const uniquePosts = [];
  const seenSlugs = new Set();

  if (Array.isArray(posts)) {
    for (const post of posts) {
      if (!post?.slug || seenSlugs.has(post.slug)) {
        continue;
      }
      seenSlugs.add(post.slug);
      uniquePosts.push(post);
    }
  }

  const resolvedCategories = Array.isArray(categories) && categories.length > 0
    ? categories.filter((c) => c?.slug)
    : deriveCategoriesFromPosts(uniquePosts);

  const lines = [
    '# Sebastian Gomez',
    '',
    [
      '> Bilingual (Spanish & English) technical blog, engineering portfolio, and speaking hub by Sebastian Gomez:',
      'Google Developer Expert (GDE) in Web Technologies, Engineering Manager at Twilio, MSc in Systems Engineering,',
      'author, and conference speaker.',
    ].join(' '),
    '',
    [
      'This site publishes production-oriented tutorials, architectural deep dives, and hands-on courses covering',
      'Artificial Intelligence, Google ADK (Agent Development Kit), Gemini, Web Technologies, Next.js,',
      'JavaScript/TypeScript, Chrome Extensions (Manifest V3), and Go (Golang).',
    ].join(' '),
    '',
    '## Core Pages',
    `- [Home / Blog](${SITE_URL}/): Latest technical articles and tutorials.`,
    `- [About (Español)](${SITE_URL}/about): Author biography, credentials, and engineering background in Spanish.`,
    `- [About (English)](${SITE_URL}/en/about): Author biography, credentials, and engineering background in English.`,
    `- [Talks & Conferences](${SITE_URL}/talks): International conference talks, workshops, and speaking appearances.`,
    `- [Portfolio](${SITE_URL}/portafolio): Interactive showcase of AI, web, mobile, and open-source software projects.`,
    `- [RSS Feed](${SITE_URL}/rss.xml): Full RSS 2.0 feed of published articles.`,
    `- [XML Sitemap](${SITE_URL}/sitemap.xml): Complete canonical URL index including bilingual hreflang alternates.`,
    '',
    '## Author Profiles',
    '- [GitHub (@seagomezar)](https://github.com/seagomezar): Open-source repositories and demo code.',
    '- [LinkedIn](https://www.linkedin.com/in/sebastian-gomez-frontend/): Professional profile and speaking inquiries.',
    '- [X / Twitter (@sebasgojs)](https://twitter.com/sebasgojs): Web and AI engineering updates.',
    '',
    '## Flagship Technical Series',
  ];

  for (const series of FLAGSHIP_SERIES) {
    const matchedPosts = uniquePosts.filter((p) => series.match(p.slug));
    const entryPost = matchedPosts[matchedPosts.length - 1] || matchedPosts[0];
    const seriesLink = entryPost
      ? `${SITE_URL}/post/${entryPost.slug}`
      : `${SITE_URL}/`;
    const countSuffix = matchedPosts.length > 0 ? ` (${matchedPosts.length} articles)` : '';
    lines.push(`- [${escapeLinkLabel(series.name)}](${seriesLink}): ${series.description}${countSuffix}`);
  }

  if (resolvedCategories.length > 0) {
    lines.push('', '## Categories');
    const seenCatSlugs = new Set();
    for (const cat of resolvedCategories) {
      if (!cat?.slug || seenCatSlugs.has(cat.slug)) continue;
      seenCatSlugs.add(cat.slug);
      const countText = typeof cat.count === 'number' ? ` (${cat.count} articles)` : '';
      lines.push(
        `- [${escapeLinkLabel(cat.name || cat.slug)}](${SITE_URL}/category/${cat.slug}): Technical articles on ${sanitizeInline(cat.name || cat.slug)}${countText}.`,
      );
    }
  }

  lines.push('', '## Articles (Spanish / Español)');
  for (const post of uniquePosts) {
    const title = escapeLinkLabel(post.title || post.slug);
    const excerpt = sanitizeInline(post.excerpt || '');
    const url = `${SITE_URL}/post/${post.slug}`;
    lines.push(excerpt ? `- [${title}](${url}): ${excerpt}` : `- [${title}](${url})`);
  }

  const englishPosts = [];
  for (const post of uniquePosts) {
    const enLoc = Array.isArray(post.localizations)
      ? post.localizations.find((loc) => loc?.locale === 'en')
      : null;
    if (enLoc) {
      englishPosts.push({
        slug: post.slug,
        title: enLoc.title || post.title || post.slug,
        excerpt: enLoc.excerpt || post.excerpt || '',
      });
    }
  }

  if (englishPosts.length > 0) {
    lines.push('', '## Articles (English)');
    for (const post of englishPosts) {
      const title = escapeLinkLabel(post.title);
      const excerpt = sanitizeInline(post.excerpt);
      const url = `${SITE_URL}/en/post/${post.slug}`;
      lines.push(excerpt ? `- [${title}](${url}): ${excerpt}` : `- [${title}](${url})`);
    }
  }

  return `${lines.join('\n')}\n`;
}

export default function LlmsTxt() {
  return null;
}

export async function getServerSideProps({ res }) {
  const [posts, categories] = await Promise.all([
    getFeedPosts(),
    getCategories(),
  ]);

  const content = buildLlmsTxt({ posts, categories });

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', CACHE_CONTROL_HEADER);
  res.write(content);
  res.end();

  return { props: {} };
}
