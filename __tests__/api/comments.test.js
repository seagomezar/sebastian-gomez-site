import { GraphQLClient } from 'graphql-request';
import handler from '../../pages/api/comments';

const mockRequest = jest.fn();
jest.mock('graphql-request', () => ({
  GraphQLClient: jest.fn().mockImplementation(() => ({
    request: (...args) => mockRequest(...args),
  })),
  gql: (strings) => strings.join(''),
}));

const ORIGINAL_ENV = process.env;
const ORIGINAL_FETCH = global.fetch;

function mockRes() {
  const res = {
    statusCode: null,
    payload: undefined,
    headers: {},
  };
  res.setHeader = jest.fn((key, value) => {
    res.headers[key] = value;
  });
  res.status = jest.fn((code) => {
    res.statusCode = code;
    return res;
  });
  res.json = jest.fn((payload) => {
    res.payload = payload;
    return res;
  });
  res.send = jest.fn((payload) => {
    res.payload = payload;
    return res;
  });
  return res;
}

const validBody = (overrides = {}) => ({
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  comment: 'Excellent deep dive into Next.js security!',
  slug: 'nextjs-security-guide',
  website: '',
  ...overrides,
});

beforeEach(() => {
  process.env = {
    ...ORIGINAL_ENV,
    NODE_ENV: 'test',
    NEXT_PUBLIC_GRAPHCMS_ENDPOINT: 'https://api.hygraph.example/graphql',
    GRAPHCMS_TOKEN: 'secret-token',
    TURNSTILE_SECRET_KEY: '',
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: '',
  };
  mockRequest.mockReset();
  mockRequest.mockResolvedValue({ createComment: { id: 'comment-123' } });
  global.fetch = jest.fn();
});

afterEach(() => {
  process.env = ORIGINAL_ENV;
  global.fetch = ORIGINAL_FETCH;
  jest.restoreAllMocks();
});

