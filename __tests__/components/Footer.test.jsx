import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

let mockLocale = 'es';

jest.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/',
    asPath: '/',
    locale: mockLocale,
  }),
}));

jest.mock('../../services', () => ({
  getCategories: jest.fn(),
  getSite: jest.fn(),
  getRecentPosts: jest.fn(),
}));

jest.mock('../../lib/analytics', () => ({
  event: jest.fn(),
}));

jest.mock('../../components/SearchModal', () => function MockSearchModal({ isOpen, onClose }) {
  if (!isOpen) return null;
  return (
    <div role="dialog" data-testid="mock-search-modal">
      <button type="button" onClick={onClose}>
        Close Search
      </button>
    </div>
  );
});

import Footer from '../../components/Footer';
import Header from '../../components/Header';
import Layout from '../../components/Layout';
import Talks from '../../pages/talks';
import { getCategories } from '../../services';
import * as ga from '../../lib/analytics';

const MOCK_CATEGORIES = [
  { name: 'Inteligencia Artificial', slug: 'inteligencia-artificial', count: 14 },
  { name: 'Desarrollo Frontend', slug: 'desarrollo-frontend', count: 22 },
];

describe('Footer Component', () => {
  beforeEach(() => {
    mockLocale = 'es';
    getCategories.mockReset();
    ga.event.mockReset();
  });

  it('renders semantic footer with E-E-A-T bio, SSR categories, site/feed links, social links, and no client fetch', () => {
    const { container } = render(<Footer categories={MOCK_CATEGORIES} />);

    const footer = screen.getByRole('contentinfo');
    expect(footer).toBeInTheDocument();

    // Preserve page heading outline (no h1/h2 in Footer)
    expect(container.querySelectorAll('h1')).toHaveLength(0);
    expect(container.querySelectorAll('h2')).toHaveLength(0);

    // E-E-A-T bio snippet
    expect(footer).toHaveTextContent(/Google Developer Expert en Web Technologies/i);
    expect(footer).toHaveTextContent(/Engineering Manager en Twilio/i);
    expect(footer).toHaveTextContent(/MSc en Ingeniería de Sistemas/i);
    expect(footer).not.toHaveTextContent(/Staff Software Engineer/i);

    // SSR category links
    const catNav = screen.getByRole('navigation', { name: 'Categorías del blog' });
    expect(within(catNav).getByRole('link', { name: /Inteligencia Artificial/i }))
      .toHaveAttribute('href', '/category/inteligencia-artificial');
    expect(within(catNav).getByRole('link', { name: /Desarrollo Frontend/i }))
      .toHaveAttribute('href', '/category/desarrollo-frontend');

    // Key site & feed links
    const siteNav = screen.getByRole('navigation', { name: 'Enlaces principales del sitio' });
    expect(within(siteNav).getByRole('link', { name: 'Sobre mí' })).toHaveAttribute('href', '/about');
    expect(within(siteNav).getByRole('link', { name: 'Conferencias' })).toHaveAttribute('href', '/talks');
    expect(within(siteNav).getByRole('link', { name: 'Portafolio' })).toHaveAttribute('href', '/portafolio');
    expect(within(siteNav).getByRole('link', { name: 'RSS Feed' })).toHaveAttribute('href', '/rss.xml');
    expect(within(siteNav).getByRole('link', { name: 'llms.txt' })).toHaveAttribute('href', '/llms.txt');
    expect(within(siteNav).getByRole('link', { name: 'Sitemap' })).toHaveAttribute('href', '/sitemap.xml');

    // Social links
    expect(screen.getByLabelText('GitHub de Sebastian Gomez'))
      .toHaveAttribute('href', 'https://github.com/seagomezar');
    expect(screen.getByLabelText('LinkedIn de Sebastian Gomez'))
      .toHaveAttribute('href', 'https://www.linkedin.com/in/sebastian-gomez-frontend/');
    expect(screen.getByLabelText('X (@sebasgojs) de Sebastian Gomez'))
      .toHaveAttribute('href', 'https://x.com/sebasgojs');

    // Zero client Hygraph call when SSR categories are provided
    expect(getCategories).not.toHaveBeenCalled();
  });

  it('renders bilingual English copy when router locale is en', () => {
    mockLocale = 'en';
    render(<Footer categories={MOCK_CATEGORIES} />);

    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveTextContent(/Google Developer Expert in Web Technologies/i);
    expect(footer).toHaveTextContent(/Engineering Manager at Twilio/i);
    expect(footer).toHaveTextContent(/MSc in Systems Engineering/i);
    expect(footer).not.toHaveTextContent(/Staff Software Engineer/i);
    expect(screen.getByRole('navigation', { name: 'Blog categories' })).toBeInTheDocument();
    expect(screen.getByText(/Looking for a speaker, mentoring, or AI\/Web consulting\?/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Connect on LinkedIn' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View talks' })).toBeInTheDocument();
  });

  it('fires contact_cta_click GA4 event on footer conversion CTA clicks', () => {
    render(<Footer categories={MOCK_CATEGORIES} />);

    fireEvent.click(screen.getByRole('link', { name: 'Conectar en LinkedIn' }));
    expect(ga.event).toHaveBeenCalledWith({
      action: 'contact_cta_click',
      category: 'conversion',
      label: 'footer',
    });

    ga.event.mockClear();
    fireEvent.click(screen.getByRole('link', { name: 'Ver conferencias' }));
    expect(ga.event).toHaveBeenCalledWith({
      action: 'contact_cta_click',
      category: 'conversion',
      label: 'footer',
    });
  });

  it('falls back to client getCategories when categories prop is undefined', async () => {
    getCategories.mockResolvedValue(MOCK_CATEGORIES);
    render(<Footer />);

    await waitFor(() => {
      expect(screen.getByText('Inteligencia Artificial')).toBeInTheDocument();
    });
    expect(getCategories).toHaveBeenCalledTimes(1);
  });
});

