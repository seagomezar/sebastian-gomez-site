// Unit-tests the post page's getServerSideProps and PostDetails SEO/null-safety.
const mockNextSeo = jest.fn(() => null);
jest.mock('next/router', () => ({
  useRouter: () => ({ isFallback: false }),
}));
jest.mock('next-seo', () => ({
  NextSeo: (props) => mockNextSeo(props),
}));
jest.mock('../../components/PostDetail', () => () => <article data-testid="post-detail" />);
jest.mock('../../components/Author', () => () => <div data-testid="author" />);
jest.mock('../../components/Categories', () => () => <div />);
jest.mock('../../components/PostWidget', () => () => <div />);
jest.mock('../../components/Comments', () => () => <div />);
jest.mock('../../components/CommentsForm', () => () => <div />);
jest.mock('../../components/AdWidget', () => () => <div />);
jest.mock('../../components/PostLanguageToggle', () => () => <div />);
jest.mock('../../sections/AdjacentPosts', () => () => <div />);
jest.mock('../../services', () => ({
  getPostDetails: jest.fn(),
}));

import { render, screen } from '@testing-library/react';
import { getPostDetails } from '../../services';
import PostDetails, { getServerSideProps } from '../../pages/post/[slug]';

describe('post/[slug] getServerSideProps', () => {
  beforeEach(() => getPostDetails.mockReset());

  it('returns notFound when the post does not exist', async () => {
    getPostDetails.mockResolvedValue(null);

    const result = await getServerSideProps({ params: { slug: 'nope' }, query: {} });

    expect(result).toEqual({ notFound: true });
  });

  it('returns the post as props when found (default es locale)', async () => {
    const post = { slug: 'hello', title: 'Hola' };
    getPostDetails.mockResolvedValue(post);

    const result = await getServerSideProps({ params: { slug: 'hello' }, query: {} });

    expect(result).toEqual({ props: { post, locale: 'es' } });
    expect(getPostDetails).toHaveBeenCalledWith('hello', 'es');
  });

  it('uses ?lang=en when supported', async () => {
    getPostDetails.mockResolvedValue({ slug: 'hello', title: 'Hi' });

    const result = await getServerSideProps({ params: { slug: 'hello' }, query: { lang: 'en' } });

    expect(result.props.locale).toBe('en');
    expect(getPostDetails).toHaveBeenCalledWith('hello', 'en');
  });

  it('falls back to es for an unsupported lang', async () => {
    getPostDetails.mockResolvedValue({ slug: 'hello', title: 'Hola' });

    const result = await getServerSideProps({ params: { slug: 'hello' }, query: { lang: 'fr' } });

    expect(result.props.locale).toBe('es');
  });
});

describe('PostDetails component', () => {
  beforeEach(() => mockNextSeo.mockClear());

  const basePost = {
    slug: 'streaming-abortcontroller-memoria-ia-navegador',
    title: 'Streaming cancelable',
    excerpt: 'Resumen',
    createdAt: '2026-12-01T16:24:21.898578+00:00',
    author: { name: 'Sebastian Gomez', bio: 'GDE', photo: { url: 'https://cdn.example/a.png' } },
    categories: [{ name: 'Javascript', slug: 'javascript' }],
    availableLocales: ['en'],
    content: { raw: { children: [] } },
  };

  it('renders without throwing when featuredImage is null (e.g. asset not yet published)', () => {
    render(<PostDetails post={{ ...basePost, featuredImage: null }} locale="es" />);

    expect(screen.getByTestId('post-detail')).toBeInTheDocument();
    expect(mockNextSeo).toHaveBeenCalledWith(
      expect.objectContaining({
        openGraph: expect.objectContaining({
          images: [],
        }),
      }),
    );
  });

  it('passes featuredImage url to NextSeo OpenGraph images when present', () => {
    const url = 'https://us-east-1.graphassets.com/env/cover-id';
    render(<PostDetails post={{ ...basePost, featuredImage: { url } }} locale="es" />);

    expect(mockNextSeo).toHaveBeenCalledWith(
      expect.objectContaining({
        openGraph: expect.objectContaining({
          images: [
            expect.objectContaining({
              url,
              alt: 'Streaming cancelable',
            }),
          ],
        }),
      }),
    );
  });
});
