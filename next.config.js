module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  compiler: {
    removeConsole: true,
  },
  i18n: {
    locales: ['en', 'es'],
    defaultLocale: 'es',
    // Prevent automatic 307 redirects of English-browser visitors from `/` to `/en`.
    localeDetection: false,
  },
  async redirects() {
    return [
      // Legacy bilingual query-param post URLs -> native Next.js locale paths.
      // With Next.js i18n enabled (`defaultLocale: 'es'`), requests without a
      // locale prefix are internally prefixed with `/es` before matching
      // `locale: false` redirects, so `source` MUST include `/es` or `/:locale(es|en)`.
      // Note: Next.js/Vercel `redirects()` always preserves incoming query params
      // on the destination URL, so same-path rules (e.g. `/en/post/:slug?lang=...`
      // -> `/en/post/:slug` or `/es/post/:slug?lang=es` -> `/post/:slug`) would
      // trigger an infinite 301 loop without Edge Middleware. Cross-path redirects
      // below have zero loops, and clean `<link rel="canonical">` on
      // `pages/post/[slug].js` consolidates any lingering `?lang=` query strings
      // with zero Edge Middleware cost.
      {
        source: '/es/post/:slug',
        has: [{ type: 'query', key: 'lang', value: 'en' }],
        destination: '/en/post/:slug',
        locale: false,
        statusCode: 301,
      },
      {
        source: '/en/post/:slug',
        has: [{ type: 'query', key: 'lang', value: 'es' }],
        destination: '/post/:slug',
        locale: false,
        statusCode: 301,
      },

      // Double-prefixed /en/en/about duplicate observed in production & GSC.
      {
        source: '/en/en/about',
        destination: '/en/about',
        locale: false,
        statusCode: 301,
      },

      // Duplicate page-1 pagination URLs -> canonical root pages.
      {
        source: '/:locale(es|en)/posts/page/1',
        destination: '/',
        locale: false,
        statusCode: 301,
      },
      {
        source: '/:locale(es|en)/portafolio/page/1',
        destination: '/portafolio',
        locale: false,
        statusCode: 301,
      },

      // Confirmed slug typos from GSC 404/cannibalization audit.
      {
        source: '/post/adk-clase-1-cnstruye-tu-primer-agente-con-google-adk',
        destination: '/post/adk-clase-1-construye-tu-primer-agente-con-google-adk',
        statusCode: 301,
      },
      {
        source: '/post/introduccion-a-google-visio',
        destination: '/post/introduccion-a-google-vision-api',
        statusCode: 301,
      },

      // Broken internal ADK course links (`/category/inteligencia-artificial/adk-*`).
      {
        source: '/category/inteligencia-artificial/:slug(adk-.+)',
        destination: '/post/:slug',
        statusCode: 301,
      },

      // Legacy WordPress URLs observed in GSC 404 report (incl. #1 click post).
      {
        source: '/:locale(es|en)/desarrollo-web/como-crear-espectaculares-presentaciones-usando-html-y-css',
        destination: '/post/como-crear-espectaculares-presentaciones-usando-html-y-css',
        locale: false,
        statusCode: 301,
      },
      {
        source: '/:locale(es|en)/desarrollo-web/que-es-angularjs-parte-1',
        destination: '/category/desarrollo-frontend',
        locale: false,
        statusCode: 301,
      },
      {
        source: '/:locale(es|en)/desarrollo-web/como-consumir-apis-rest-usando-angularjs',
        destination: '/category/desarrollo-frontend',
        locale: false,
        statusCode: 301,
      },
      {
        source: '/:locale(es|en)/desarrollo-web',
        destination: '/category/desarrollo-frontend',
        locale: false,
        statusCode: 301,
      },
      {
        source: '/:locale(es|en)/creacion-ypersonalizacion-de-interfaces-graficas-usando-netbeans',
        destination: '/',
        locale: false,
        statusCode: 301,
      },
      {
        source: '/:locale(es|en)/desarrollo',
        destination: '/',
        locale: false,
        statusCode: 301,
      },

      // Consolidated / removed legacy categories from GSC 404 & coverage reports.
      // Always redirect to canonical Spanish category URLs (categories are ES-only).
      {
        source: '/:locale(es|en)/category/:legacy(react|react-native|css|angular)',
        destination: '/category/desarrollo-frontend',
        locale: false,
        statusCode: 301,
      },
      {
        source: '/:locale(es|en)/category/:legacy(firebase|management|big-data|spring-boot)',
        destination: '/category/backend-e-infraestructura',
        locale: false,
        statusCode: 301,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/search-index.json',
        destination: '/api/search-index',
      },
    ];
  },
  images: {
    // Custom loader resizes via Hygraph's CDN (graphassets.com), so Vercel's
    // Image Optimization is never invoked — zero transformation-quota usage.
    // Local/static assets are passed through untouched by the loader.
    loader: 'custom',
    loaderFile: './lib/imageLoader.js',
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.graphassets.com',
      },
      {
        protocol: 'https',
        hostname: '**.graphcms.com',
      },
    ],
  },
  webpack: (config) => {
    config.module.rules.push({
      test: /\.(graphql|gql)/,
      exclude: /node_modules/,
      loader: "graphql-tag/loader"
    });

    return config;
  }
};
