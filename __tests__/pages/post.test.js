// Unit-tests the post page's ISR getStaticPaths/getStaticProps, bilingual SEO,
// JSON-LD structured data, null-safety, and next.config.js redirect guardrails.
const mockNextSeo = jest.fn(() => null);
const capturedImages = [];
const capturedShareUrls = [];

jest.mock('next/router', () => ({
  useRouter: () => ({ isFallback: false }),
}));
jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }) => <>{children}</>,
}));
jest.mock('next/image', () => (props) => {
  capturedImages.push(props);
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={props.src} alt={props.alt} />;
});
jest.mock('next-share', () => {
  const makeBtn = () => ({ url, children }) => {
    capturedShareUrls.push(url);
    return <button data-url={url}>{children}</button>;
  };
  const icon = () => <span />;
  return {
    TwitterShareButton: makeBtn(),
    TwitterIcon: icon,
    FacebookShareButton: makeBtn(),
    FacebookIcon: icon,
    PinterestShareButton: makeBtn(),
    PinterestIcon: icon,
    RedditShareButton: makeBtn(),
    RedditIcon: icon,
    WhatsappShareButton: makeBtn(),
    WhatsappIcon: icon,
    LinkedinShareButton: makeBtn(),
    LinkedinIcon: icon,
  };
});
jest.mock('next-seo', () => ({
  NextSeo: (props) => mockNextSeo(props),
}));
jest.mock('../../components/PostDetail', () => ({ locale }) => (
  <article data-testid="post-detail" data-locale={locale} />
));
jest.mock('../../components/Author', () => () => <div data-testid="author" />);
jest.mock('../../components/Categories', () => ({ categories }) => (
  <div data-testid="categories" data-count={categories ? categories.length : -1} />
));
jest.mock('../../components/PostWidget', () => ({ relatedPosts }) => (
  <div data-testid="post-widget" data-count={relatedPosts ? relatedPosts.length : -1} />
));
jest.mock('../../components/Comments', () => () => <div />);
jest.mock('../../components/CommentsForm', () => () => <div />);
jest.mock('../../components/AdWidget', () => () => <div />);
jest.mock('../../components/Applause', () => () => <div />);
jest.mock('../../components/PostLanguageToggle', () => () => <div />);
jest.mock('../../sections/AdjacentPosts', () => () => <div />);
jest.mock('../../services', () => ({
  getPostDetails: jest.fn(),
  getCategories: jest.fn(),
  getSimilarPosts: jest.fn(),
}));

import { render, screen } from '@testing-library/react';
import { getPostDetails, getCategories, getSimilarPosts } from '../../services';
import PostDetails, { getStaticPaths, getStaticProps } from '../../pages/post/[slug]';
import nextConfig from '../../next.config';

