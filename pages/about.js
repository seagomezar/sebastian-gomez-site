import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Head from 'next/head';
import { NextSeo } from 'next-seo';
import { Categories, PostWidget, AdWidget } from '../components';
import { getSite, getCategories, getRecentPosts } from '../services';
import getContentFragment from '../services/parsing';
import * as ga from '../lib/analytics';

const SITE_URL = 'https://www.sebastian-gomez.com';
const LINKEDIN_URL = 'https://www.linkedin.com/in/sebastian-gomez-frontend/';

export default function About({ site, locale = 'es', categories, recentPosts }) {
  const isEnglish = locale === 'en';
  const targetLocale = isEnglish ? 'es' : 'en';
  const canonicalUrl = isEnglish ? `${SITE_URL}/en/about` : `${SITE_URL}/about`;
  const title = isEnglish
    ? 'About Sebastian Gomez | Google Developer Expert in Web Technologies'
    : 'About Sebastian Gomez | Sobre Sebastián Gómez';
  const description = isEnglish
    ? 'About Sebastian Gomez: Engineering Manager at Twilio, Google Developer Expert in Web Technologies, and MSc in Systems Engineering. Speaker and author.'
    : 'Conoce a Sebastián Gómez: Engineering Manager en Twilio, Google Developer Expert en Web Technologies y MSc en Ingeniería de Sistemas. Speaker y autor.';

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
    jobTitle: 'Engineering Manager & Google Developer Expert in Web Technologies',
    worksFor: {
      '@type': 'Organization',
      name: 'Twilio',
    },
    alumniOf: {
      '@type': 'CollegeOrUniversity',
      name: 'Universidad Nacional de Colombia',
    },
    description,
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

  const handleContactCta = (target) => {
    ga.event({
      action: 'contact_cta_click',
      category: 'conversion',
      label: `about_${target}`,
    });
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

          <section
            aria-label={isEnglish ? 'Collaboration and speaking inquiries' : 'Colaboración y charlas'}
            className="bg-white shadow-lg rounded-lg p-6 lg:p-8 mb-8 border-t-4 border-pink-600"
          >
            <h2 className="text-2xl font-bold text-gray-900 mb-3">
              {isEnglish
                ? 'Would you like to invite me as a speaker or collaborate on an AI or Web Architecture project?'
                : '¿Te gustaría invitarme como speaker o colaborar en un proyecto de IA / Arquitectura Web?'}
            </h2>
            <p className="text-gray-600 mb-6 leading-relaxed">
              {isEnglish
                ? 'Available for technical keynotes, workshops, mentoring, and advisory on modern frontend architecture and applied AI.'
                : 'Disponible para keynotes, workshops técnicos, mentoría y consultoría en arquitectura frontend e inteligencia artificial aplicada.'}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleContactCta('linkedin')}
                className="inline-flex items-center justify-center rounded-full bg-pink-600 hover:bg-pink-700 px-6 py-3 text-sm sm:text-base font-semibold text-white transition shadow-sm"
              >
                {isEnglish ? 'Connect on LinkedIn' : 'Contactar en LinkedIn'}
              </a>
              <Link
                href="/talks"
                onClick={() => handleContactCta('talks')}
                className="inline-flex items-center justify-center rounded-full border-2 border-pink-600 text-pink-600 hover:bg-pink-50 px-6 py-2.5 text-sm sm:text-base font-semibold transition"
              >
                {isEnglish ? 'View Talks' : 'Ver Conferencias'}
              </Link>
              <Link
                href="/portafolio"
                onClick={() => handleContactCta('portfolio')}
                className="inline-flex items-center justify-center rounded-full border border-gray-300 text-gray-700 hover:border-pink-600 hover:text-pink-600 px-5 py-2.5 text-sm sm:text-base font-medium transition"
              >
                {isEnglish ? 'Explore Portfolio' : 'Ver Portafolio'}
              </Link>
            </div>
          </section>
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
