import { getSearchIndexData } from '../../services';

const MAX_EXCERPT_LENGTH = 160;
const CACHE_CONTROL_HEADER = 'public, s-maxage=86400, stale-while-revalidate=604800';

function truncateText(text, maxLength = MAX_EXCERPT_LENGTH) {
  if (typeof text !== 'string') {
    return '';
  }
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

function compactDate(dateString) {
  if (typeof dateString !== 'string') {
    return '';
  }
  const trimmed = dateString.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  return trimmed;
}

export function buildSearchIndex(posts = []) {
  if (!Array.isArray(posts)) {
    return [];
  }

  const seenSlugs = new Set();
  const indexed = [];

  for (const post of posts) {
    if (!post?.slug || seenSlugs.has(post.slug)) {
      continue;
    }
    seenSlugs.add(post.slug);

    const categories = Array.isArray(post.categories)
      ? post.categories
        .filter((cat) => cat && (cat.name || cat.slug))
        .map((cat) => ({
          name: cat.name || cat.slug,
          slug: cat.slug || '',
        }))
      : [];

    const enLoc = Array.isArray(post.localizations)
      ? post.localizations.find((loc) => loc?.locale === 'en' && (loc.title || loc.excerpt))
      : null;

    const entry = {
      slug: post.slug,
      title: typeof post.title === 'string' ? post.title.trim() : '',
      excerpt: truncateText(post.excerpt),
      createdAt: compactDate(post.createdAt),
      categories,
    };

    if (enLoc) {
      entry.en = {
        title: typeof enLoc.title === 'string' && enLoc.title.trim()
          ? enLoc.title.trim()
          : entry.title,
        excerpt: truncateText(enLoc.excerpt || ''),
      };
    }

    indexed.push(entry);
  }

  return indexed;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const rawPosts = await getSearchIndexData();
    const posts = buildSearchIndex(rawPosts);

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', CACHE_CONTROL_HEADER);
    return res.status(200).json({ posts });
  } catch (error) {
    console.error('[Search Index API] Failed to build search index:', error);
    return res.status(500).json({ error: 'Failed to load search index' });
  }
}