describe('post/[slug] getStaticPaths & getStaticProps (ISR)', () => {
  beforeEach(() => {
    getPostDetails.mockReset();
    getCategories.mockReset();
    getSimilarPosts.mockReset();
    getCategories.mockResolvedValue([
      { name: 'Javascript', slug: 'javascript', count: 21 },
    ]);
    getSimilarPosts.mockResolvedValue([
      { slug: 'related-1', title: 'Related Post 1', createdAt: '2026-12-01T00:00:00Z' },
    ]);
  });

  it('uses on-demand ISR with fallback: blocking and empty paths', async () => {
    const result = await getStaticPaths();

    expect(result).toEqual({
      paths: [],
      fallback: 'blocking',
    });
  });

  it('returns notFound with revalidate: 3600 when the post does not exist', async () => {
    getPostDetails.mockResolvedValue(null);

    const result = await getStaticProps({ params: { slug: 'nope' }, locale: 'es' });

    expect(result).toEqual({ notFound: true, revalidate: 3600 });
  });

  it('returns the post, navCategories, and relatedPosts with revalidate: 3600 when found (default es locale)', async () => {
    const post = {
      slug: 'hello',
      title: 'Hola',
      availableLocales: ['en'],
      categories: [{ name: 'Javascript', slug: 'javascript' }],
    };
    getPostDetails.mockResolvedValue(post);

    const result = await getStaticProps({ params: { slug: 'hello' } });

    expect(result).toEqual({
      props: {
        post,
        locale: 'es',
        navCategories: [{ name: 'Javascript', slug: 'javascript', count: 21 }],
        relatedPosts: [
          { slug: 'related-1', title: 'Related Post 1', createdAt: '2026-12-01T00:00:00Z' },
        ],
      },
      revalidate: 3600,
    });
    expect(getPostDetails).toHaveBeenCalledWith('hello', 'es');
    expect(getCategories).toHaveBeenCalledTimes(1);
    expect(getSimilarPosts).toHaveBeenCalledWith(['javascript'], 'hello');
  });

  it('serves the English post when locale is en and English localization exists', async () => {
    // On the EN query, Hygraph returns 'es' in localizations(includeCurrent: false)
    // iff the 'en' localization genuinely exists.
    const post = { slug: 'hello', title: 'Hi', availableLocales: ['es'], categories: [] };
    getPostDetails.mockResolvedValue(post);

    const result = await getStaticProps({ params: { slug: 'hello' }, locale: 'en' });

    expect(result).toEqual({
      props: {
        post,
        locale: 'en',
        navCategories: [{ name: 'Javascript', slug: 'javascript', count: 21 }],
        relatedPosts: [],
      },
      revalidate: 3600,
    });
    expect(getPostDetails).toHaveBeenCalledWith('hello', 'en');
    expect(getSimilarPosts).not.toHaveBeenCalled();
  });

  it('301-redirects to the Spanish URL when locale is en but no English localization exists', async () => {
    // When EN does not exist, Hygraph falls back to ES and availableLocales is [].
    const post = { slug: 'solo-es', title: 'Solo Español', availableLocales: [] };
    getPostDetails.mockResolvedValue(post);

    const result = await getStaticProps({ params: { slug: 'solo-es' }, locale: 'en' });

    expect(result).toEqual({
      redirect: {
        destination: '/post/solo-es',
        statusCode: 301,
      },
      revalidate: 3600,
    });
  });

  it('falls back to es for an unsupported locale', async () => {
    const post = { slug: 'hello', title: 'Hola', availableLocales: [] };
    getPostDetails.mockResolvedValue(post);

    const result = await getStaticProps({ params: { slug: 'hello' }, locale: 'fr' });

    expect(result.props.locale).toBe('es');
    expect(getPostDetails).toHaveBeenCalledWith('hello', 'es');
  });
});

