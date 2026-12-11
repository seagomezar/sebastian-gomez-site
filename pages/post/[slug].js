import Head from 'next/head';
import { useRouter } from 'next/router';

import { NextSeo } from 'next-seo';
import PostDetail from '../../components/PostDetail';
import Categories from '../../components/Categories';
import PostWidget from '../../components/PostWidget';
import Author from '../../components/Author';
import Comments from '../../components/Comments';
import CommentsForm from '../../components/CommentsForm';
import Loader from '../../components/Loader';
import AdWidget from '../../components/AdWidget';
import PostLanguageToggle from '../../components/PostLanguageToggle';
import {
  getPostDetails,
  getCategories,
  getSimilarPosts,
  getSeriesPosts,
} from '../../services';
import { getSeriesForPost, matchSeriesForSlug } from '../../lib/series';
import AdjacentPosts from '../../sections/AdjacentPosts';

const SITE_URL = 'https://www.sebastian-gomez.com';
const REVALIDATE_SECONDS = 3600;
const SUPPORTED_LOCALES = ['es', 'en'];

const AUTHOR_SAME_AS = [
  'https://github.com/seagomezar',
  'https://www.linkedin.com/in/sebastian-gomez-frontend/',
  'https://twitter.com/sebasgojs',
  'https://developers.google.com/profile/u/sebastian-gomez',
];

const META_DESCRIPTION_MAX_LENGTH = 155;

export function truncateMetaDescription(text, maxLength = META_DESCRIPTION_MAX_LENGTH) {
  if (typeof text !== 'string') {
    return '';
  }

  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }

  const ellipsis = '...';
  const budget = Math.max(0, maxLength - ellipsis.length);
  const sliced = normalized.slice(0, budget);
  const lastSpace = sliced.lastIndexOf(' ');
  const boundary = lastSpace > 0 ? sliced.slice(0, lastSpace) : sliced;
  const cleaned = boundary.replace(/[\s,.;:!?-]+$/, '') || sliced.trim();

  return `${cleaned}${ellipsis}`;
}

function serializeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function PostDetails({
  post,
  locale = 'es',
  navCategories,
  relatedPosts,
  seriesData = null,
}) {
  const router = useRouter();

  if (router.isFallback) {
    return <Loader />;
  }

  const esUrl = `${SITE_URL}/post/${post.slug}`;
  const enUrl = `${SITE_URL}/en/post/${post.slug}`;
  const canonicalUrl = locale === 'en' ? enUrl : esUrl;
  const ogLocale = locale === 'en' ? 'en_US' : 'es_CO';

  // The post has both locales if we're on the EN view (ES-only posts redirect
  // to ES in getStaticProps), or EN is listed as an alternate of the ES view.
  const hasEnglish = locale === 'en' || Boolean(post.availableLocales?.includes('en'));
  const categories = post.categories || [];
  const primaryCategory = categories[0];

  const seoTitle = post.metaTitle?.trim() || post.title;
  const seoDescription =
    post.metaDescription?.trim() || truncateMetaDescription(post.excerpt, META_DESCRIPTION_MAX_LENGTH);
  const modifiedDate = post.lastReviewedAt || post.updatedAt || post.createdAt;

  const blogPostingJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: seoDescription,
    ...(post.featuredImage?.url ? { image: [post.featuredImage.url] } : {}),
    datePublished: post.createdAt,
    dateModified: modifiedDate,
    inLanguage: locale === 'en' ? 'en' : 'es',
    author: {
      '@type': 'Person',
      name: post.author?.name || 'Sebastian Gomez',
      url: `${SITE_URL}/about`,
      jobTitle: 'Engineering Manager & Google Developer Expert in Web Technologies',
      worksFor: {
        '@type': 'Organization',
        name: 'Twilio',
      },
      alumniOf: {
        '@type': 'CollegeOrUniversity',
        name: 'Universidad Nacional de Colombia',
      },
      sameAs: AUTHOR_SAME_AS,
    },
    publisher: {
      '@type': 'Person',
      name: 'Sebastian Gomez',
      url: SITE_URL,
      ...(post.author?.photo?.url
        ? {
            logo: {
              '@type': 'ImageObject',
              url: post.author.photo.url,
            },
          }
        : {}),
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    ...(primaryCategory ? { articleSection: primaryCategory.name } : {}),
  };

  const breadcrumbItems = [
    {
      '@type': 'ListItem',
      position: 1,
      name: locale === 'en' ? 'Home' : 'Inicio',
      item: `${SITE_URL}/`,
    },
    ...(primaryCategory
      ? [
          {
            '@type': 'ListItem',
            position: 2,
            name: primaryCategory.name,
            item: `${SITE_URL}/category/${primaryCategory.slug}`,
          },
        ]
      : []),
    {
      '@type': 'ListItem',
      position: primaryCategory ? 3 : 2,
      name: post.title,
      item: canonicalUrl,
    },
  ];

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems,
  };

  return (
    <div className="container mx-auto md:px-10 mb-8">
      <NextSeo
        title={seoTitle}
        description={seoDescription}
        canonical={canonicalUrl}
        languageAlternates={
          hasEnglish
            ? [
                { hrefLang: 'es', href: esUrl },
                { hrefLang: 'en', href: enUrl },
                { hrefLang: 'x-default', href: esUrl },
              ]
            : undefined
        }
        openGraph={{
          title: seoTitle,
          description: seoDescription,
          url: canonicalUrl,
          locale: ogLocale,
          type: 'article',
          article: {
            publishedTime: post.createdAt,
            modifiedTime: modifiedDate,
            authors: post.author?.name ? [post.author.name] : [],
            tags: categories.map((cat) => cat.name),
          },
          images: post.featuredImage?.url
            ? [
                {
                  url: post.featuredImage.url,
                  width: 800,
                  height: 600,
                  alt: post.title,
                },
              ]
            : [],
        }}
      />
      <Head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(blogPostingJsonLd),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(breadcrumbJsonLd),
          }}
        />
      </Head>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="col-span-1 lg:col-span-8">
          <PostLanguageToggle
            slug={post.slug}
            locale={locale}
            availableLocales={post.availableLocales}
          />
          <PostDetail post={post} locale={locale} series={seriesData} />
          <Author author={post.author} />
          <AdjacentPosts
            slug={post.slug}
            createdAt={post.createdAt}
          />
          <CommentsForm slug={post.slug} />
          <Comments slug={post.slug} locale={locale} />
        </div>
        <div className="col-span-1 lg:col-span-4">
          <div className="relative lg:sticky top-8">
            <AdWidget />
            <PostWidget
              slug={post.slug}
              categories={categories.map((category) => category.slug)}
              relatedPosts={relatedPosts}
              locale={locale}
            />
            <Categories categories={navCategories} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default PostDetails;

