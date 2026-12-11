import { ApolloClient, InMemoryCache, HttpLink } from '@apollo/client';
import gql from 'graphql-tag';

import {
    GetPosts as GET_POSTS_QUERY,
    GetSitemapMeta as GET_SITEMAP_META_QUERY,
} from './graphql/queries/getPosts.gql';
import { GetPostsPerPage as GET_POSTS_PER_PAGE_QUERY } from './graphql/queries/getPostsPerPage.gql';
import { GetCategories as GET_CATEGORIES_QUERY } from './graphql/queries/getCategories.gql';
import { GetPostDetails as GET_POST_DETAILS_QUERY } from './graphql/queries/getPostDetails.gql';
import { GetSimilarPosts as GET_SIMILAR_POSTS_QUERY } from './graphql/queries/getSimilarPosts.gql';
import { GetAdjacentPosts as GET_ADJACENT_POSTS_QUERY } from './graphql/queries/getAdjacentPosts.gql';
import { GetCategoryPost as GET_CATEGORY_POST_QUERY } from './graphql/queries/getCategoryPost.gql';
import { GetFeaturedPosts as GET_FEATURED_POSTS_QUERY } from './graphql/queries/getFeaturedPosts.gql';
import { GetSite as GET_SITE_QUERY } from './graphql/queries/getSite.gql';
import { GetRecentPosts as GET_RECENT_POSTS_QUERY } from './graphql/queries/getRecentPosts.gql';
import { GetConference as GET_CONFERENCE_QUERY } from './graphql/queries/getConference.gql';

const POSTS_PAGE_SIZE = 100;
const MAX_PAGINATION_PAGES = 50;
const DEFAULT_MAX_CONCURRENT_REQUESTS = 2;
const DEFAULT_MAX_RETRIES = 4;
const DEFAULT_BASE_BACKOFF_MS = 500;
const MAX_RETRY_AFTER_MS = 15000;
const RETRYABLE_HTTP_STATUSES = new Set([429, 502, 503, 504]);

const defaultSleep = (ms) => new Promise((resolve) => {
    setTimeout(resolve, ms);
});

const parseRetryAfterMs = (retryAfterHeader) => {
    if (!retryAfterHeader) return null;
    const trimmed = String(retryAfterHeader).trim();
    if (!trimmed) return null;

    const seconds = Number(trimmed);
    if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(Math.max(Math.round(seconds * 1000), 100), MAX_RETRY_AFTER_MS);
    }

    const parsedDate = Date.parse(trimmed);
    if (!Number.isNaN(parsedDate)) {
        const delta = parsedDate - Date.now();
        if (delta > 0) {
            return Math.min(Math.max(delta, 100), MAX_RETRY_AFTER_MS);
        }
    }

    return null;
};

const extractHeadersEntries = (headers) => {
    if (!headers) return [];
    if (typeof headers.entries === 'function') {
        return Array.from(headers.entries());
    }
    if (Array.isArray(headers)) {
        return headers;
    }
    if (typeof headers === 'object') {
        return Object.entries(headers);
    }
    return [];
};

const getHeaderValue = (headers, name) => {
    if (!headers) return null;
    if (typeof headers.get === 'function') {
        return headers.get(name);
    }
    const lower = name.toLowerCase();
    for (const [key, value] of extractHeadersEntries(headers)) {
        if (String(key).toLowerCase() === lower) {
            return value;
        }
    }
    return null;
};

const createReplayableResponse = ({ status, statusText, headersEntries, bodyText }) => {
    if (typeof Response === 'function') {
        return new Response(bodyText, {
            status,
            statusText,
            headers: headersEntries,
        });
    }

    const headerMap = new Map(
        headersEntries.map(([k, v]) => [String(k).toLowerCase(), String(v)]),
    );

    const responseObj = {
        ok: status >= 200 && status < 300,
        status,
        statusText,
        headers: {
            get: (key) => headerMap.get(String(key).toLowerCase()) ?? null,
            entries: () => headerMap.entries(),
        },
        text: async () => bodyText,
        json: async () => JSON.parse(bodyText),
        clone: () => createReplayableResponse({ status, statusText, headersEntries, bodyText }),
    };

    return responseObj;
};