describe('PostDetails component SEO & JSON-LD', () => {
  beforeEach(() => mockNextSeo.mockClear());

  const basePost = {
    slug: 'streaming-abortcontroller-memoria-ia-navegador',
    title: 'Streaming cancelable',
    excerpt: 'Resumen del artículo',
    createdAt: '2026-12-01T16:24:21.898578+00:00',
    updatedAt: '2026-12-02T10:00:00.000000+00:00',
    author: {
      name: 'Sebastian Gomez',
      bio: 'GDE',
      photo: { url: 'https://cdn.example/a.png' },
    },
    categories: [{ name: 'Javascript', slug: 'javascript' }],
    availableLocales: ['en'],
    content: { raw: { children: [] } },
  };

  it('renders without throwing when featuredImage is null (e.g. asset not yet published)', () => {
    render(
      <PostDetails
        post={{ ...basePost, featuredImage: null }}
        locale="es"
        navCategories={[{ name: 'Javascript', slug: 'javascript', count: 21 }]}
        relatedPosts={[{ slug: 'r1', title: 'Related 1' }]}
      />,
    );

    expect(screen.getByTestId('post-detail')).toBeInTheDocument();
    expect(screen.getByTestId('categories')).toHaveAttribute('data-count', '1');
    expect(screen.getByTestId('post-widget')).toHaveAttribute('data-count', '1');
    expect(mockNextSeo).toHaveBeenCalledWith(
      expect.objectContaining({
        openGraph: expect.objectContaining({
          images: [],
        }),
      }),
    );
  });

  it('passes featuredImage url to NextSeo OpenGraph images when present', () => {
    const url = 'https://us-east-1.graphassets.com/env/cover-id';
    render(<PostDetails post={{ ...basePost, featuredImage: { url } }} locale="es" />);

    expect(mockNextSeo).toHaveBeenCalledWith(
      expect.objectContaining({
        openGraph: expect.objectContaining({
          images: [
            expect.objectContaining({
              url,
              alt: 'Streaming cancelable',
            }),
          ],
        }),
      }),
    );
  });

  it('emits clean canonical, es_CO locale, and /en/post/ hreflang alternates on ES view', () => {
    render(<PostDetails post={basePost} locale="es" />);

    const esUrl = `https://www.sebastian-gomez.com/post/${basePost.slug}`;
    const enUrl = `https://www.sebastian-gomez.com/en/post/${basePost.slug}`;

    expect(mockNextSeo).toHaveBeenCalledWith(
      expect.objectContaining({
        canonical: esUrl,
        languageAlternates: [
          { hrefLang: 'es', href: esUrl },
          { hrefLang: 'en', href: enUrl },
          { hrefLang: 'x-default', href: esUrl },
        ],
        openGraph: expect.objectContaining({
          url: esUrl,
          locale: 'es_CO',
        }),
      }),
    );
  });

  it('emits /en/post/ canonical, en_US locale, and reciprocal alternates on EN view', () => {
    render(
      <PostDetails
        post={{ ...basePost, availableLocales: ['es'] }}
        locale="en"
      />,
    );

    const esUrl = `https://www.sebastian-gomez.com/post/${basePost.slug}`;
    const enUrl = `https://www.sebastian-gomez.com/en/post/${basePost.slug}`;

    expect(mockNextSeo).toHaveBeenCalledWith(
      expect.objectContaining({
        canonical: enUrl,
        languageAlternates: [
          { hrefLang: 'es', href: esUrl },
          { hrefLang: 'en', href: enUrl },
          { hrefLang: 'x-default', href: esUrl },
        ],
        openGraph: expect.objectContaining({
          url: enUrl,
          locale: 'en_US',
        }),
      }),
    );
    expect(screen.getByTestId('post-detail')).toHaveAttribute('data-locale', 'en');
  });

  it('omits languageAlternates for Spanish-only posts', () => {
    render(
      <PostDetails
        post={{ ...basePost, availableLocales: [] }}
        locale="es"
      />,
    );

    expect(mockNextSeo).toHaveBeenCalledWith(
      expect.objectContaining({
        languageAlternates: undefined,
      }),
    );
  });

  it('renders valid BlogPosting and BreadcrumbList JSON-LD scripts', () => {
    const url = 'https://us-east-1.graphassets.com/env/cover-id';
    const { container } = render(
      <PostDetails post={{ ...basePost, featuredImage: { url } }} locale="es" />,
    );

    const scripts = Array.from(
      container.querySelectorAll('script[type="application/ld+json"]'),
    ).map((el) => JSON.parse(el.textContent));

    expect(scripts).toHaveLength(2);

    const blogPosting = scripts.find((s) => s['@type'] === 'BlogPosting');
    expect(blogPosting).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: basePost.title,
      description: basePost.excerpt,
      image: [url],
      datePublished: basePost.createdAt,
      dateModified: basePost.updatedAt,
      inLanguage: 'es',
      author: expect.objectContaining({
        '@type': 'Person',
        name: 'Sebastian Gomez',
        sameAs: expect.arrayContaining([
          'https://github.com/seagomezar',
          'https://www.linkedin.com/in/sebastian-gomez-frontend/',
          'https://twitter.com/sebasgojs',
        ]),
      }),
      publisher: expect.objectContaining({
        name: 'Sebastian Gomez',
        url: 'https://www.sebastian-gomez.com',
      }),
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': `https://www.sebastian-gomez.com/post/${basePost.slug}`,
      },
    });

    const breadcrumb = scripts.find((s) => s['@type'] === 'BreadcrumbList');
    expect(breadcrumb).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Inicio',
          item: 'https://www.sebastian-gomez.com/',
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Javascript',
          item: 'https://www.sebastian-gomez.com/category/javascript',
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: basePost.title,
          item: `https://www.sebastian-gomez.com/post/${basePost.slug}`,
        },
      ],
    });
  });
});

