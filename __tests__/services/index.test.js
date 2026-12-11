// Control Apollo's client.query so getConferenceDetails can be tested in isolation.
const mockQuery = jest.fn();
jest.mock('@apollo/client', () => ({
  ApolloClient: jest.fn().mockImplementation(() => ({ query: (...args) => mockQuery(...args) })),
  InMemoryCache: jest.fn(),
  HttpLink: jest.fn(),
}));

import { ApolloClient, HttpLink } from '@apollo/client';
import {
  getConferenceDetails,
  submitConferenceFeedback,
  getCategoryPageData,
  getPostDetails,
  getCategories,
  getComments,
  createHygraphFetch,
  hygraphFetch,
} from '../../services';

describe('ApolloClient configuration', () => {
  it('disables query caching so SSR Lambdas never serve stale CMS responses', () => {
    expect(ApolloClient).toHaveBeenCalledWith(
      expect.objectContaining({
        defaultOptions: expect.objectContaining({
          query: expect.objectContaining({
            fetchPolicy: 'no-cache',
          }),
        }),
      }),
    );
    expect(HttpLink).toHaveBeenCalledWith(
      expect.objectContaining({
        fetch: hygraphFetch,
      }),
    );
  });
});

describe('getCategories', () => {
  beforeEach(() => mockQuery.mockReset());

  it('returns categories enriched with post counts', async () => {
    mockQuery.mockResolvedValue({
      data: {
        categories: [
          { name: 'Inteligencia Artificial', slug: 'inteligencia-artificial' },
          { name: 'Go', slug: 'go' },
          { name: 'Vacía', slug: 'vacia' },
        ],
        posts: [
          { slug: 'p1', categories: [{ slug: 'inteligencia-artificial' }] },
          { slug: 'p2', categories: [{ slug: 'inteligencia-artificial' }, { slug: 'go' }] },
        ],
      },
    });

    const result = await getCategories();

    expect(result).toEqual([
      { name: 'Inteligencia Artificial', slug: 'inteligencia-artificial', count: 2 },
      { name: 'Go', slug: 'go', count: 1 },
      { name: 'Vacía', slug: 'vacia', count: 0 },
    ]);
  });
});

describe('getConferenceDetails', () => {
  beforeEach(() => mockQuery.mockReset());

  it('returns data.conference for a slug', async () => {
    const conference = { name: 'React Conf', slug: 'react-conf' };
    mockQuery.mockResolvedValue({ data: { conference } });

    const result = await getConferenceDetails('react-conf');

    expect(result).toEqual(conference);
    expect(mockQuery).toHaveBeenCalledWith(
      expect.objectContaining({ variables: { slug: 'react-conf' } }),
    );
  });
});

describe('getPostDetails', () => {
  beforeEach(() => mockQuery.mockReset());

  it('returns null when the post does not exist (404 contract)', async () => {
    mockQuery.mockResolvedValue({ data: { post: null } });

    const result = await getPostDetails('nope');

    expect(result).toBeNull();
  });

  it('returns the post with availableLocales derived from localizations', async () => {
    const post = { slug: 'hello', title: 'Hola', localizations: [{ locale: 'en' }] };
    mockQuery.mockResolvedValue({ data: { post } });

    const result = await getPostDetails('hello');

    expect(result.slug).toBe('hello');
    expect(result.availableLocales).toEqual(['en']);
  });

  it('returns an empty availableLocales array when there are no other localizations', async () => {
    const post = { slug: 'solo', title: 'Solo', localizations: [] };
    mockQuery.mockResolvedValue({ data: { post } });

    const result = await getPostDetails('solo');

    expect(result.availableLocales).toEqual([]);
  });

  it('requests [locale, es] for a non-es locale', async () => {
    mockQuery.mockResolvedValue({ data: { post: { slug: 'x', localizations: [] } } });

    await getPostDetails('x', 'en');

    expect(mockQuery).toHaveBeenCalledWith(
      expect.objectContaining({ variables: { slug: 'x', locales: ['en', 'es'] } }),
    );
  });
});