export const createHygraphFetch = ({
    fetchImpl,
    maxConcurrency = DEFAULT_MAX_CONCURRENT_REQUESTS,
    maxRetries = DEFAULT_MAX_RETRIES,
    baseBackoffMs = DEFAULT_BASE_BACKOFF_MS,
    sleep = defaultSleep,
    random = Math.random,
    isBuildPhase = () => process.env.NEXT_PHASE === 'phase-production-build',
} = {}) => {
    let activeRequests = 0;
    const waitQueue = [];
    const buildCache = new Map();

    const acquireSlot = () => {
        if (activeRequests < maxConcurrency) {
            activeRequests += 1;
            return Promise.resolve();
        }
        return new Promise((resolve) => {
            waitQueue.push(resolve);
        });
    };

    const releaseSlot = () => {
        const next = waitQueue.shift();
        if (next) {
            next();
        } else {
            activeRequests = Math.max(0, activeRequests - 1);
        }
    };

    const executeWithRetry = async (url, options) => {
        const runtimeFetch = fetchImpl || globalThis.fetch;
        if (typeof runtimeFetch !== 'function') {
            throw new Error('Fetch implementation is not available for Hygraph requests');
        }

        await acquireSlot();
        try {
            for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
                let response;
                try {
                    response = await runtimeFetch(url, options);
                } catch (error) {
                    if (options?.signal?.aborted || attempt >= maxRetries) {
                        throw error;
                    }
                    const jitter = Math.floor(random() * 250);
                    await sleep(baseBackoffMs * (2 ** attempt) + jitter);
                    continue;
                }

                if (!RETRYABLE_HTTP_STATUSES.has(response.status) || attempt >= maxRetries) {
                    return response;
                }

                try {
                    if (response.body && typeof response.body.cancel === 'function') {
                        await response.body.cancel();
                    }
                } catch {
                    // Ignore stream cancellation errors before retry.
                }

                const retryAfterMs = parseRetryAfterMs(getHeaderValue(response.headers, 'retry-after'));
                const jitter = Math.floor(random() * 250);
                const delayMs = retryAfterMs !== null
                    ? retryAfterMs
                    : baseBackoffMs * (2 ** attempt) + jitter;

                await sleep(delayMs);
            }
        } finally {
            releaseSlot();
        }
    };

    return async (url, options = {}) => {
        const canUseBuildCache = Boolean(
            isBuildPhase()
            && (!options?.body || typeof options.body === 'string'),
        );

        if (!canUseBuildCache) {
            return executeWithRetry(url, options);
        }

        const cacheKey = `${String(url)}::${typeof options?.body === 'string' ? options.body : ''}`;
        if (!buildCache.has(cacheKey)) {
            const pendingSnapshot = (async () => {
                const response = await executeWithRetry(url, options);
                const bodyText = typeof response.text === 'function'
                    ? await response.text()
                    : JSON.stringify(await response.json());
                const snapshot = {
                    status: response.status,
                    statusText: response.statusText || '',
                    headersEntries: extractHeadersEntries(response.headers),
                    bodyText,
                };

                let hasGraphQLErrors = false;
                if (snapshot.status === 200) {
                    try {
                        const parsed = JSON.parse(bodyText);
                        hasGraphQLErrors = Array.isArray(parsed?.errors) && parsed.errors.length > 0;
                    } catch {
                        // Keep non-JSON 200 responses replayable as-is.
                    }
                }

                if (snapshot.status !== 200 || hasGraphQLErrors) {
                    buildCache.delete(cacheKey);
                }

                return snapshot;
            })().catch((error) => {
                buildCache.delete(cacheKey);
                throw error;
            });

            buildCache.set(cacheKey, pendingSnapshot);
        }

        const snapshot = await buildCache.get(cacheKey);
        return createReplayableResponse(snapshot);
    };
};

export const hygraphFetch = createHygraphFetch();

