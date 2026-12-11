import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Head from 'next/head';
import { NextSeo } from 'next-seo';
import { Categories, PostWidget, AdWidget } from '../components';
import { getSite, getCategories, getRecentPosts } from '../services';
import getContentFragment from '../services/parsing';

const SITE_URL = 'https://www.sebastian-gomez.com';

export default function About({ site, locale = 'es', categories, recentPosts }) {
  const isEnglish = locale === 'en';
  const targetLocale = isEnglish ? 'es' : 'en';
  const canonicalUrl = isEnglish ? `${SITE_URL}/en/about` : `${SITE_URL}/about`;
  const title = isEnglish
    ? 'About Sebastian Gomez | Google Developer Expert in Web Technologies'
    : 'About Sebastian Gomez | Sobre Sebastián Gómez';
  const description = isEnglish
    ? 'About Sebastian Gomez — Google Developer Expert (GDE) in Web Technologies, Twilio, MSc. Speaker, author, and software engineer.'
    : 'Conoce a Sebastián Gómez — Google Developer Expert (GDE) en Web Technologies, Twilio, MSc. Speaker, autor e ingeniero de software.';

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: 'Sebastian Gomez',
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
    jobTitle: 'Google Developer Expert in Web Technologies',
    worksFor: {
      '@type': 'Organization',
      name: 'Twilio',
    },
    description,
    knowsAbout: [
      'Web Technologies',
      'Artificial Intelligence',
      'JavaScript',
      'Next.js',
      'Software Engineering',
    ],
    sameAs: [
      'https://twitter.com/sebasgojs',
      'https://www.linkedin.com/in/sebastian-gomez-frontend/',
      'https://github.com/seagomezar',
    ],
  };

  return (
    <div className="container mx-auto px-10 mb-8">
      <NextSeo
        title={title}
        description={description}
        canonical={canonicalUrl}
        languageAlternates={[
          { hrefLang: 'es', href: `${SITE_URL}/about` },
          { hrefLang: 'en', href: `${SITE_URL}/en/about` },
          { hrefLang: 'x-default', href: `${SITE_URL}/about` },
        ]}
        openGraph={{
          title,
          description,
          url: canonicalUrl,
          type: 'profile',
          locale: isEnglish ? 'en_US' : 'es_ES',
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="col-span-1 lg:col-span-8">
          <div className="float-right">
            <Link
              href="/about"
              locale={targetLocale}
              aria-label={isEnglish ? 'Cambiar a Español' : 'Switch to English'}
            >
              <Image
                unoptimized
                alt={isEnglish ? 'Español' : 'English'}
                height={32}
                width={32}
                className="align-middle rounded-full"
                src={isEnglish ? '/es.jpg' : '/en.png'}
              />
            </Link>
          </div>
          <div className="bg-white shadow-lg rounded-lg lg:p-8 pb-12 mb-8">
            <div className="px-4 lg:px-0 text-justify">
              <h1 className="text-3xl font-bold mb-6 pt-4 lg:pt-0 text-gray-900">
                {isEnglish ? 'About Sebastian Gomez' : 'Sobre Sebastián Gómez'}
              </h1>
              {(site?.about?.raw?.children || []).map((typeObj, index) => {
                const children = (typeObj.children || []).map(
                  (item, itemindex) =>
                    getContentFragment(
                      itemindex,
                      item.text,
                      item,
                      item.type
                    )
                );

                return getContentFragment(
                  index,
                  children,
                  typeObj,
                  typeObj.type
                );
              })}
            </div>
          </div>
        </div>
        <div className="col-span-1 lg:col-span-4">
          <div className="relative lg:sticky top-8">
            <AdWidget />
            <Categories categories={categories} />
            <PostWidget recentPosts={recentPosts} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ISR (24h)
export async function getStaticProps({ locale = 'es' } = {}) {
  const [site, categories, recentPosts] = await Promise.all([
    getSite(locale),
    getCategories(),
    getRecentPosts(),
  ]);

  const slimSite = site
    ? {
        ...(site.name !== undefined ? { name: site.name } : {}),
        ...(site.description !== undefined ? { description: site.description } : {}),
        ...(site.image !== undefined ? { image: site.image } : {}),
        ...(site.about !== undefined ? { about: site.about } : {}),
      }
    : null;

  return {
    props: {
      site: slimSite,
      locale,
      categories: categories || [],
      recentPosts: recentPosts || [],
    },
    revalidate: 86400,
  };
}
