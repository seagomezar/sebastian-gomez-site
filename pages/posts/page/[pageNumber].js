import React from 'react';
import Link from 'next/link';
import { NextSeo } from 'next-seo';
import { FeaturedPosts } from '../../../sections/index';
import {
  PostCard,
  Categories,
  PostWidget,
  SiteWidget,
  AdWidget,
} from '../../../components';
import {
  getPosts,
  getPostsPerPage,
  getSite,
  getCategories,
  getFeaturedPosts,
  getRecentPosts,
} from '../../../services';

const SITE_URL = 'https://www.sebastian-gomez.com';

export default function PaginatedPosts({
  posts = [],
  site = {},
  pageNumber = 1,
  nextPageNumber = 0,
  categories,
  featuredPosts,
  recentPosts,
}) {
  const title = `Artículos — Página ${pageNumber} | Sebastian Gomez`;
  const description = `Página ${pageNumber} del blog técnico de Sebastian Gomez sobre Desarrollo Web, Inteligencia Artificial e Ingeniería de Software.`;
  const canonicalUrl =
    pageNumber === 1 ? `${SITE_URL}/` : `${SITE_URL}/posts/page/${pageNumber}`;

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
      <h1 className="text-2xl sm:text-3xl font-bold text-white mb-6">
        Artículos del Blog — Página {pageNumber}
      </h1>
      <FeaturedPosts featuredPosts={featuredPosts} />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-8 col-span-1">
          {posts &&
            posts.map((post, index) => (
              <PostCard key={post.node?.slug || index} post={post.node} />
            ))}
          <div className="text-center flex flex-wrap items-center justify-center gap-4">
            <Link href="/">
              <span className="transition duration-500 ease transform hover:-translate-y-1 inline-block bg-pink-600 text-lg font-medium rounded-full text-white px-4 py-3 cursor-pointer border-blue-400 border-r">
                Ir al Inicio
              </span>
            </Link>
            {nextPageNumber ? (
              <Link href={`/posts/page/${nextPageNumber}`}>
                <span className="transition duration-500 ease transform hover:-translate-y-1 inline-block bg-pink-600 text-lg font-medium rounded-full text-white px-4 py-3 cursor-pointer border-blue-400 border-r">
                  Cargar Más ...
                </span>
              </Link>
            ) : (
              <p className="w-full text-white mt-2">No hay mas posts por el momento</p>
            )}
          </div>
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

export async function getStaticPaths() {
  return {
    paths: [],
    fallback: 'blocking',
  };
}

// ISR (1h). A non-numeric or < 1 page number, or a page past the last one,
// returns a cached 404 (see SPEC-404-handling.md). Page 1 always renders.
export async function getStaticProps({ params }) {
  const pageNumber = Number(params.pageNumber);
  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    return { notFound: true, revalidate: 3600 };
  }

  const posts = (await getPostsPerPage(pageNumber)) || [];

  // Out of range: no posts on a page beyond the first => 404 (page 1 may be empty).
  if (posts.length === 0 && pageNumber > 1) {
    return { notFound: true, revalidate: 3600 };
  }

  const [postsCount, site, categories, featuredPosts, recentPosts] = await Promise.all([
    getPosts(),
    getSite(),
    getCategories(),
    getFeaturedPosts(),
    getRecentPosts(),
  ]);

  const postsPerPage = parseInt(process.env.POSTS_PER_PAGE, 10) || 4;
  const totalCount = Array.isArray(postsCount) ? postsCount.length : 0;
  const nextPageNumber =
    totalCount > pageNumber * postsPerPage ? pageNumber + 1 : 0;

  const slimSite =
    site && !Array.isArray(site)
      ? {
          ...(site.name !== undefined ? { name: site.name } : {}),
          ...(site.description !== undefined ? { description: site.description } : {}),
          ...(site.image !== undefined ? { image: site.image } : {}),
        }
      : {};

  return {
    props: {
      posts,
      site: slimSite,
      pageNumber,
      nextPageNumber,
      categories: categories || [],
      featuredPosts: featuredPosts || [],
      recentPosts: recentPosts || [],
    },
    revalidate: 3600,
  };
}
