import React from 'react';
import { NextSeo } from 'next-seo';
import { Categories, PostWidget, AdWidget } from '../components';
import { getSite, getCategories, getRecentPosts } from '../services';
import getContentFragment from '../services/parsing';

const SITE_URL = 'https://www.sebastian-gomez.com';

export default function Talks({ site, categories, recentPosts }) {
  const title = 'Conferencias y Charlas | Sebastian Gomez';
  const description =
    'Historial de conferencias, charlas técnicas y workshops de Sebastian Gomez sobre Desarrollo Web, Inteligencia Artificial y JavaScript.';
  const canonicalUrl = `${SITE_URL}/talks`;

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
