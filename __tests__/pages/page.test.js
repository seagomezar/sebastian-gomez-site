import React from 'react';
import { render, screen } from '@testing-library/react';

jest.mock('next/router', () => ({
  useRouter: () => ({ pathname: '/posts/page/2', asPath: '/posts/page/2', locale: 'es' }),
}));

jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }) => <>{children}</>,
}));

jest.mock('next/image', () => function MockImage(props) {
  const {
    src, alt, unoptimized, priority, fill, loader, ...rest
  } = props;
  const resolvedSrc =
    !unoptimized && typeof loader === 'function'
      ? loader({ src, width: Number(rest.width) || 320, quality: 75 })
      : src;
  return (
    <img
      src={typeof resolvedSrc === 'string' ? resolvedSrc : resolvedSrc?.src}
      alt={alt}
      data-unoptimized={unoptimized ? 'true' : 'false'}
      data-priority={priority ? 'true' : 'false'}
      {...rest}
    />
  );
});

// Unit-tests pagination ISR getStaticProps & getStaticPaths:
// invalid/out-of-range page -> cached 404, valid page -> props + 1h revalidate.
jest.mock('../../services', () => ({
  getPostsPerPage: jest.fn(),
  getPosts: jest.fn(),
  getSite: jest.fn(),
  getCategories: jest.fn(),
  getFeaturedPosts: jest.fn(),
  getRecentPosts: jest.fn(),
}));

import {
  getPostsPerPage,
  getPosts,
  getSite,
  getCategories,
  getFeaturedPosts,
  getRecentPosts,
} from '../../services';
import PaginatedPosts, {
  getStaticProps,
  getStaticPaths,
} from '../../pages/posts/page/[pageNumber]';
import Home from '../../pages/index';
import Layout from '../../components/Layout';

