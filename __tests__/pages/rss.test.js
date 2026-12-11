jest.mock('../../services', () => ({
  getFeedPosts: jest.fn(),
}));

import { getFeedPosts } from '../../services';
import RssFeed, {
  buildRssXml,
  escapeXml,
  toRfc2822,
  getServerSideProps,
} from '../../pages/rss.xml';

describe('pages/rss.xml', () => {
  beforeEach(() => {
    getFeedPosts.mockReset();
  });

  it('renders null as a Next.js page component', () => {
    expect(RssFeed()).toBeNull();
  });

  it('escapes XML special characters and strips invalid XML 1.0 control characters', () => {
    expect(escapeXml(`A & B <tag> "quoted" 'single'\u0000\u0007`)).toBe(
      'A &amp; B &lt;tag&gt; &quot;quoted&quot; &apos;single&apos;',
    );
  });

  it('formats valid dates as RFC 2822 UTC strings and rejects invalid dates', () => {
    expect(toRfc2822('2026-12-10T15:30:00Z')).toBe('Thu, 10 Dec 2026 15:30:00 GMT');
    expect(toRfc2822('invalid')).toBe('');
    expect(toRfc2822(null)).toBe('');
  });

  it('generates valid RSS 2.0 XML with atom self-link, sorted newest-first, deduplicated, and escaped', () => {
    const xml = buildRssXml([
      {
        slug: 'older-post',
        title: 'Older & Wiser <Go>',
        excerpt: 'Learn Go "generics" & slices.',
        createdAt: '2025-05-01T10:00:00Z',
        updatedAt: '2025-05-02T10:00:00Z',
        author: { name: 'Sebastian Gomez' },
        categories: [{ name: 'Go', slug: 'go' }],
      },
      {
        slug: 'newer-post',
        title: 'Google ADK Agents',
        excerpt: 'Build multi-agent pipelines with Gemini.',
        createdAt: '2026-12-08T12:00:00Z',
        updatedAt: '2026-12-09T12:00:00Z',
        author: { name: 'Sebastian Gomez' },
        categories: [
          { name: 'Inteligencia Artificial', slug: 'inteligencia-artificial' },
          { name: 'Desarrollo Web', slug: 'desarrollo-web' },
        ],
      },
      {
        slug: 'newer-post',
        title: 'Duplicate Should Be Skipped',
        excerpt: 'Dup',
        createdAt: '2026-12-08T12:00:00Z',
      },
      {
        slug: null,
        title: 'Invalid Post Without Slug',
      },
    ]);

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"');
    expect(xml).toContain(
      '<atom:link href="https://www.sebastian-gomez.com/rss.xml" rel="self" type="application/rss+xml" />',
    );
    expect(xml).toContain('<lastBuildDate>Wed, 09 Dec 2026 12:00:00 GMT</lastBuildDate>');

    // Escaping check
    expect(xml).toContain('<title>Older &amp; Wiser &lt;Go&gt;</title>');
    expect(xml).toContain('<description>Learn Go &quot;generics&quot; &amp; slices.</description>');
    expect(xml).toContain('<dc:creator>Sebastian Gomez</dc:creator>');
    expect(xml).toContain('<category>Inteligencia Artificial</category>');
    expect(xml).toContain('<guid isPermaLink="true">https://www.sebastian-gomez.com/post/newer-post</guid>');

    // Newer post must appear before older post
    expect(xml.indexOf('https://www.sebastian-gomez.com/post/newer-post')).toBeLessThan(
      xml.indexOf('https://www.sebastian-gomez.com/post/older-post'),
    );

    // Duplicate & invalid slugs excluded
    expect(xml).not.toContain('Duplicate Should Be Skipped');
    expect(xml).not.toContain('Invalid Post Without Slug');
  });

  it('sets RSS content-type and Vercel Hobby CDN Cache-Control headers in getServerSideProps', async () => {
    getFeedPosts.mockResolvedValue([
      {
        slug: 'hello-rss',
        title: 'Hello RSS',
        excerpt: 'Feed summary',
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        author: { name: 'Sebastian Gomez' },
        categories: [{ name: 'AI', slug: 'ai' }],
      },
    ]);

    const res = {
      setHeader: jest.fn(),
      write: jest.fn(),
      end: jest.fn(),
    };

    const result = await getServerSideProps({ res });

    expect(getFeedPosts).toHaveBeenCalledTimes(1);
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/rss+xml; charset=utf-8',
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'public, s-maxage=86400, stale-while-revalidate=604800',
    );
    expect(res.write).toHaveBeenCalledWith(
      expect.stringContaining('<link>https://www.sebastian-gomez.com/post/hello-rss</link>'),
    );
    expect(res.end).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ props: {} });
  });
});