// Generate post pages on-demand with ISR (fallback: 'blocking') to stay well
// within Vercel Hobby build/ISR-write budgets while serving cached HTML at the edge.
export async function getStaticPaths() {
  return {
    paths: [],
    fallback: 'blocking',
  };
}

export async function getStaticProps({ params, locale: rawLocale = 'es' }) {
  const locale = SUPPORTED_LOCALES.includes(rawLocale) ? rawLocale : 'es';
  const [data, navCategories] = await Promise.all([
    getPostDetails(params.slug, locale),
    getCategories(),
  ]);

  // A successful query with no record => the slug doesn't exist => 404 (cached for 1h).
  // A transport/CMS error throws above and surfaces as a genuine 500 (not masked).
  if (!data) {
    return { notFound: true, revalidate: REVALIDATE_SECONDS };
  }

  // When requesting locale === 'en' with Hygraph fallback ['en', 'es'], Hygraph
  // returns 'es' in `localizations(includeCurrent: false)` ONLY when the 'en'
  // localization genuinely exists. If it's absent, Hygraph fell back to Spanish;
  // redirect 301 to the canonical ES URL so Google never indexes ES under /en/post/.
  const hasEnglishLocalization =
    Array.isArray(data.availableLocales) && data.availableLocales.includes('es');

  if (locale === 'en' && !hasEnglishLocalization) {
    return {
      redirect: {
        destination: `/post/${params.slug}`,
        statusCode: 301,
      },
      revalidate: REVALIDATE_SECONDS,
    };
  }

  const categorySlugs = (data.categories || []).map((category) => category.slug);
  const belongsToSeries = Boolean(matchSeriesForSlug(data.slug));

  const [relatedPosts, allSeriesPosts] = await Promise.all([
    categorySlugs.length
      ? Promise.resolve(getSimilarPosts(categorySlugs, data.slug)).then(
          (res) => res || []
        )
      : Promise.resolve([]),
    belongsToSeries && typeof getSeriesPosts === 'function'
      ? Promise.resolve(getSeriesPosts())
          .then((res) => (Array.isArray(res) ? res : []))
          .catch(() => [])
      : Promise.resolve([]),
  ]);

  const seriesData = belongsToSeries
    ? getSeriesForPost(data.slug, allSeriesPosts, locale)
    : null;

  return {
    props: {
      post: data,
      locale,
      navCategories: navCategories || [],
      relatedPosts,
      seriesData: seriesData || null,
    },
    revalidate: REVALIDATE_SECONDS,
  };
}