describe('posts/page/[pageNumber] ISR', () => {
  beforeEach(() => {
    getPostsPerPage.mockReset();
    getPosts.mockReset();
    getSite.mockReset();
    getCategories.mockReset();
    getFeaturedPosts.mockReset();
    getRecentPosts.mockReset();
    getPosts.mockResolvedValue(Array.from({ length: 8 }, (_, i) => ({ id: i })));
    getSite.mockResolvedValue({ name: 'Sebastian Gomez', description: 'Bio' });
    getCategories.mockResolvedValue([{ name: 'IA', slug: 'ia', count: 8 }]);
    getFeaturedPosts.mockResolvedValue([{ slug: 'feat-1', title: 'Featured' }]);
    getRecentPosts.mockResolvedValue([{ slug: 'rec-1', title: 'Recent' }]);
  });

  it('returns blocking fallback with empty initial paths', async () => {
    expect(await getStaticPaths()).toEqual({
      paths: [],
      fallback: 'blocking',
    });
  });

  it('returns cached notFound for a non-numeric page number', async () => {
    const result = await getStaticProps({ params: { pageNumber: 'abc' } });
    expect(result).toEqual({ notFound: true, revalidate: 3600 });
    expect(getPostsPerPage).not.toHaveBeenCalled();
  });

  it('returns cached notFound for a page number below 1', async () => {
    const result = await getStaticProps({ params: { pageNumber: '0' } });
    expect(result).toEqual({ notFound: true, revalidate: 3600 });
  });

  it('returns cached notFound for an out-of-range page (empty beyond page 1)', async () => {
    getPostsPerPage.mockResolvedValue([]);
    const result = await getStaticProps({ params: { pageNumber: '99' } });
    expect(result).toEqual({ notFound: true, revalidate: 3600 });
  });

  it('returns props with SSR navigation data and 1h revalidate for a valid page', async () => {
    const posts = [{ node: { slug: 'a' } }];
    getPostsPerPage.mockResolvedValue(posts);
    const result = await getStaticProps({ params: { pageNumber: '2' } });
    expect(result.props.posts).toEqual(posts);
    expect(result.props.pageNumber).toBe(2);
    expect(result.props.categories).toEqual([{ name: 'IA', slug: 'ia', count: 8 }]);
    expect(result.props.featuredPosts).toEqual([{ slug: 'feat-1', title: 'Featured' }]);
    expect(result.props.recentPosts).toEqual([{ slug: 'rec-1', title: 'Recent' }]);
    expect(result.revalidate).toBe(3600);
    expect(result.notFound).toBeUndefined();
  });

  it('renders page 1 even when empty (not a 404)', async () => {
    getPostsPerPage.mockResolvedValue([]);
    const result = await getStaticProps({ params: { pageNumber: '1' } });
    expect(result.notFound).toBeUndefined();
    expect(result.props.posts).toEqual([]);
    expect(result.revalidate).toBe(3600);
  });

  it('renders single <h1>, reserves FeaturedPosts height, optimizes SiteWidget image, and avoids client fetches via Layout/widgets', () => {
    const ssrCategories = [{ name: 'IA', slug: 'ia', count: 8 }];
    const ssrFeatured = [
      {
        slug: 'feat-1',
        title: 'Post Destacado',
        createdAt: '2026-12-01T00:00:00Z',
        author: { name: 'Sebastian Gomez' },
        featuredImage: { url: 'https://us-east-1.graphassets.com/env/feat1' },
      },
    ];
    const ssrRecent = [
      {
        slug: 'rec-1',
        title: 'Post Reciente',
        createdAt: '2026-12-02T00:00:00Z',
      },
    ];
    const ssrPosts = [
      {
        node: {
          slug: 'post-a',
          title: 'Artículo A',
          excerpt: 'Resumen A',
          createdAt: '2026-12-01T00:00:00Z',
          author: { name: 'Sebastian Gomez' },
        },
      },
    ];
    const site = {
      name: 'Sebastian Gomez',
      description: 'Bio',
      image: { url: 'https://us-east-1.graphassets.com/env/avatarHandle' },
    };

    const { container } = render(
      <Layout>
        <PaginatedPosts
          posts={ssrPosts}
          site={site}
          pageNumber={2}
          nextPageNumber={3}
          categories={ssrCategories}
          featuredPosts={ssrFeatured}
          recentPosts={ssrRecent}
        />
      </Layout>
    );

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.querySelector('h1')).toHaveTextContent('Artículos del Blog — Página 2');
    expect(container.querySelectorAll('h2')).toHaveLength(1);
    expect(container.querySelector('h2')).toHaveTextContent('Artículo A');
    expect(container.querySelector('.min-h-\\[288px\\]')).toBeInTheDocument();

    const avatarImg = screen.getByAltText('Sebastian Gomez');
    expect(avatarImg).toHaveAttribute('sizes', '160px');
    expect(avatarImg).toHaveAttribute('data-unoptimized', 'false');
    expect(avatarImg.getAttribute('src')).toContain('output=format:webp');

    const featuredImg = screen.getByAltText('Post Destacado');
    expect(featuredImg).toHaveAttribute('data-priority', 'false');
    expect(featuredImg).toHaveAttribute(
      'sizes',
      '(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 25vw'
    );

    expect(getCategories).not.toHaveBeenCalled();
    expect(getFeaturedPosts).not.toHaveBeenCalled();
    expect(getRecentPosts).not.toHaveBeenCalled();
  });

  it('emits accurate Person JSON-LD credentials on the homepage (pages/index.js)', () => {
    const { container } = render(
      <Home
        posts={[]}
        site={{ name: 'Sebastian Gomez', description: 'Bio' }}
        categories={[]}
        featuredPosts={[]}
        recentPosts={[]}
      />
    );

    const personJsonLd = Array.from(
      container.querySelectorAll('script[type="application/ld+json"]')
    )
      .map((el) => JSON.parse(el.textContent))
      .find((entry) => entry['@type'] === 'Person');

    expect(personJsonLd).toMatchObject({
      '@type': 'Person',
      name: 'Sebastian Gomez',
      jobTitle: 'Engineering Manager & Google Developer Expert in Web Technologies',
      worksFor: { '@type': 'Organization', name: 'Twilio' },
      alumniOf: { '@type': 'CollegeOrUniversity', name: 'Universidad Nacional de Colombia' },
    });
    expect(personJsonLd.description).toContain('Engineering Manager en Twilio');
    expect(personJsonLd.description).toContain('MSc en Ingeniería de Sistemas');
    expect(personJsonLd.description).not.toContain('Staff Software Engineer');
    expect(personJsonLd.description).not.toContain('—');
  });
});
