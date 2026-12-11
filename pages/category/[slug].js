import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { NextSeo } from 'next-seo';
import { getCategoryPageData, getCategories } from '../../services';
import { PostCard, Categories, Loader, AdWidget } from '../../components';

const SITE_URL = 'https://www.sebastian-gomez.com';

function CategoryPost({ category, posts = [], categories }) {
  const router = useRouter();

  if (router.isFallback) {
    return <Loader />;
  }

  const title = category ? `Posts de ${category.name}` : 'Posts por categoría';
  const seoTitle = category
    ? `Posts de ${category.name} | Sebastian Gomez`
    : 'Posts por categoría | Sebastian Gomez';
  const description = category
    ? `Artículos, guías y tutoriales técnicos sobre ${category.name} por Sebastian Gomez.`
    : 'Artículos técnicos por categoría en el blog de Sebastian Gomez.';
  const canonicalUrl = category
    ? `${SITE_URL}/category/${category.slug}`
    : `${SITE_URL}/`;

  const breadcrumbJsonLd = category
    ? {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Inicio',
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: category.name,
            item: canonicalUrl,
          },
        ],
      }
    : null;

  return (
    <div className="container mx-auto px-10 mb-8">
      <NextSeo
        title={seoTitle}
        description={description}
        canonical={canonicalUrl}
        openGraph={{
          title: seoTitle,
          description,
          url: canonicalUrl,
          type: 'website',
          locale: 'es_ES',
        }}
      />
      {breadcrumbJsonLd && (
        <Head>
          <script
            type="application/ld+json"
            key="jsonld-breadcrumb"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, '\\u003c'),
            }}
          />
        </Head>
      )}
      {category && (
        <nav aria-label="Breadcrumb" className="mb-3">
          <ol className="flex flex-wrap items-center gap-2 text-sm text-white/80">
            <li>
              <Link
                href="/"
                className="hover:text-white underline-offset-4 hover:underline transition"
              >
                Inicio
              </Link>
            </li>
            <li aria-hidden="true" className="text-white/50">
              →
            </li>
            <li aria-current="page" className="text-white font-medium">
              {category.name}
            </li>
          </ol>
        </nav>
      )}
      <h1 className="text-2xl sm:text-3xl font-bold text-white mb-6">
        {title}
      </h1>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="col-span-1 lg:col-span-8">
          {posts.length === 0 ? (
            <div className="bg-white shadow-lg rounded-lg p-8 text-center">
              <h2 className="text-xl font-semibold mb-2">Aún no hay posts en esta categoría</h2>
              <p className="text-gray-600">
                Mientras tanto, revisa otras categorías o los posts recientes.
              </p>
            </div>
          ) : (
            posts.map((post, index) => (
              <PostCard key={post.node?.slug || index} post={post.node} />
            ))
          )}
        </div>
        <div className="col-span-1 lg:col-span-4">
          <div className="relative lg:sticky top-8">
            <AdWidget />
            <Categories
              activeCategory={category?.slug}
              categories={categories}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
export default CategoryPost;

export async function getStaticPaths() {
  return {
    paths: [],
    fallback: 'blocking',
  };
}

// ISR (1h). An unknown category slug => cached 404 (1h); a known category
// with zero posts => 200 with an empty state (see SPEC-404-handling.md).
export async function getStaticProps({ params }) {
  const { category, posts } = await getCategoryPageData(params.slug);

  if (!category) {
    return { notFound: true, revalidate: 3600 };
  }

  const categories = (await getCategories()) || [];

  return {
    props: {
      category,
      posts: posts || [],
      categories,
    },
    revalidate: 3600,
  };
}
