import { GraphQLClient, gql } from 'graphql-request';

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

const NAME_MIN_LEN = 2;
const NAME_MAX_LEN = 100;
const EMAIL_MAX_LEN = 254;
const COMMENT_MIN_LEN = 3;
const COMMENT_MAX_LEN = 2000;
const SLUG_MAX_LEN = 200;

// Raw payload upper bounds checked before regex sanitization (CPU/ReDoS guard).
const RAW_NAME_MAX_LEN = 500;
const RAW_EMAIL_MAX_LEN = 320;
const RAW_COMMENT_MAX_LEN = 10000;
const RAW_SLUG_MAX_LEN = 300;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG_REGEX = /^[a-z0-9-]+$/i;

const GET_COMMENTS_QUERY = gql`
  query GetComments($slug: String!) {
    comments(where: { post: { slug: $slug } }, orderBy: createdAt_DESC, first: 100) {
      name
      createdAt
      comment
    }
  }
`;

const CREATE_COMMENT_MUTATION = gql`
  mutation CreateComment($name: String!, $email: String!, $comment: String!, $slug: String!) {
    createComment(data: {name: $name, email: $email, comment: $comment, post: {connect: {slug: $slug}}}) { id }
  }
`;

const stripControlChars = (value, { allowNewlines = false } = {}) => {
  const normalized = allowNewlines ? value.replace(/\r\n?/g, '\n') : value;
  let result = '';
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i);
    if (code === 0x7f) {
      continue;
    }
    if (code < 0x20) {
      if (allowNewlines && (code === 0x0a || code === 0x09)) {
        result += normalized[i];
      }
      continue;
    }
    result += normalized[i];
  }
  return result;
};

// Defense-in-depth server-side sanitization: strip control chars first (preventing
// null-byte tag obfuscation), then strip HTML tags, then trim.
export const sanitizeCommentText = (value, { allowNewlines = false } = {}) => (
  stripControlChars(value, { allowNewlines })
    .replace(/<[^>]*>/g, '')
    .trim()
);

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

const getClientIp = (req) => {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || '';
};

