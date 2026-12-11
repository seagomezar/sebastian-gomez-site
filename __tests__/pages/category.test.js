import React from 'react';
import { render, screen, within } from '@testing-library/react';

// Unit-tests the category page's ISR getStaticProps & getStaticPaths:
// unknown slug -> cached 404, known-but-empty -> 200 props with empty posts,
// populated -> 200 props with SSR categories and 1h revalidate.
jest.mock('next/router', () => ({
  useRouter: () => ({ isFallback: false, pathname: '/category/react', asPath: '/category/react' }),
}));

jest.mock('../../services', () => ({
  getCategoryPageData: jest.fn(),
  getCategories: jest.fn(),
}));

import { getCategoryPageData, getCategories } from '../../services';
import CategoryPost, { getStaticProps, getStaticPaths } from '../../pages/category/[slug]';

describe('category/[slug] ISR', () => {
  const mockCategories = [
    { name: 'React', slug: 'react', count: 3 },
    { name: 'Empty', slug: 'empty', count: 0 },
  ];

  beforeEach(() => {
    getCategoryPageData.mockReset();
    getCategories.mockReset();
    getCategories.mockResolvedValue(mockCategories);
  });

  it('returns blocking fallback with empty initial paths', async () => {
    expect(await getStaticPaths()).toEqual({
      paths: [],
      fallback: 'blocking',
    });
  });

  it('returns cached notFound when the category does not exist', async () => {
    getCategoryPageData.mockResolvedValue({ category: null, posts: [] });

    const result = await getStaticProps({ params: { slug: 'nope' } });

    expect(result).toEqual({ notFound: true, revalidate: 3600 });
    expect(getCategories).not.toHaveBeenCalled();
  });

  it('returns props with empty posts for a known category with no posts', async () => {
    const category = { name: 'Empty', slug: 'empty' };
    getCategoryPageData.mockResolvedValue({ category, posts: [] });

    const result = await getStaticProps({ params: { slug: 'empty' } });

    expect(result).toEqual({
      props: { category, posts: [], categories: mockCategories },
      revalidate: 3600,
    });
  });

  it('returns props with posts and SSR categories for a populated category', async () => {
    const category = { name: 'React', slug: 'react' };
    const posts = [{ node: { slug: 'a' } }];
    getCategoryPageData.mockResolvedValue({ category, posts });

    const result = await getStaticProps({ params: { slug: 'react' } });

    expect(result).toEqual({
      props: { category, posts, categories: mockCategories },
      revalidate: 3600,
    });
  });

  it('renders exactly one <h1>, renders PostCard titles as <h2>, and skips client category fetch', () => {
    const category = { name: 'React', slug: 'react' };
    const posts = [
      {
        node: {
          slug: 'post-a',
          title: 'Guía React 19',
          excerpt: 'Resumen A',
          createdAt: '2026-12-01T00:00:00Z',
          author: { name: 'Sebastian Gomez' },
        },
      },
      {
        node: {
          slug: 'post-b',
          title: 'Hooks Avanzados',
          excerpt: 'Resumen B',
          createdAt: '2026-11-15T00:00:00Z',
          author: { name: 'Sebastian Gomez' },
        },
      },
    ];

    const { container } = render(
      <CategoryPost
        category={category}
        posts={posts}
        categories={mockCategories}
      />
    );

    const h1s = container.querySelectorAll('h1');
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent('Posts de React');

    const h2s = container.querySelectorAll('h2');
    expect(h2s).toHaveLength(2);
    expect(h2s[0]).toHaveTextContent('Guía React 19');
    expect(h2s[1]).toHaveTextContent('Hooks Avanzados');

    const breadcrumbNav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumbNav).getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/');
    const currentCrumb = within(breadcrumbNav).getByText('React');
    expect(currentCrumb).toHaveAttribute('aria-current', 'page');

    expect(screen.getAllByText('React').length).toBeGreaterThanOrEqual(2);
    expect(getCategories).not.toHaveBeenCalled();
  });
});