describe('getCategoryPageData', () => {
  beforeEach(() => mockQuery.mockReset());

  it('returns the category and its posts when the category exists', async () => {
    const category = { name: 'React', slug: 'react' };
    const edges = [{ node: { slug: 'a' } }];
    mockQuery.mockResolvedValue({ data: { category, postsConnection: { edges } } });

    const result = await getCategoryPageData('react');

    expect(result).toEqual({ category, posts: edges });
  });

  it('returns category: null for an unknown slug', async () => {
    mockQuery.mockResolvedValue({ data: { category: null, postsConnection: { edges: [] } } });

    const result = await getCategoryPageData('nope');

    expect(result).toEqual({ category: null, posts: [] });
  });

  it('returns the category with empty posts when it has none', async () => {
    const category = { name: 'Empty', slug: 'empty' };
    mockQuery.mockResolvedValue({ data: { category, postsConnection: { edges: [] } } });

    const result = await getCategoryPageData('empty');

    expect(result).toEqual({ category, posts: [] });
  });
});

describe('getComments', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  afterEach(() => {
    delete global.fetch;
  });

  it('fetches comments from /api/comments?slug=... instead of querying Hygraph directly', async () => {
    const comments = [
      { name: 'Ada', createdAt: '2026-12-01T00:00:00Z', comment: 'Great guide!' },
    ];
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue({ comments }),
    });

    const result = await getComments('listas-enlazadas-en-go');

    expect(result).toEqual(comments);
    expect(global.fetch).toHaveBeenCalledWith('/api/comments?slug=listas-enlazadas-en-go');
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it('returns an empty array safely on HTTP error, network failure, or empty slug', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({ ok: false, status: 500 });
    expect(await getComments('my-post')).toEqual([]);

    global.fetch = jest.fn().mockRejectedValueOnce(new Error('offline'));
    expect(await getComments('my-post')).toEqual([]);

    global.fetch = jest.fn();
    expect(await getComments('')).toEqual([]);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('submitConferenceFeedback', () => {
  afterEach(() => {
    delete global.fetch;
  });

  it('POSTs the feedback object as JSON and parses the response', async () => {
    const json = jest.fn().mockResolvedValue({ createConferenceFeedback: { id: 'abc' } });
    global.fetch = jest.fn().mockResolvedValue({ json });

    const obj = { userName: 'Ada', comment: 'Nice', score: 5, slug: 'react-conf' };
    const result = await submitConferenceFeedback(obj);

    expect(result).toEqual({ createConferenceFeedback: { id: 'abc' } });
    expect(global.fetch).toHaveBeenCalledWith('/api/conferenceFeedback', expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(obj),
    }));
  });
});