describe('Header Cmd+K Search Trigger', () => {
  beforeEach(() => {
    mockLocale = 'es';
    getCategories.mockReset();
  });

  it('opens and closes SearchModal via trigger button and shows Cmd+K badge', () => {
    render(<Header categories={MOCK_CATEGORIES} />);

    expect(screen.queryByTestId('mock-search-modal')).not.toBeInTheDocument();
    const trigger = screen.getByRole('button', { name: /Buscar artículos/i });
    expect(trigger).toHaveTextContent('Buscar');
    expect(trigger).toHaveTextContent('⌘K');

    fireEvent.click(trigger);
    expect(screen.getByTestId('mock-search-modal')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close Search' }));
    expect(screen.queryByTestId('mock-search-modal')).not.toBeInTheDocument();
  });

  it('toggles SearchModal on Meta+K and Ctrl+K but ignores editable inputs and textareas', () => {
    render(
      <div>
        <Header categories={MOCK_CATEGORIES} />
        <input aria-label="Comment input" />
        <textarea aria-label="Comment body" />
      </div>
    );

    // Ignored when typing inside input
    const input = screen.getByLabelText('Comment input');
    fireEvent.keyDown(input, { key: 'k', metaKey: true });
    expect(screen.queryByTestId('mock-search-modal')).not.toBeInTheDocument();

    // Ignored when typing inside textarea
    const textarea = screen.getByLabelText('Comment body');
    fireEvent.keyDown(textarea, { key: 'k', ctrlKey: true });
    expect(screen.queryByTestId('mock-search-modal')).not.toBeInTheDocument();

    // Opens with Meta+K on window
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(screen.getByTestId('mock-search-modal')).toBeInTheDocument();

    // Toggles closed with Ctrl+K on window
    fireEvent.keyDown(window, { key: 'K', ctrlKey: true });
    expect(screen.queryByTestId('mock-search-modal')).not.toBeInTheDocument();
  });
});

describe('Layout Footer & SSR Categories Wiring', () => {
  beforeEach(() => {
    mockLocale = 'es';
    getCategories.mockReset();
  });

  it('passes SSR blog categories from child page props to Header and Footer without extra fetches', () => {
    function MockPage() {
      return <h1>Página de Prueba</h1>;
    }

    render(
      <Layout>
        <MockPage categories={MOCK_CATEGORIES} />
      </Layout>
    );

    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByText('Inteligencia Artificial')).toBeInTheDocument();
    expect(getCategories).not.toHaveBeenCalled();
  });
});

describe('Talks Page Conversion CTA', () => {
  beforeEach(() => {
    mockLocale = 'es';
    ga.event.mockReset();
  });

  it('renders conversion CTA card and tracks contact_cta_click without duplicating h1', () => {
    const { container } = render(
      <Talks
        site={{ talks: { raw: { children: [] } } }}
        categories={MOCK_CATEGORIES}
        recentPosts={[]}
      />
    );

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    const linkedInCta = screen.getByRole('link', { name: 'Invitar por LinkedIn' });
    fireEvent.click(linkedInCta);

    expect(ga.event).toHaveBeenCalledWith({
      action: 'contact_cta_click',
      category: 'conversion',
      label: 'talks_linkedin',
    });
  });
});
