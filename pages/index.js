import React from 'react';
import Link from 'next/link';
import Head from 'next/head';
import { NextSeo } from 'next-seo';
import FeaturedPosts from '../sections/FeaturedPosts';
import PostCard from '../components/PostCard';
import Categories from '../components/Categories';
import PostWidget from '../components/PostWidget';
import SiteWidget from '../components/SiteWidget';
import AdWidget from '../components/AdWidget';
import {
  getPostsPerPage,
  getSite,
  getCategories,
  getFeaturedPosts,
  getRecentPosts,
} from '../services';

const SITE_URL = 'https://www.sebastian-gomez.com';

export default function Home({
  posts = [],
  site = {},
  categories,
  featuredPosts,
  recentPosts,
}) {
  const title = 'Sebastian Gomez | Blog de Desarrollo Web, IA e Ingeniería de Software';
  const description =
    site?.description ||
    'Blog técnico de Sebastian Gomez sobre Desarrollo Web, Inteligencia Artificial, JavaScript, Next.js e Ingeniería de Software.';

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: 'Sebastian Gomez',
    description,
    inLanguage: ['es', 'en'],
    publisher: {
      '@id': `${SITE_URL}/#person`,
    },
  };

  const personJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${SITE_URL}/#person`,
    name: 'Sebastian Gomez',
    url: `${SITE_URL}/about`,
    ...(site?.image?.url ? { image: site.image.url } : {}),
    jobTitle: 'Engineering Manager & Google Developer Expert in Web Technologies',
    worksFor: {
      '@type': 'Organization',
      name: 'Twilio',
    },
    alumniOf: {
      '@type': 'CollegeOrUniversity',
      name: 'Universidad Nacional de Colombia',
    },
    description:
      'Sebastian Gomez: Engineering Manager en Twilio, Google Developer Expert en Web Technologies y MSc en Ingeniería de Sistemas. Autor del blog técnico sobre Desarrollo Web e Inteligencia Artificial.',
    knowsAbout: [
      'Web Technologies',
      'Artificial Intelligence',
      'JavaScript',
      'Next.js',
      'Systems Engineering',
      'Engineering Management',
    ],
    sameAs: [
      'https://twitter.com/sebasgojs',
      'https://www.linkedin.com/in/sebastian-gomez-frontend/',
      'https://github.com/seagomezar',
      'https://developers.google.com/profile/u/sebastian-gomez',
    ],
  };

  return (
    <div className="container mx-auto sm:px-4 md:px-10 mb-8">
      <NextSeo
        title={title}
        description={description}
        canonical={`${SITE_URL}/`}
        openGraph={{
          title,
          description,
          url: `${SITE_URL}/`,
          type: 'website',
          locale: 'es_ES',
          ...(site?.image?.url
            ? {
                images: [
                  {
                    url: site.image.url,
                    alt: 'Sebastian Gomez',
                  },
                ],
              }
            : {}),
        }}
      />
      <Head>
        <script
          type="application/ld+json"
          key="jsonld-website"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(websiteJsonLd).replace(/</g, '\\u003c'),
          }}
        />
        <script
          type="application/ld+json"
          key="jsonld-person"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(personJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      </Head>
      <h1 className="text-2xl sm:text-3xl font-bold text-white mb-6">
        Blog de Desarrollo Web, Inteligencia Artificial e Ingeniería de Software
      </h1>
      <FeaturedPosts featuredPosts={featuredPosts} />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-8 col-span-1">
          {posts.map((post, index) => (
            <PostCard key={post.node?.slug || index} post={post.node} />
          ))}
          {posts.length > 0 && (
            <div className="text-center">
              <Link href="/posts/page/2">
                <span className="transition duration-500 ease transform hover:-translate-y-1 inline-block bg-pink-600 text-lg font-medium rounded-full text-white px-4 py-3 cursor-pointer border-blue-400 border-r">
                  Cargar Más ...
                </span>
              </Link>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 col-span-1">
          <div className="lg:sticky relative top-8">
            <SiteWidget site={site} />
            <AdWidget />
            <PostWidget
              categories={undefined}
              slug={undefined}
              recentPosts={recentPosts}
            />
            <Categories categories={categories} />
          </div>
        </div>
      </div>
    </div>
  );
}

export async function getStaticProps({ locale = 'es' } = {}) {
  const [posts, site, categories, featuredPosts, recentPosts] = await Promise.all([
    getPostsPerPage(1),
    getSite(locale),
    getCategories(),
    getFeaturedPosts(),
    getRecentPosts(),
  ]);

  const slimSite = site
    ? {
        ...(site.name !== undefined ? { name: site.name } : {}),
        ...(site.description !== undefined ? { description: site.description } : {}),
        ...(site.image !== undefined ? { image: site.image } : {}),
      }
    : {};

  return {
    props: {
      posts: posts || [],
      site: slimSite,
      categories: categories || [],
      featuredPosts: featuredPosts || [],
      recentPosts: recentPosts || [],
    },
    revalidate: 3600,
  };
}
