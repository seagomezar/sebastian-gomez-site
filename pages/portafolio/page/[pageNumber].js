import React, { useMemo } from 'react';
import { NextSeo } from 'next-seo';
import { PortfolioPageView } from '../../../components';
import { getSite } from '../../../services';
import {
  getCuratedProjects,
  getPortfolioPageData,
} from '../../../services/portfolio';

const SITE_URL = 'https://www.sebastian-gomez.com';

export default function PortfolioPaginatedPage({
  projects,
  allProjects,
  categories,
  currentPage = 1,
  totalPages,
  site,
}) {
  const resolvedAllProjects = useMemo(
    () =>
      Array.isArray(allProjects) && allProjects.length > 0
        ? allProjects
        : getCuratedProjects(),
    [allProjects]
  );

  const pageTitle =
    currentPage > 1
      ? `Portafolio de Proyectos - Página ${currentPage} | Sebastian Gomez`
      : 'Portafolio de Proyectos | Sebastian Gomez';
  const pageDescription =
    'Portafolio de proyectos de ingeniería de software, inteligencia artificial, aplicaciones móviles y web interactivas de Sebastian Gomez.';
  const canonicalUrl =
    currentPage === 1
      ? `${SITE_URL}/portafolio`
      : `${SITE_URL}/portafolio/page/${currentPage}`;

  return (
    <>
      <div className="container mx-auto px-4 sm:px-6 md:px-10 mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-white">
          {currentPage > 1
            ? `Portafolio de Proyectos — Página ${currentPage}`
            : 'Portafolio de Proyectos'}
        </h1>
      </div>
      <PortfolioPageView
        projects={projects}
        allProjects={resolvedAllProjects}
        categories={categories}
        currentPage={currentPage}
        totalPages={totalPages}
        site={site}
      />
      <NextSeo
        title={pageTitle}
        description={pageDescription}
        canonical={canonicalUrl}
        openGraph={{
          title: pageTitle,
          description: pageDescription,
          url: canonicalUrl,
          type: 'website',
          locale: 'es_ES',
        }}
      />
    </>
  );
}

export async function getStaticPaths() {
  return {
    paths: [],
    fallback: 'blocking',
  };
}

export async function getStaticProps({ params, locale = 'es' } = {}) {
  const pageNumber = Number(params?.pageNumber);
  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    return { notFound: true, revalidate: 3600 };
  }

  const pageData = getPortfolioPageData(pageNumber);
  if (!pageData) {
    return { notFound: true, revalidate: 3600 };
  }

  let site = null;
  try {
    const rawSite = await getSite(locale);
    site = rawSite
      ? {
          ...(rawSite.name !== undefined ? { name: rawSite.name } : {}),
          ...(rawSite.description !== undefined
            ? { description: rawSite.description }
            : {}),
          ...(rawSite.image !== undefined ? { image: rawSite.image } : {}),
        }
      : null;
  } catch {
    site = null;
  }

  return {
    props: {
      projects: pageData.projects,
      categories: pageData.categories,
      currentPage: pageData.currentPage,
      totalPages: pageData.totalPages,
      site,
    },
    revalidate: 86400,
  };
}