async function handleGetComments(req, res) {
  const rawSlug = Array.isArray(req.query?.slug) ? req.query.slug[0] : req.query?.slug;

  if (typeof rawSlug !== 'string' || rawSlug.length > RAW_SLUG_MAX_LEN) {
    return res.status(400).json({ ok: false, error: 'Invalid post reference.' });
  }

  const trimmedSlug = rawSlug.trim();
  if (
    trimmedSlug.length === 0
    || trimmedSlug.length > SLUG_MAX_LEN
    || !SLUG_REGEX.test(trimmedSlug)
  ) {
    return res.status(400).json({ ok: false, error: 'Invalid post reference.' });
  }

  const graphqlAPI = process.env.NEXT_PUBLIC_GRAPHCMS_ENDPOINT;
  const graphcmsToken = process.env.GRAPHCMS_TOKEN;

  if (!graphqlAPI || !graphcmsToken) {
    console.error('[Comments API] Missing Hygraph configuration.');
    return res.status(500).json({
      ok: false,
      error: 'Unable to load comments. Please try again later.',
    });
  }

  const graphQLClient = new GraphQLClient(graphqlAPI, {
    headers: {
      Authorization: `Bearer ${graphcmsToken}`,
    },
  });

  try {
    const result = await graphQLClient.request(GET_COMMENTS_QUERY, {
      slug: trimmedSlug,
    });

    // Explicitly project only public comment fields — never expose Comment.email.
    const comments = Array.isArray(result?.comments)
      ? result.comments.map(({ name, createdAt, comment }) => ({
        name,
        createdAt,
        comment,
      }))
      : [];

    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return res.status(200).json({ comments });
  } catch (error) {
    console.error('[Comments API] Failed to load comments:', error);
    return res.status(500).json({
      ok: false,
      error: 'Unable to load comments. Please try again later.',
    });
  }
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    return handleGetComments(req, res);
  }

  // Immediately reject unsupported methods before any external I/O (Vercel Hobby CPU guard).
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? req.body
    : {};

  const {
    name,
    email,
    comment,
    slug,
    turnstileToken,
    website,
    company,
  } = body;

  // Reject honeypot-filled bot submissions before any validation or external calls.
  if (isNonEmptyString(website) || isNonEmptyString(company)) {
    return res.status(400).json({ ok: false, error: 'Invalid submission.' });
  }

  // Strict type checks.
  if (
    typeof name !== 'string'
    || typeof email !== 'string'
    || typeof comment !== 'string'
    || typeof slug !== 'string'
  ) {
    return res.status(400).json({ ok: false, error: 'All fields are required.' });
  }

  // Reject oversized raw payloads early.
  if (
    name.length > RAW_NAME_MAX_LEN
    || email.length > RAW_EMAIL_MAX_LEN
    || comment.length > RAW_COMMENT_MAX_LEN
    || slug.length > RAW_SLUG_MAX_LEN
  ) {
    return res.status(400).json({ ok: false, error: 'One or more fields exceed the allowed length.' });
  }

  const sanitizedName = sanitizeCommentText(name, { allowNewlines: false });
  const sanitizedComment = sanitizeCommentText(comment, { allowNewlines: true });
  const trimmedEmail = email.trim();
  const trimmedSlug = slug.trim();

  if (sanitizedName.length < NAME_MIN_LEN || sanitizedName.length > NAME_MAX_LEN) {
    return res.status(400).json({
      ok: false,
      error: `Name must be between ${NAME_MIN_LEN} and ${NAME_MAX_LEN} characters.`,
    });
  }

  if (
    trimmedEmail.length === 0
    || trimmedEmail.length > EMAIL_MAX_LEN
    || stripControlChars(trimmedEmail) !== trimmedEmail
    || !EMAIL_REGEX.test(trimmedEmail)
  ) {
    return res.status(400).json({ ok: false, error: 'Please provide a valid email address.' });
  }

  if (sanitizedComment.length < COMMENT_MIN_LEN || sanitizedComment.length > COMMENT_MAX_LEN) {
    return res.status(400).json({
      ok: false,
      error: `Comment must be between ${COMMENT_MIN_LEN} and ${COMMENT_MAX_LEN} characters.`,
    });
  }

  if (
    trimmedSlug.length === 0
    || trimmedSlug.length > SLUG_MAX_LEN
    || !SLUG_REGEX.test(trimmedSlug)
  ) {
    return res.status(400).json({ ok: false, error: 'Invalid post reference.' });
  }

  // Cloudflare Turnstile verification.
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  if (turnstileSecret) {
    if (!isNonEmptyString(turnstileToken)) {
      return res.status(400).json({
        ok: false,
        error: 'Verification challenge is required.',
      });
    }

    try {
      const verifyParams = new URLSearchParams({
        secret: turnstileSecret,
        response: turnstileToken.trim(),
      });
      const remoteIp = getClientIp(req);
      if (remoteIp) {
        verifyParams.append('remoteip', remoteIp);
      }

      const verifyRes = await fetch(TURNSTILE_VERIFY_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: verifyParams.toString(),
      });

      if (!verifyRes.ok) {
        return res.status(502).json({
          ok: false,
          error: 'Verification service unavailable. Please try again.',
        });
      }

      const verifyData = await verifyRes.json();
      if (!verifyData || verifyData.success !== true) {
        return res.status(403).json({
          ok: false,
          error: 'Verification failed. Please try again.',
        });
      }
    } catch (error) {
      console.error('[Comments API] Turnstile verification error:', error);
      return res.status(502).json({
        ok: false,
        error: 'Verification service unavailable. Please try again.',
      });
    }
  } else if (process.env.NODE_ENV === 'production' && turnstileSiteKey) {
    // Fail closed if Turnstile is enabled client-side in production without a server secret.
    console.error('[Comments API] Misconfiguration: NEXT_PUBLIC_TURNSTILE_SITE_KEY is set without TURNSTILE_SECRET_KEY.');
    return res.status(503).json({
      ok: false,
      error: 'Comment verification is temporarily unavailable.',
    });
  } else if (process.env.NODE_ENV !== 'test') {
    console.warn('[Comments API] TURNSTILE_SECRET_KEY is not configured; skipping Turnstile verification.');
  }

  const graphqlAPI = process.env.NEXT_PUBLIC_GRAPHCMS_ENDPOINT;
  const graphcmsToken = process.env.GRAPHCMS_TOKEN;

  if (!graphqlAPI || !graphcmsToken) {
    console.error('[Comments API] Missing Hygraph configuration.');
    return res.status(500).json({
      ok: false,
      error: 'Unable to submit comment. Please try again later.',
    });
  }

  const graphQLClient = new GraphQLClient(graphqlAPI, {
    headers: {
      authorization: `Bearer ${graphcmsToken}`,
    },
  });

  try {
    const result = await graphQLClient.request(CREATE_COMMENT_MUTATION, {
      name: sanitizedName,
      email: trimmedEmail,
      comment: sanitizedComment,
      slug: trimmedSlug,
    });

    const id = result?.createComment?.id || null;
    return res.status(201).json({
      ok: true,
      id,
      createComment: { id },
    });
  } catch (error) {
    // Log server-side only; never leak email or raw Hygraph errors in the HTTP response.
    console.error('[Comments API] Failed to create comment:', error);
    return res.status(500).json({
      ok: false,
      error: 'Unable to submit comment. Please try again later.',
    });
  }
}
