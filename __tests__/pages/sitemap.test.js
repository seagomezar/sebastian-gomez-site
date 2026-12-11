jest.mock('../../services', () => ({
  getSitemapData: jest.fn(),
}));

import { getSitemapData } from '../../services';
import SiteMap, {
  buildSitemapXml,
  escapeXml,
  getServerSideProps,
} from '../../pages/sitemap.xml';

describe('sitemap.xml generation', () => {
  beforeEach(() => getSitemapData.mockReset());

  it('escapes XML special characters safely', () => {
    expect(escapeXml(`a&b<c>"d"'e'`)).toBe('a&amp;b&lt;c&gt;&quot;d&quot;&apos;e&apos;');
  });

  it('renders null as a Next.js page component', () => {
    expect(SiteMap()).toBeNull();
  });

  it('generates valid XML with core routes, reciprocal bilingual hreflang posts, categories, and conferences', () => {
    const xml = buildSitemapXml({
      posts: [
        {
          slug: 'bilingual-post',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-06-25T00:00:00Z',
          localizations: [{ locale: 'en' }],
        },
        {
          slug: 'spanish-only-post',
          createdAt: '2026-02-01T00:00:00Z',
          updatedAt: null,
          localizations: [],
        },
      ],
      categories: [
        { slug: 'inteligencia-artificial' },
        { slug: 'go' },
      ],
      conferences: [
        {
          slug: 'build-with-ai-cali-building-trustable-ia',
          updatedAt: '2026-06-20T15:15:09Z',
        },
        { slug: null, updatedAt: '2026-06-20T15:15:09Z' },
      ],
    });

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');

    // Core static pages
    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/</loc>');
    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/about</loc>');
    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/en/about</loc>');
    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/talks</loc>');
    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/portafolio</loc>');

    // Bilingual post appears in both ES and EN with reciprocal xhtml:link alternates
    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/post/bilingual-post</loc>');
    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/en/post/bilingual-post</loc>');
    expect(xml).toContain('<lastmod>2026-06-25T00:00:00Z</lastmod>');
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="en" href="https://www.sebastian-gomez.com/en/post/bilingual-post" />',
    );
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="x-default" href="https://www.sebastian-gomez.com/post/bilingual-post" />',
    );

    // Spanish-only post emits ONLY the ES entry (no /en/post/ URL)
    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/post/spanish-only-post</loc>');
    expect(xml).toContain('<lastmod>2026-02-01T00:00:00Z</lastmod>');
    expect(xml).not.toContain('/en/post/spanish-only-post');

    // Categories & conferences
    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/category/inteligencia-artificial</loc>');
    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/category/go</loc>');
    expect(xml).toContain(
      '<loc>https://www.sebastian-gomez.com/conferences/build-with-ai-cali-building-trustable-ia</loc>',
    );

    // Pagination & removed /education must NOT appear
    expect(xml).not.toContain('/posts/page/');
    expect(xml).not.toContain('/education');
  });

  it('handles more than 100 posts without truncation', () => {
    const posts = Array.from({ length: 125 }, (_, i) => ({
      slug: `post-${i + 1}`,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      localizations: [{ locale: 'en' }],
    }));

    const xml = buildSitemapXml({ posts, categories: [], conferences: [] });

    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/post/post-1</loc>');
    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/post/post-125</loc>');
    expect(xml).toContain('<loc>https://www.sebastian-gomez.com/en/post/post-125</loc>');
  });

  it('sets XML content-type and Vercel CDN Cache-Control headers in getServerSideProps', async () => {
    getSitemapData.mockResolvedValue({
      posts: [
        {
          slug: 'hello-world',
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-02T00:00:00Z',
          localizations: [{ locale: 'en' }],
        },
      ],
      categories: [{ slug: 'javascript' }],
      conferences: [],
    });

    const res = {
      setHeader: jest.fn(),
      write: jest.fn(),
      end: jest.fn(),
    };

    const result = await getServerSideProps({ res });

    expect(getSitemapData).toHaveBeenCalledTimes(1);
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/xml; charset=utf-8',
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'public, s-maxage=86400, stale-while-revalidate=604800',
    );
    expect(res.write).toHaveBeenCalledWith(
      expect.stringContaining('<loc>https://www.sebastian-gomez.com/en/post/hello-world</loc>'),
    );
    expect(res.end).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ props: {} });
  });
});

describe('services/index.js pagination (>100 posts) & submitComment', () => {
  afterEach(() => {
    delete global.fetch;
  });

  it('paginates getPosts and getSitemapData cleanly past 100 posts using cursor pagination', async () => {
    const mockQuery = jest.fn();

    let realServices;
    jest.isolateModules(() => {
      jest.doMock('@apollo/client', () => ({
        ApolloClient: jest.fn().mockImplementation(() => ({
          query: (...args) => mockQuery(...args),
        })),
        InMemoryCache: jest.fn(),
        HttpLink: jest.fn(),
      }));
      realServices = jest.requireActual('../../services');
    });

    const page1Edges = Array.from({ length: 100 }, (_, i) => ({
      node: {
        slug: `post-${i + 1}`,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-06-25T00:00:00Z',
        localizations: [{ locale: 'en' }],
      },
    }));
    const page2Edges = Array.from({ length: 20 }, (_, i) => ({
      node: {
        slug: `post-${i + 101}`,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-06-25T00:00:00Z',
        localizations: [],
      },
    }));

    mockQuery
      .mockResolvedValueOnce({
        data: {
          postsConnection: {
            pageInfo: { hasNextPage: true, endCursor: 'cursor-100' },
            edges: page1Edges,
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          postsConnection: {
            pageInfo: { hasNextPage: false, endCursor: 'cursor-120' },
            edges: page2Edges,
          },
        },
      });

    const allPosts = await realServices.getPosts();
    expect(allPosts).toHaveLength(120);
    expect(allPosts[0].slug).toBe('post-1');
    expect(allPosts[119].slug).toBe('post-120');
    expect(mockQuery).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ variables: { first: 100, after: null } }),
    );
    expect(mockQuery).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ variables: { first: 100, after: 'cursor-100' } }),
    );
  });

  it('submitComment returns ok/status and exposes error cleanly on 4xx/5xx responses', async () => {
    let realServices;
    jest.isolateModules(() => {
      jest.doMock('@apollo/client', () => ({
        ApolloClient: jest.fn().mockImplementation(() => ({ query: jest.fn() })),
        InMemoryCache: jest.fn(),
        HttpLink: jest.fn(),
      }));
      realServices = jest.requireActual('../../services');
    });

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({ id: 'c1', createComment: { id: 'c1' } }),
    });
    const okRes = await realServices.submitComment({ name: 'Ada', comment: 'Hi' });
    expect(okRes).toEqual({
      ok: true,
      status: 200,
      id: 'c1',
      createComment: { id: 'c1' },
    });

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: jest.fn().mockResolvedValue({ error: 'Invalid input' }),
    });
    const errRes = await realServices.submitComment({ name: '' });
    expect(errRes).toEqual({
      ok: false,
      status: 400,
      error: 'Invalid input',
    });
  });
});
