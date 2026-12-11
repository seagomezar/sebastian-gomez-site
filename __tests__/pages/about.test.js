import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

jest.mock('next/router', () => ({
  useRouter: () => ({ pathname: '/about', asPath: '/about', locale: 'es' }),
}));

jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }) => <>{children}</>,
}));

jest.mock('next/image', () => function MockImage(props) {
  const {
    src, alt, unoptimized, priority, fill, loader, ...rest
  } = props;
  return (
    <img
      src={typeof src === 'string' ? src : src?.src}
      alt={alt}
      data-unoptimized={unoptimized ? 'true' : 'false'}
      data-priority={priority ? 'true' : 'false'}
      {...rest}
    />
  );
});

jest.mock('../../services', () => ({
  getSite: jest.fn(),
  getCategories: jest.fn(),
  getRecentPosts: jest.fn(),
}));

jest.mock('../../lib/analytics', () => ({
  event: jest.fn(),
}));

import { getSite, getCategories, getRecentPosts } from '../../services';
import * as ga from '../../lib/analytics';
import About, { getStaticProps } from '../../pages/about';

describe('about getStaticProps', () => {
  beforeEach(() => {
    getSite.mockReset();
    getCategories.mockReset();
    getRecentPosts.mockReset();
    ga.event.mockReset();
    getCategories.mockResolvedValue([{ name: 'IA', slug: 'ia', count: 5 }]);
    getRecentPosts.mockResolvedValue([{ slug: 'post-1', title: 'Post 1' }]);
  });

  it('requests and returns the active locale with 24h ISR revalidate and SSR sidebar data', async () => {
    const site = {
      name: 'Sebastian Gomez',
      description: 'Bio',
      about: { raw: { children: [] } },
      talks: { raw: { children: [{ type: 'paragraph', children: [{ text: 'unused' }] }] } },
    };
    getSite.mockResolvedValue(site);

    const result = await getStaticProps({ locale: 'en' });

    expect(getSite).toHaveBeenCalledWith('en');
    expect(result).toEqual({
      props: {
        site: {
          name: 'Sebastian Gomez',
          description: 'Bio',
          about: { raw: { children: [] } },
        },
        locale: 'en',
        categories: [{ name: 'IA', slug: 'ia', count: 5 }],
        recentPosts: [{ slug: 'post-1', title: 'Post 1' }],
      },
      revalidate: 86400,
    });
  });

  it('defaults to Spanish when no locale is provided', async () => {
    getSite.mockResolvedValue(null);
    getCategories.mockResolvedValue([]);
    getRecentPosts.mockResolvedValue([]);

    const result = await getStaticProps({});

    expect(getSite).toHaveBeenCalledWith('es');
    expect(result).toEqual({
      props: {
        site: null,
        locale: 'es',
        categories: [],
        recentPosts: [],
      },
      revalidate: 86400,
    });
  });

  it('renders a single semantic <h1> and skips client Hygraph fetches when SSR props are provided', () => {
    const { container } = render(
      <About
        site={{ about: { raw: { children: [] } } }}
        locale="es"
        categories={[{ name: 'IA', slug: 'ia', count: 5 }]}
        recentPosts={[
          {
            slug: 'post-1',
            title: 'Post Reciente 1',
            createdAt: '2026-12-01T00:00:00Z',
          },
        ]}
      />
    );

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText('IA')).toBeInTheDocument();
    expect(screen.getByText('Post Reciente 1')).toBeInTheDocument();
    expect(getCategories).not.toHaveBeenCalled();
    expect(getRecentPosts).not.toHaveBeenCalled();
  });

  it('renders bilingual conversion CTA card and fires contact_cta_click on interaction', () => {
    const { rerender } = render(
      <About
        site={{ about: { raw: { children: [] } } }}
        locale="es"
        categories={[{ name: 'IA', slug: 'ia', count: 5 }]}
        recentPosts={[]}
      />
    );

    const linkedInCta = screen.getByRole('link', { name: 'Contactar en LinkedIn' });
    fireEvent.click(linkedInCta);
    expect(ga.event).toHaveBeenCalledWith({
      action: 'contact_cta_click',
      category: 'conversion',
      label: 'about_linkedin',
    });

    ga.event.mockClear();
    rerender(
      <About
        site={{ about: { raw: { children: [] } } }}
        locale="en"
        categories={[{ name: 'IA', slug: 'ia', count: 5 }]}
        recentPosts={[]}
      />
    );

    const talksCta = screen.getByRole('link', { name: 'View Talks' });
    fireEvent.click(talksCta);
    expect(ga.event).toHaveBeenCalledWith({
      action: 'contact_cta_click',
      category: 'conversion',
      label: 'about_talks',
    });
  });

  it('emits accurate Person JSON-LD credentials (Engineering Manager at Twilio, MSc in Systems Engineering, UNAL) in ES and EN', () => {
    const { container, rerender } = render(
      <About
        site={{ about: { raw: { children: [] } } }}
        locale="es"
        categories={[]}
        recentPosts={[]}
      />
    );

    const readPersonJsonLd = () =>
      Array.from(container.querySelectorAll('script[type="application/ld+json"]'))
        .map((el) => JSON.parse(el.textContent))
        .find((entry) => entry['@type'] === 'Person');

    const esPerson = readPersonJsonLd();
    expect(esPerson).toMatchObject({
      '@type': 'Person',
      name: 'Sebastian Gomez',
      jobTitle: 'Engineering Manager & Google Developer Expert in Web Technologies',
      worksFor: { '@type': 'Organization', name: 'Twilio' },
      alumniOf: { '@type': 'CollegeOrUniversity', name: 'Universidad Nacional de Colombia' },
    });
    expect(esPerson.description).toContain('Engineering Manager en Twilio');
    expect(esPerson.description).toContain('MSc en Ingeniería de Sistemas');
    expect(esPerson.description).not.toContain('Staff Software Engineer');
    expect(esPerson.description).not.toContain('—');

    rerender(
      <About
        site={{ about: { raw: { children: [] } } }}
        locale="en"
        categories={[]}
        recentPosts={[]}
      />
    );

    const enPerson = readPersonJsonLd();
    expect(enPerson.jobTitle).toBe('Engineering Manager & Google Developer Expert in Web Technologies');
    expect(enPerson.description).toContain('Engineering Manager at Twilio');
    expect(enPerson.description).toContain('MSc in Systems Engineering');
    expect(enPerson.description).not.toContain('Staff Software Engineer');
    expect(enPerson.description).not.toContain('—');
  });
});