describe('createHygraphFetch', () => {
  const makeResponse = (status, body, headers = {}) => {
    const bodyText = typeof body === 'string' ? body : JSON.stringify(body);
    const headerEntries = Object.entries(headers);
    return {
      ok: status >= 200 && status < 300,
      status,
      statusText: status === 200 ? 'OK' : 'Error',
      headers: {
        get: (key) => {
          const found = headerEntries.find(([k]) => k.toLowerCase() === key.toLowerCase());
          return found ? found[1] : null;
        },
        entries: () => headerEntries[Symbol.iterator](),
      },
      text: jest.fn().mockResolvedValue(bodyText),
      json: jest.fn().mockResolvedValue(typeof body === 'string' ? JSON.parse(body) : body),
    };
  };

  it('retries HTTP 429 and 503 with exponential backoff + jitter and respects Retry-After', async () => {
    const sleepCalls = [];
    const mockFetch = jest.fn()
      .mockResolvedValueOnce(makeResponse(429, { error: 'rate limited' }))
      .mockResolvedValueOnce(makeResponse(429, { error: 'rate limited' }, { 'Retry-After': '2' }))
      .mockResolvedValueOnce(makeResponse(503, { error: 'unavailable' }))
      .mockResolvedValueOnce(makeResponse(200, { data: { ok: true } }));

    const fetchWithGuard = createHygraphFetch({
      fetchImpl: mockFetch,
      sleep: async (ms) => {
        sleepCalls.push(ms);
      },
      random: () => 0.4, // jitter = 100ms
      isBuildPhase: () => false,
    });

    const res = await fetchWithGuard('https://cms.example/graphql', {
      method: 'POST',
      body: JSON.stringify({ query: '{ posts { slug } }' }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { ok: true } });
    expect(mockFetch).toHaveBeenCalledTimes(4);
    // attempt 0: 500 + 100 = 600ms; attempt 1: Retry-After 2s = 2000ms; attempt 2: 2000 + 100 = 2100ms
    expect(sleepCalls).toEqual([600, 2000, 2100]);
  });

  it('stops retrying after 4 retries (5 attempts total) when 429 persists', async () => {
    const sleepCalls = [];
    const mockFetch = jest.fn().mockImplementation(async () => makeResponse(429, { error: 'limit' }));

    const fetchWithGuard = createHygraphFetch({
      fetchImpl: mockFetch,
      sleep: async (ms) => {
        sleepCalls.push(ms);
      },
      random: () => 0,
      isBuildPhase: () => false,
    });

    const res = await fetchWithGuard('https://cms.example/graphql', { method: 'POST', body: '{}' });

    expect(res.status).toBe(429);
    expect(mockFetch).toHaveBeenCalledTimes(5);
    expect(sleepCalls).toEqual([500, 1000, 2000, 4000]);
  });

  it('limits concurrent in-flight requests to max 2 via semaphore', async () => {
    let currentInFlight = 0;
    let maxObservedInFlight = 0;
    const resolvers = [];

    const mockFetch = jest.fn().mockImplementation(() => {
      currentInFlight += 1;
      maxObservedInFlight = Math.max(maxObservedInFlight, currentInFlight);
      return new Promise((resolve) => {
        resolvers.push(() => {
          currentInFlight -= 1;
          resolve(makeResponse(200, { data: { ok: true } }));
        });
      });
    });

    const fetchWithGuard = createHygraphFetch({
      fetchImpl: mockFetch,
      maxConcurrency: 2,
      isBuildPhase: () => false,
    });

    const pending = [1, 2, 3, 4, 5].map((n) => fetchWithGuard('https://cms.example/graphql', {
      method: 'POST',
      body: JSON.stringify({ query: `{ q${n} }` }),
    }));

    // Wait microtasks so semaphore queues up the remaining 3 calls
    await Promise.resolve();
    expect(currentInFlight).toBe(2);
    expect(maxObservedInFlight).toBe(2);
    expect(mockFetch).toHaveBeenCalledTimes(2);

    while (resolvers.length > 0 || maxObservedInFlight < 2) {
      const release = resolvers.shift();
      if (release) release();
      await Promise.resolve();
      await Promise.resolve();
      if (mockFetch.mock.calls.length === 5 && resolvers.length === 0) break;
    }

    const responses = await Promise.all(pending);
    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(5);
    expect(maxObservedInFlight).toBe(2);
  });

  it('deduplicates and caches identical 200 queries only during phase-production-build', async () => {
    const mockFetch = jest.fn().mockImplementation(async () => makeResponse(200, { data: { categories: [{ slug: 'ai' }] } }));
    let buildPhase = true;

    const fetchWithGuard = createHygraphFetch({
      fetchImpl: mockFetch,
      isBuildPhase: () => buildPhase,
    });

    const body = JSON.stringify({ query: '{ categories { slug } }' });
    const [r1, r2, r3] = await Promise.all([
      fetchWithGuard('https://cms.example/graphql', { method: 'POST', body }),
      fetchWithGuard('https://cms.example/graphql', { method: 'POST', body }),
      fetchWithGuard('https://cms.example/graphql', { method: 'POST', body }),
    ]);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(await r1.json()).toEqual({ data: { categories: [{ slug: 'ai' }] } });
    expect(await r2.json()).toEqual({ data: { categories: [{ slug: 'ai' }] } });
    expect(await r3.json()).toEqual({ data: { categories: [{ slug: 'ai' }] } });

    // Outside build phase (runtime), caching is never active
    buildPhase = false;
    await fetchWithGuard('https://cms.example/graphql', { method: 'POST', body });
    await fetchWithGuard('https://cms.example/graphql', { method: 'POST', body });
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });
});