const GET_SEARCH_INDEX_QUERY = gql`
    query GetSearchIndex($first: Int = 100, $after: String) {
        postsConnection(first: $first, after: $after, orderBy: createdAt_DESC) {
            pageInfo {
                hasNextPage
                endCursor
            }
            edges {
                node {
                    slug
                    title
                    excerpt
                    createdAt
                    categories {
                        name
                        slug
                    }
                    localizations(locales: [en], includeCurrent: false) {
                        locale
                        title
                        excerpt
                    }
                }
            }
        }
    }
`;

const GET_FEED_POSTS_QUERY = gql`
    query GetFeedPosts($first: Int = 100, $after: String) {
        postsConnection(first: $first, after: $after, orderBy: createdAt_DESC) {
            pageInfo {
                hasNextPage
                endCursor
            }
            edges {
                node {
                    slug
                    title
                    excerpt
                    createdAt
                    updatedAt
                    author {
                        name
                    }
                    categories {
                        name
                        slug
                    }
                    localizations(includeCurrent: false) {
                        locale
                        title
                        excerpt
                    }
                }
            }
        }
    }
`;

const GET_SERIES_POSTS_QUERY = gql`
    query GetSeriesPosts($first: Int = 100, $after: String) {
        postsConnection(first: $first, after: $after, orderBy: createdAt_ASC) {
            pageInfo {
                hasNextPage
                endCursor
            }
            edges {
                node {
                    slug
                    title
                    createdAt
                    localizations(includeCurrent: false) {
                        locale
                        title
                    }
                }
            }
        }
    }
`;

const client = new ApolloClient({
    ssrMode: typeof window === 'undefined',
    link: new HttpLink({
        uri: process.env.NEXT_PUBLIC_GRAPHCMS_ENDPOINT,
        fetch: hygraphFetch,
    }),
    cache: new InMemoryCache(),
    defaultOptions: {
        query: {
            fetchPolicy: 'no-cache',
        },
    },
    connectToDevTools: process.env.NODE_ENV !== 'production',
});

const fetchPaginatedPostsConnection = async (query) => {
    const allPosts = [];
    let after = null;
    let hasNextPage = true;
    let page = 0;

    while (hasNextPage && page < MAX_PAGINATION_PAGES) {
        const { data } = await client.query({
            query,
            variables: { first: POSTS_PAGE_SIZE, after },
        });

        const connection = data?.postsConnection;
        if (!connection) {
            if (Array.isArray(data?.posts)) {
                return data.posts;
            }
            break;
        }

        const edges = connection.edges || [];
        for (const edge of edges) {
            if (edge?.node) {
                allPosts.push(edge.node);
            }
        }

        const nextCursor = connection.pageInfo?.endCursor || null;
        hasNextPage = Boolean(
            connection.pageInfo?.hasNextPage && nextCursor && nextCursor !== after
        );
        after = nextCursor;
        page += 1;
    }

    return allPosts;
};

const fetchAllPostsPaginated = async () => fetchPaginatedPostsConnection(GET_POSTS_QUERY);

export const getPosts = async () => fetchAllPostsPaginated();

export const getSearchIndexData = async () => fetchPaginatedPostsConnection(GET_SEARCH_INDEX_QUERY);

export const getFeedPosts = async () => fetchPaginatedPostsConnection(GET_FEED_POSTS_QUERY);

export const getSeriesPosts = async () => fetchPaginatedPostsConnection(GET_SERIES_POSTS_QUERY);

export const getSitemapData = async () => {
    const [posts, metaResult] = await Promise.all([
        fetchAllPostsPaginated(),
        client.query({ query: GET_SITEMAP_META_QUERY }),
    ]);

    return {
        posts,
        categories: metaResult?.data?.categories || [],
        conferences: metaResult?.data?.conferences || [],
    };
};

export const getPostsPerPage = async (pageNumber) => {
    const first = parseInt(process.env.POSTS_PER_PAGE, 10) || 4;
    const skip = (pageNumber - 1) * first;

    const { data } = await client.query({
        query: GET_POSTS_PER_PAGE_QUERY,
        variables: { first, skip },
    });
    return data.postsConnection.edges;
};