describe('next.config.js SEO & Vercel Hobby guardrails', () => {
  it('preserves custom Hygraph image loader and disables automatic localeDetection', () => {
    expect(nextConfig.images.loader).toBe('custom');
    expect(nextConfig.images.loaderFile).toBe('./lib/imageLoader.js');
    expect(nextConfig.i18n).toEqual({
      locales: ['en', 'es'],
      defaultLocale: 'es',
      localeDetection: false,
    });
  });

  it('defines 301 redirects for legacy ?lang=en, typos, WordPress URLs, ADK paths, and old categories without redirecting /education', async () => {
    const redirects = await nextConfig.redirects();

    expect(redirects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: '/es/post/:slug',
          has: [{ type: 'query', key: 'lang', value: 'en' }],
          destination: '/en/post/:slug',
          locale: false,
          statusCode: 301,
        }),
        expect.objectContaining({
          source: '/en/post/:slug',
          has: [{ type: 'query', key: 'lang', value: 'es' }],
          destination: '/post/:slug',
          locale: false,
          statusCode: 301,
        }),
        expect.objectContaining({
          source: '/post/adk-clase-1-cnstruye-tu-primer-agente-con-google-adk',
          destination: '/post/adk-clase-1-construye-tu-primer-agente-con-google-adk',
          statusCode: 301,
        }),
        expect.objectContaining({
          source: '/post/introduccion-a-google-visio',
          destination: '/post/introduccion-a-google-vision-api',
          statusCode: 301,
        }),
        expect.objectContaining({
          source: '/:locale(es|en)/desarrollo-web/como-crear-espectaculares-presentaciones-usando-html-y-css',
          destination: '/post/como-crear-espectaculares-presentaciones-usando-html-y-css',
          locale: false,
          statusCode: 301,
        }),
        expect.objectContaining({
          source: '/:locale(es|en)/category/:legacy(react|react-native|css|angular)',
          destination: '/category/desarrollo-frontend',
          locale: false,
          statusCode: 301,
        }),
      ]),
    );

    // /education must remain a clean 404 (not redirected).
    expect(redirects.some((r) => r.source.includes('/education'))).toBe(false);
  });
});

describe('Author, PostDetail, and SocialShare SEO/Image fixes', () => {
  const RealAuthor = jest.requireActual('../../components/Author').default;
  const RealSocialShare = jest.requireActual('../../components/SocialShare').default;
  const RealPostDetail = jest.requireActual('../../components/PostDetail').default;

  beforeEach(() => {
    capturedImages.length = 0;
    capturedShareUrls.length = 0;
  });

  it('Author renders optimized 100x100 avatar (no unoptimized) with sizes="100px"', () => {
    render(
      <RealAuthor
        author={{
          name: 'Sebastian Gomez',
          bio: 'Engineering Manager & GDE',
          photo: { url: 'https://us-east-1.graphassets.com/env/avatar' },
        }}
      />,
    );

    expect(capturedImages).toHaveLength(1);
    expect(capturedImages[0].unoptimized).toBeUndefined();
    expect(capturedImages[0].width).toBe(100);
    expect(capturedImages[0].height).toBe(100);
    expect(capturedImages[0].sizes).toBe('100px');
  });

  it('SocialShare uses canonical https://www.sebastian-gomez.com URLs for ES and EN', () => {
    const { rerender } = render(<RealSocialShare url="mi-post" locale="es" />);
    expect(capturedShareUrls).toHaveLength(6);
    expect(new Set(capturedShareUrls)).toEqual(
      new Set(['https://www.sebastian-gomez.com/post/mi-post']),
    );

    capturedShareUrls.length = 0;
    rerender(<RealSocialShare url="mi-post" locale="en" />);
    expect(new Set(capturedShareUrls)).toEqual(
      new Set(['https://www.sebastian-gomez.com/en/post/mi-post']),
    );
  });

  it('PostDetail sets priority+fill+sizes on hero, uses 32x32 avatar without layout="fill", and falls back from filename alt to post.title', () => {
    render(
      <RealPostDetail
        locale="es"
        post={{
          slug: 'test-post',
          title: 'Título Real del Post',
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-02T00:00:00Z',
          featuredImage: {
            url: 'https://us-east-1.graphassets.com/env/hero',
            alt: 'raw-filename.png',
          },
          author: {
            name: 'Sebastian Gomez',
            photo: { url: 'https://us-east-1.graphassets.com/env/avatar' },
          },
          content: { raw: { children: [] } },
        }}
      />,
    );

    const heroImg = capturedImages.find((img) => img.src.endsWith('/hero'));
    expect(heroImg).toMatchObject({
      alt: 'Título Real del Post',
      fill: true,
      priority: true,
      sizes: '(max-width: 1024px) 100vw, 768px',
    });
    expect(heroImg.layout).toBeUndefined();

    const avatarImg = capturedImages.find((img) => img.src.endsWith('/avatar'));
    expect(avatarImg).toMatchObject({
      alt: 'Sebastian Gomez',
      width: 32,
      height: 32,
      sizes: '32px',
    });
    expect(avatarImg.layout).toBeUndefined();
    expect(avatarImg.fill).toBeUndefined();

    // PostDetail forwards canonical share URL with locale to SocialShare
    expect(new Set(capturedShareUrls)).toEqual(
      new Set(['https://www.sebastian-gomez.com/post/test-post']),
    );
  });
});
