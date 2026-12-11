jest.mock('../../services', () => ({
  getSearchIndexData: jest.fn(),
}));

import { getSearchIndexData } from '../../services';
import handler, { buildSearchIndex } from '../../pages/api/search-index.json';

function createMockRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    headers,
    body: null,
    setHeader: jest.fn((key, value) => {
      headers[key] = value;
    }),
    status: jest.fn((code) => {
      res.statusCode = code;
      return res;
    }),
    json: jest.fn((payload) => {
      res.body = payload;
      return res;
    }),
  };
  return res;
}

describe('pages/api/search-index.json', () => {
  beforeEach(() => {
    getSearchIndexData.mockReset();
  });

  it('rejects non-GET requests with 405 Method Not Allowed before hitting CMS', async () => {
    const res = createMockRes();
    await handler({ method: 'POST' }, res);

    expect(res.statusCode).toBe(405);
    expect(res.headers.Allow).toBe('GET');
    expect(res.body).toEqual({ error: 'Method Not Allowed' });
    expect(getSearchIndexData).not.toHaveBeenCalled();
  });

  it('returns compact bilingual search index with 24h CDN Cache-Control header', async () => {
    const longExcerpt = 'A'.repeat(250);
    getSearchIndexData.mockResolvedValue([
      {
        slug: 'adk-clase-1',
        title: 'ADK Clase 1',
        excerpt: longExcerpt,
        createdAt: '2026-12-08T21:37:19.504217+00:00',
        categories: [{ name: 'Inteligencia Artificial', slug: 'inteligencia-artificial' }],
        localizations: [
          {
            locale: 'en',
            title: 'ADK Class 1',
            excerpt: 'Build your first agent with Google ADK.',
          },
        ],
      },
      {
        slug: 'solo-es',
        title: 'Solo Español',
        excerpt: 'Artículo en español.',
        createdAt: '2026-01-15T10:00:00Z',
        categories: [],
        localizations: [],
      },
    ]);

    const res = createMockRes();
    await handler({ method: 'GET' }, res);

    expect(getSearchIndexData).toHaveBeenCalledTimes(1);
    expect(res.statusCode).toBe(200);
    expect(res.headers['Content-Type']).toBe('application/json; charset=utf-8');
    expect(res.headers['Cache-Control']).toBe(
      'public, s-maxage=86400, stale-while-revalidate=604800',
    );
    expect(res.body.posts).toHaveLength(2);
    expect(res.body.posts[0]).toEqual({
      slug: 'adk-clase-1',
      title: 'ADK Clase 1',
      excerpt: `${'A'.repeat(159)}…`,
      createdAt: '2026-12-08',
      categories: [{ name: 'Inteligencia Artificial', slug: 'inteligencia-artificial' }],
      en: {
        title: 'ADK Class 1',
        excerpt: 'Build your first agent with Google ADK.',
      },
    });
    expect(res.body.posts[1]).toEqual({
      slug: 'solo-es',
      title: 'Solo Español',
      excerpt: 'Artículo en español.',
      createdAt: '2026-01-15',
      categories: [],
    });
    expect(res.body.posts[1].en).toBeUndefined();
  });

  it('keeps JSON payload under 60 KB even for 110 bilingual posts', () => {
    const manyPosts = Array.from({ length: 110 }, (_, idx) => ({
      slug: `articulo-tecnico-ejemplo-${idx + 1}`,
      title: `Guía completa de arquitectura web moderna parte ${idx + 1}`,
      excerpt: 'Resumen técnico detallado sobre patrones de ingeniería de software, rendimiento web, agentes de IA y buenas prácticas en producción.',
      createdAt: '2026-12-01T00:00:00Z',
      categories: [{ name: 'Inteligencia Artificial', slug: 'inteligencia-artificial' }],
      localizations: [
        {
          locale: 'en',
          title: `Complete Modern Web Architecture Guide Part ${idx + 1}`,
          excerpt: 'Detailed engineering guide covering software patterns, web performance, AI agents, and production best practices.',
        },
      ],
    }));

    const payloadBytes = Buffer.byteLength(
      JSON.stringify({ posts: buildSearchIndex(manyPosts) }),
      'utf8',
    );

    expect(payloadBytes).toBeLessThan(60 * 1024);
  });

  it('returns 500 without caching header when CMS query fails', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    getSearchIndexData.mockRejectedValue(new Error('Hygraph timeout'));

    const res = createMockRes();
    await handler({ method: 'GET' }, res);

    expect(res.statusCode).toBe(500);
    expect(res.headers['Cache-Control']).toBeUndefined();
    expect(res.body).toEqual({ error: 'Failed to load search index' });
    consoleSpy.mockRestore();
  });
});

describe('services/index.js new paginated helpers', () => {
  it('paginates getSearchIndexData, getFeedPosts, and getSeriesPosts past 100 posts', async () => {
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

    const page1 = {
      data: {
        postsConnection: {
          pageInfo: { hasNextPage: true, endCursor: 'c-100' },
          edges: Array.from({ length: 100 }, (_, i) => ({
            node: { slug: `post-${i + 1}`, title: `Post ${i + 1}`, createdAt: '2026-01-01T00:00:00Z' },
          })),
        },
      },
    };
    const page2 = {
      data: {
        postsConnection: {
          pageInfo: { hasNextPage: false, endCursor: 'c-115' },
          edges: Array.from({ length: 15 }, (_, i) => ({
            node: { slug: `post-${i + 101}`, title: `Post ${i + 101}`, createdAt: '2026-01-02T00:00:00Z' },
          })),
        },
      },
    };

    mockQuery.mockResolvedValueOnce(page1).mockResolvedValueOnce(page2);
    const searchPosts = await realServices.getSearchIndexData();
    expect(searchPosts).toHaveLength(115);
    expect(mockQuery).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ variables: { first: 100, after: 'c-100' } }),
    );

    mockQuery.mockReset();
    mockQuery.mockResolvedValueOnce(page1).mockResolvedValueOnce(page2);
    const feedPosts = await realServices.getFeedPosts();
    expect(feedPosts).toHaveLength(115);

    mockQuery.mockReset();
    mockQuery.mockResolvedValueOnce(page1).mockResolvedValueOnce(page2);
    const seriesPosts = await realServices.getSeriesPosts();
    expect(seriesPosts).toHaveLength(115);
    expect(seriesPosts[114].slug).toBe('post-115');
  });
});
