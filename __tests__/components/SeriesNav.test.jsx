import { render, screen, fireEvent } from '@testing-library/react';
import SeriesNav from '../../components/SeriesNav';
import * as ga from '../../lib/analytics';

jest.mock('next/link', () => ({ children, href, locale, onClick, className }) => (
  <a href={href} data-locale={locale} onClick={onClick} className={className}>
    {children}
  </a>
));

jest.mock('../../lib/analytics', () => ({
  event: jest.fn(),
}));

const sampleSeries = {
  seriesId: 'google-adk',
  seriesTitle: 'Curso de Google ADK (Agentes de IA)',
  seriesDescription: 'Aprende a construir agentes de IA en producción.',
  currentIndex: 1,
  total: 3,
  chapters: [
    { slug: 'adk-clase-1-intro', title: 'Clase 1: Introducción', isCurrent: false },
    { slug: 'adk-clase-2-tools', title: 'Clase 2: Herramientas', isCurrent: true },
    { slug: 'adk-clase-3-researcher', title: 'Clase 3: Investigador', isCurrent: false },
  ],
  prev: { slug: 'adk-clase-1-intro', title: 'Clase 1: Introducción' },
  next: { slug: 'adk-clase-3-researcher', title: 'Clase 3: Investigador' },
};

describe('SeriesNav', () => {
  beforeEach(() => {
    ga.event.mockClear();
  });

  it('renders null when series is missing or has fewer than 2 chapters', () => {
    const { container: nullContainer } = render(<SeriesNav series={null} />);
    expect(nullContainer.firstChild).toBeNull();

    const { container: singleContainer } = render(
      <SeriesNav
        series={{
          ...sampleSeries,
          chapters: [sampleSeries.chapters[0]],
        }}
      />
    );
    expect(singleContainer.firstChild).toBeNull();
  });

  it('renders compact variant with series badge and jump link', () => {
    render(<SeriesNav series={sampleSeries} locale="es" variant="compact" />);

    expect(screen.getByTestId('series-nav-compact')).toBeInTheDocument();
    expect(screen.getByText('Curso de Google ADK (Agentes de IA)')).toBeInTheDocument();
    expect(screen.getByText('(Parte 2 de 3)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ver todos los capítulos/i })).toHaveAttribute(
      'href',
      '#series-nav'
    );
  });

  it('renders full SSR series navigation, highlights current chapter, links siblings, and fires GA4 events', () => {
    render(<SeriesNav series={sampleSeries} locale="es" variant="full" />);

    expect(screen.getByText('Parte 2 de 3')).toBeInTheDocument();
    expect(screen.getByText('Curso de Google ADK (Agentes de IA)')).toBeInTheDocument();

    // Current chapter is highlighted with aria-current="page" and is not a link
    const currentItem = screen.getByText('Clase 2: Herramientas').closest('[aria-current="page"]');
    expect(currentItem).toBeInTheDocument();

    // Chapter link fires series_nav_click
    const chapterLink = screen.getAllByRole('link', { name: /clase 1: introducción/i })[0];
    expect(chapterLink).toHaveAttribute('href', '/post/adk-clase-1-intro');
    expect(chapterLink).toHaveAttribute('data-locale', 'es');
    fireEvent.click(chapterLink);

    expect(ga.event).toHaveBeenCalledWith({
      action: 'series_nav_click',
      category: 'engagement',
      label: 'google-adk:adk-clase-1-intro',
      nav_type: 'chapter',
    });

    // Next button fires series_nav_click with nav_type: 'next'
    const nextLink = screen.getByRole('link', { name: /siguiente/i });
    expect(nextLink).toHaveAttribute('href', '/post/adk-clase-3-researcher');
    fireEvent.click(nextLink);

    expect(ga.event).toHaveBeenCalledWith({
      action: 'series_nav_click',
      category: 'engagement',
      label: 'google-adk:adk-clase-3-researcher',
      nav_type: 'next',
    });
  });

  it('renders English copy and forwards locale="en" on links', () => {
    const firstChapterSeries = {
      ...sampleSeries,
      seriesTitle: 'Google ADK Course (AI Agents)',
      currentIndex: 0,
      prev: null,
      chapters: [
        { slug: 'adk-clase-1-intro', title: 'Lesson 1: Intro', isCurrent: true },
        { slug: 'adk-clase-2-tools', title: 'Lesson 2: Tools', isCurrent: false },
        { slug: 'adk-clase-3-researcher', title: 'Lesson 3: Researcher', isCurrent: false },
      ],
      next: { slug: 'adk-clase-2-tools', title: 'Lesson 2: Tools' },
    };

    render(<SeriesNav series={firstChapterSeries} locale="en" variant="full" />);

    expect(screen.getByText('Part 1 of 3')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /previous/i })).not.toBeInTheDocument();
    const nextLink = screen.getByRole('link', { name: /next/i });
    expect(nextLink).toHaveAttribute('data-locale', 'en');
  });

  it('allows collapsing and expanding the chapter list', () => {
    render(<SeriesNav series={sampleSeries} locale="es" variant="full" />);

    const toggleButton = screen.getByRole('button', { name: /ocultar capítulos/i });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(toggleButton).toHaveTextContent('Ver capítulos (3)');
  });
});