export const getCategories = async () => {
    const { data } = await client.query({ query: GET_CATEGORIES_QUERY });
    const categories = data?.categories || [];
    const posts = data?.posts || [];

    return categories.map((category) => ({
        ...category,
        count: posts.filter((post) =>
            (post.categories || []).some((cat) => cat.slug === category.slug)
        ).length,
    }));
};

export const getPostDetails = async (slug, locale = 'es') => {
    // Request the chosen locale, falling back to 'es' for any field without a
    // localization (same pattern as getSite). 'es' alone keeps the default behavior.
    const locales = locale === 'es' ? ['es'] : [locale, 'es'];

    const { data } = await client.query({
        query: GET_POST_DETAILS_QUERY,
        variables: { slug, locales },
    });
    if (!data.post) return null; // keep null → 404 contract (SPEC-404-handling.md)
    // Expose which other locales the post is translated into so the UI can show a
    // language toggle only when the target locale genuinely exists (ES fallback
    // would otherwise serve Spanish under an English URL).
    return {
        ...data.post,
        availableLocales: (data.post.localizations || []).map((l) => l.locale),
    };
};

export const getSimilarPosts = async (categories, slug) => {
    const { data } = await client.query({
        query: GET_SIMILAR_POSTS_QUERY,
        variables: { categories, slug },
    });
    return data.posts;
};

export const getAdjacentPosts = async (createdAt, slug) => {
    const { data } = await client.query({
        query: GET_ADJACENT_POSTS_QUERY,
        variables: { createdAt, slug },
    });
    return { next: data.next[0], previous: data.previous[0] };
};

export const getCategoryPost = async (slug) => {
    const { data } = await client.query({
        query: GET_CATEGORY_POST_QUERY,
        variables: { slug },
    });
    return data.postsConnection.edges;
};

// Like getCategoryPost, but also returns the category record so callers can tell
// "unknown category" (category === null => 404) apart from "known category, zero
// posts" (category set, empty posts => 200 empty state). Same single query.
export const getCategoryPageData = async (slug) => {
    const { data } = await client.query({
        query: GET_CATEGORY_POST_QUERY,
        variables: { slug },
    });
    return {
        category: data?.category || null,
        posts: data?.postsConnection?.edges || [],
    };
};

export const getFeaturedPosts = async () => {
    const { data } = await client.query({ query: GET_FEATURED_POSTS_QUERY });
    return data.posts;
};

export const getComments = async (slug) => {
    if (!slug || typeof slug !== 'string') {
        return [];
    }

    try {
        const result = await fetch(`/api/comments?slug=${encodeURIComponent(slug)}`);
        if (!result || !result.ok) {
            return [];
        }
        const data = await result.json();
        return Array.isArray(data?.comments) ? data.comments : [];
    } catch {
        return [];
    }
};

export const getRecentPosts = async () => {
    const { data } = await client.query({ query: GET_RECENT_POSTS_QUERY });
    return data.posts;
};

export const getSite = async (locale = 'es') => {
    const locales = locale === 'es' ? ['es'] : [locale, 'es'];

    const { data } = await client.query({
        query: GET_SITE_QUERY,
        variables: { locales },
    });
    return data.site;
};

export const submitComment = async (obj) => {
    const result = await fetch('/api/comments', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(obj),
    });

    let data = {};
    try {
        data = await result.json();
    } catch {
        data = {};
    }

    return {
        ...data,
        ok: Boolean(result.ok),
        status: result.status,
        ...(!result.ok && !data?.error ? { error: 'Failed to submit comment' } : {}),
    };
};

export const getConferenceDetails = async (slug) => {
    const { data } = await client.query({
        query: GET_CONFERENCE_QUERY,
        variables: { slug },
    });
    return data.conference;
};

export const submitConferenceFeedback = async (obj) => {
    const result = await fetch('/api/conferenceFeedback', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(obj),
    });

    return result.json();
};