describe('GET /api/comments', () => {
  it.each([
    ['missing slug', {}],
    ['empty slug', { slug: '' }],
    ['whitespace slug', { slug: '   ' }],
    ['invalid characters', { slug: 'bad slug/../../etc' }],
    ['long slug (>200)', { slug: 'a'.repeat(201) }],
  ])('rejects invalid query (%s) with 400 and no Hygraph request', async (_label, query) => {
    const res = mockRes();
    await handler({ method: 'GET', query }, res);

    expect(res.statusCode).toBe(400);
    expect(res.payload.ok).toBe(false);
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('queries Hygraph server-side with Bearer token, never requests or returns email, and sets edge Cache-Control', async () => {
    mockRequest.mockResolvedValueOnce({
      comments: [
        {
          name: 'Ada Lovelace',
          createdAt: '2026-12-01T10:00:00Z',
          comment: 'Great article!',
          email: 'ada@secret.example',
        },
      ],
    });

    const res = mockRes();
    await handler({ method: 'GET', query: { slug: 'listas-enlazadas-en-go' } }, res);

    expect(GraphQLClient).toHaveBeenCalledWith(
      'https://api.hygraph.example/graphql',
      expect.objectContaining({
        headers: { Authorization: 'Bearer secret-token' },
      }),
    );

    const [queryDoc, variables] = mockRequest.mock.calls[0];
    expect(queryDoc).not.toMatch(/\bemail\b/i);
    expect(queryDoc).toContain('orderBy: createdAt_DESC');
    expect(queryDoc).toContain('first: 100');
    expect(variables).toEqual({ slug: 'listas-enlazadas-en-go' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['Cache-Control']).toBe(
      'public, s-maxage=300, stale-while-revalidate=3600',
    );
    expect(res.payload).toEqual({
      comments: [
        {
          name: 'Ada Lovelace',
          createdAt: '2026-12-01T10:00:00Z',
          comment: 'Great article!',
        },
      ],
    });
    expect(JSON.stringify(res.payload)).not.toContain('ada@secret.example');
  });

  it('returns generic 500 without leaking raw Hygraph errors on GET failure', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockRequest.mockRejectedValueOnce(new Error('Hygraph internal secret token failure'));

    const res = mockRes();
    await handler({ method: 'GET', query: { slug: 'listas-enlazadas-en-go' } }, res);

    expect(res.statusCode).toBe(500);
    expect(res.payload.ok).toBe(false);
    expect(JSON.stringify(res.payload)).not.toContain('Hygraph internal secret token failure');
  });
});

describe('POST /api/comments', () => {
  it.each(['PUT', 'DELETE', 'PATCH'])(
    'immediately rejects %s with 405 Method Not Allowed and Allow: GET, POST before external I/O',
    async (method) => {
      const res = mockRes();
      await handler({ method, body: validBody() }, res);

      expect(res.statusCode).toBe(405);
      expect(res.headers.Allow).toBe('GET, POST');
      expect(res.payload).toEqual({ ok: false, error: 'Method Not Allowed' });
      expect(mockRequest).not.toHaveBeenCalled();
      expect(global.fetch).not.toHaveBeenCalled();
    },
  );

  it('rejects honeypot submissions (website or company) with 400 and no external I/O', async () => {
    const res1 = mockRes();
    await handler({ method: 'POST', body: validBody({ website: 'https://spam.example' }) }, res1);
    expect(res1.statusCode).toBe(400);

    const res2 = mockRes();
    await handler({ method: 'POST', body: validBody({ company: 'Spam Corp' }) }, res2);
    expect(res2.statusCode).toBe(400);

    expect(mockRequest).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it.each([
    ['missing name', { name: '' }],
    ['short name (<2)', { name: 'A' }],
    ['long name (>100)', { name: 'a'.repeat(101) }],
    ['non-string name', { name: 12345 }],
    ['invalid email', { email: 'not-an-email' }],
    ['long email (>254)', { email: `${'a'.repeat(245)}@example.com` }],
    ['short comment (<3)', { comment: 'hi' }],
    ['long comment (>2000)', { comment: 'c'.repeat(2001) }],
    ['invalid slug characters', { slug: 'bad slug/../../etc' }],
    ['long slug (>200)', { slug: 'a'.repeat(201) }],
    ['empty slug', { slug: '' }],
  ])('rejects invalid input (%s) with 400 and no mutation', async (_label, overrides) => {
    const res = mockRes();
    await handler({ method: 'POST', body: validBody(overrides) }, res);

    expect(res.statusCode).toBe(400);
    expect(res.payload.ok).toBe(false);
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('strips HTML tags and control characters server-side while preserving valid newlines', async () => {
    const res = mockRes();
    await handler({
      method: 'POST',
      body: validBody({
        name: '  <b>Ada\x00</b>  ',
        comment: 'Line 1\r\n<img src=x onerror=alert(1)>Line 2\x07\n<script>evil()</script>End',
      }),
    }, res);

    expect(res.statusCode).toBe(201);
    expect(res.payload).toEqual({
      ok: true,
      id: 'comment-123',
      createComment: { id: 'comment-123' },
    });
    expect(JSON.stringify(res.payload)).not.toContain('ada@example.com');

    const [, variables] = mockRequest.mock.calls[0];
    expect(variables).toEqual({
      name: 'Ada',
      email: 'ada@example.com',
      comment: 'Line 1\nLine 2\nevil()End',
      slug: 'nextjs-security-guide',
    });
  });

  it('rejects XSS-only payload that becomes empty after HTML tag stripping', async () => {
    const res = mockRes();
    await handler({
      method: 'POST',
      body: validBody({ comment: '<img src=x onerror=alert(1)>' }),
    }, res);

    expect(res.statusCode).toBe(400);
    expect(mockRequest).not.toHaveBeenCalled();
  });

  describe('Cloudflare Turnstile verification', () => {
    beforeEach(() => {
      process.env.TURNSTILE_SECRET_KEY = 'turnstile-secret-123';
    });

    it('rejects missing turnstileToken with 400 when TURNSTILE_SECRET_KEY is configured', async () => {
      const res = mockRes();
      await handler({ method: 'POST', body: validBody() }, res);

      expect(res.statusCode).toBe(400);
      expect(global.fetch).not.toHaveBeenCalled();
      expect(mockRequest).not.toHaveBeenCalled();
    });

    it('verifies token with Cloudflare siteverify and creates comment on success', async () => {
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });

      const res = mockRes();
      await handler({
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.10, 10.0.0.1' },
        body: validBody({ turnstileToken: 'valid-cf-token' }),
      }, res);

      expect(global.fetch).toHaveBeenCalledWith(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        }),
      );
      const sentBody = global.fetch.mock.calls[0][1].body;
      expect(sentBody).toContain('secret=turnstile-secret-123');
      expect(sentBody).toContain('response=valid-cf-token');
      expect(sentBody).toContain('remoteip=203.0.113.10');

      expect(res.statusCode).toBe(201);
      expect(res.payload).toMatchObject({ ok: true, id: 'comment-123' });
      expect(mockRequest).toHaveBeenCalledTimes(1);
    });

    it('returns 403 when Cloudflare rejects the token and skips Hygraph mutation', async () => {
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: false, 'error-codes': ['invalid-input-response'] }),
      });

      const res = mockRes();
      await handler({
        method: 'POST',
        body: validBody({ turnstileToken: 'bad-token' }),
      }, res);

      expect(res.statusCode).toBe(403);
      expect(res.payload.ok).toBe(false);
      expect(mockRequest).not.toHaveBeenCalled();
    });

    it('returns 502 when Turnstile verification endpoint fails', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      global.fetch.mockRejectedValueOnce(new Error('network error'));

      const res = mockRes();
      await handler({
        method: 'POST',
        body: validBody({ turnstileToken: 'valid-token' }),
      }, res);

      expect(res.statusCode).toBe(502);
      expect(mockRequest).not.toHaveBeenCalled();
    });
  });

  it('fails closed with 503 in production if site key is configured without secret key', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    process.env.NODE_ENV = 'production';
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = '0x4AAAAAA_site_key';
    process.env.TURNSTILE_SECRET_KEY = '';

    const res = mockRes();
    await handler({ method: 'POST', body: validBody() }, res);

    expect(res.statusCode).toBe(503);
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('returns generic 500 without leaking raw Hygraph errors or email on CMS failure', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockRequest.mockRejectedValueOnce(new Error('Hygraph secret token failure for ada@example.com'));

    const res = mockRes();
    await handler({ method: 'POST', body: validBody() }, res);

    expect(res.statusCode).toBe(500);
    expect(res.payload.ok).toBe(false);
    expect(JSON.stringify(res.payload)).not.toContain('Hygraph secret token failure');
    expect(JSON.stringify(res.payload)).not.toContain('ada@example.com');
  });
});
