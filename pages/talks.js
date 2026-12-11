import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { NextSeo } from 'next-seo';
import { Categories, PostWidget, AdWidget } from '../components';
import { getSite, getCategories, getRecentPosts } from '../services';
import getContentFragment from '../services/parsing';
import * as ga from '../lib/analytics';

const SITE_URL = 'https://www.sebastian-gomez.com';
const LINKEDIN_URL = 'https://www.linkedin.com/in/sebastian-gomez-frontend/';

export default function Talks({ site, categories, recentPosts }) {
  const router = useRouter();
  const isEnglish = router?.locale === 'en';
  const title = 'Conferencias y Charlas | Sebastian Gomez';
  const description =
    'Historial de conferencias, charlas técnicas y workshops de Sebastian Gomez sobre Desarrollo Web, Inteligencia Artificial y JavaScript.';
  const canonicalUrl = `${SITE_URL}/talks`;

  const handleContactCta = (target) => {
    ga.event({
      action: 'contact_cta_click',
      category: 'conversion',
      label: `talks_${target}`,
    });
  };

  return (
    <div className="container mx-auto px-10 mb-8">
      <NextSeo
        title={title}
        description={description}
        canonical={canonicalUrl}
        openGraph={{
          title,
          description,
          url: canonicalUrl,
          type: 'website',
          locale: 'es_ES',
        }}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="col-span-1 lg:col-span-8">
          <div className="bg-white shadow-lg rounded-lg lg:p-8 pb-12 mb-8">
            <div className="px-4 lg:px-0 text-justify">
              <h1 className="text-3xl font-bold mb-6 pt-4 lg:pt-0 text-gray-900">
                Conferencias y Charlas Técnicas
              </h1>
              {(site?.talks?.raw?.children || []).map((typeObj, index) => {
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
            aria-label={isEnglish ? 'Speaker and consulting inquiries' : 'Invitaciones como speaker y colaboración'}
            className="bg-white shadow-lg rounded-lg p-6 lg:p-8 mb-8 border-t-4 border-pink-600"
          >
            <h2 className="text-2xl font-bold text-gray-900 mb-3">
              {isEnglish
                ? 'Would you like to invite me as a speaker or collaborate on an AI or Web Architecture project?'
                : '¿Te gustaría invitarme como speaker o colaborar en un proyecto de IA / Arquitectura Web?'}
            </h2>
            <p className="text-gray-600 mb-6 leading-relaxed">
              {isEnglish
                ? 'Let us bring practical talks, hands-on workshops, or technical advisory on Web Technologies and AI to your conference or engineering team.'
                : 'Lleva charlas técnicas, workshops prácticos o consultoría en Tecnologías Web e Inteligencia Artificial a tu conferencia, universidad o equipo de ingeniería.'}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleContactCta('linkedin')}
                className="inline-flex items-center justify-center rounded-full bg-pink-600 hover:bg-pink-700 px-6 py-3 text-sm sm:text-base font-semibold text-white transition shadow-sm"
              >
                {isEnglish ? 'Invite via LinkedIn' : 'Invitar por LinkedIn'}
              </a>
              <Link
                href="/portafolio"
                onClick={() => handleContactCta('portfolio')}
                className="inline-flex items-center justify-center rounded-full border-2 border-pink-600 text-pink-600 hover:bg-pink-50 px-6 py-2.5 text-sm sm:text-base font-semibold transition"
              >
                {isEnglish ? 'Explore Portfolio' : 'Explorar Portafolio'}
              </Link>
              <Link
                href="/about"
                onClick={() => handleContactCta('about')}
                className="inline-flex items-center justify-center rounded-full border border-gray-300 text-gray-700 hover:border-pink-600 hover:text-pink-600 px-5 py-2.5 text-sm sm:text-base font-medium transition"
              >
                {isEnglish ? 'About Sebastian' : 'Sobre Sebastián'}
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
        ...(site.talks !== undefined ? { talks: site.talks } : {}),
      }
    : null;

  return {
    props: {
      site: slimSite,
      categories: categories || [],
      recentPosts: recentPosts || [],
    },
    revalidate: 86400,
  };
}
