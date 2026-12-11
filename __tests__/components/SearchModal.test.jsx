import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from '@testing-library/react';
import { useRouter } from 'next/router';
import SearchModal, {
  resetSearchIndexCache,
  normalizeText,
  searchPosts,
} from '../../components/SearchModal';
import { event as trackAnalyticsEvent } from '../../lib/analytics';

jest.mock('next/router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('../../lib/analytics', () => ({
  event: jest.fn(),
}));

const SAMPLE_POSTS = [
  {
    slug: 'introduccion-inteligencia-artificial-adk',
    title: 'Introducción a Agentes de IA con Google ADK',
    excerpt: 'Guía práctica para diseñar arquitecturas multi-agente.',
    createdAt: '2026-12-08',
    categories: [{ name: 'Inteligencia Artificial', slug: 'inteligencia-artificial' }],
    en: {
      title: 'Building Production AI Agents with Google ADK',
      excerpt: 'Hands-on guide to multi-agent orchestration and tools.',
    },
  },
  {
    slug: 'estructuras-en-go',
    title: 'Estructuras y Punteros en Go',
    excerpt: 'Aprende composición y structs en Golang.',
    createdAt: '2025-10-12',
    categories: [{ name: 'Go', slug: 'go' }],
  },
  {
    slug: 'chrome-extensions-capitulo-5-background',
    title: 'Chrome Extensions Capítulo 5: Service Workers',
    excerpt: 'Persistencia de estado con chrome.storage en Manifest V3.',
    createdAt: '2026-04-20',
    categories: [{ name: 'Desarrollo Frontend', slug: 'desarrollo-frontend' }],
    en: {
      title: 'Chrome Extensions Chapter 5: Service Workers',
      excerpt: 'State persistence with chrome.storage in Manifest V3.',
    },
  },
];

describe('SearchModal pure helpers', () => {
  it('normalizes Spanish accents and case', () => {
    expect(normalizeText('Introducción a la Programación en Español')).toBe(
      'introduccion a la programacion en espanol',
    );
  });

  it('routes Spanish-only posts to /post/:slug and English matches to /en/post/:slug', () => {
    const enResults = searchPosts(SAMPLE_POSTS, 'orchestration', 'es');
    expect(enResults).toHaveLength(1);
    expect(enResults[0].href).toBe('/en/post/introduccion-inteligencia-artificial-adk');
    expect(enResults[0].displayTitle).toBe('Building Production AI Agents with Google ADK');

    const esResults = searchPosts(SAMPLE_POSTS, 'practica', 'en');
    expect(esResults).toHaveLength(1);
    expect(esResults[0].href).toBe('/post/introduccion-inteligencia-artificial-adk');

    const accentInsensitive = searchPosts(SAMPLE_POSTS, 'introduccion agentes', 'es');
    expect(accentInsensitive).toHaveLength(1);
    expect(accentInsensitive[0].href).toBe('/post/introduccion-inteligencia-artificial-adk');

    // Spanish-only post stays /post/:slug even when active locale is en
    const goResults = searchPosts(SAMPLE_POSTS, 'golang', 'en');
    expect(goResults).toHaveLength(1);
    expect(goResults[0].href).toBe('/post/estructuras-en-go');
  });
});

describe('SearchModal component', () => {
  let mockPush;

  beforeEach(() => {
    resetSearchIndexCache();
    trackAnalyticsEvent.mockReset();
    mockPush = jest.fn();
    useRouter.mockReturnValue({ locale: 'es', push: mockPush });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue({ posts: SAMPLE_POSTS }),
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    delete global.fetch;
  });

  it('renders nothing and does not fetch when closed', () => {
    const { container } = render(<SearchModal isOpen={false} onClose={jest.fn()} />);
    expect(container).toBeEmptyDOMElement();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('fetches /api/search-index.json lazily on first open and caches across subsequent opens', async () => {
    const onClose = jest.fn();
    const { rerender } = render(<SearchModal isOpen onClose={onClose} />);

    await waitFor(() => {
      expect(screen.getByText('Introducción a Agentes de IA con Google ADK')).toBeInTheDocument();
    });
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith('/api/search-index.json');

    // Close and reopen: 0 additional fetch calls
    rerender(<SearchModal isOpen={false} onClose={onClose} />);
    rerender(<SearchModal isOpen onClose={onClose} />);

    expect(screen.getByText('Introducción a Agentes de IA con Google ADK')).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('supports accent-insensitive Spanish & English search and links to correct locale paths', async () => {
    render(<SearchModal isOpen onClose={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Estructuras y Punteros en Go')).toBeInTheDocument();
    });

    const input = screen.getByRole('combobox');
    expect(document.activeElement).toBe(input);

    // Search in English while in ES locale -> matches EN translation and links to /en/post/...
    fireEvent.change(input, { target: { value: 'Production AI Agents' } });
    const enLink = screen.getByRole('link', { name: /Building Production AI Agents/i });
    expect(enLink).toHaveAttribute('href', '/en/post/introduccion-inteligencia-artificial-adk');

    // Search accent-insensitive in Spanish -> links to /post/...
    fireEvent.change(input, { target: { value: 'capitulo 5' } });
    const esLink = screen.getByRole('link', { name: /Chrome Extensions Capítulo 5/i });
    expect(esLink).toHaveAttribute('href', '/post/chrome-extensions-capitulo-5-background');
  });

  it('supports ArrowDown, ArrowUp, Enter navigation via next/router, Escape, and backdrop click', async () => {
    const onClose = jest.fn();
    render(<SearchModal isOpen onClose={onClose} />);

    await waitFor(() => {
      expect(screen.getByText('Estructuras y Punteros en Go')).toBeInTheDocument();
    });

    const dialog = screen.getByRole('dialog');
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');

    // Move down to second item (estructuras-en-go)
    fireEvent.keyDown(dialog, { key: 'ArrowDown' });
    expect(options[1]).toHaveAttribute('aria-selected', 'true');

    // Move back up to first item, then down again
    fireEvent.keyDown(dialog, { key: 'ArrowUp' });
    expect(options[0]).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(dialog, { key: 'ArrowDown' });
    fireEvent.keyDown(dialog, { key: 'Enter' });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(
      '/post/estructuras-en-go',
      undefined,
      { locale: 'es' },
    );

    // Escape closes
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);

    // Backdrop click closes
    fireEvent.click(screen.getByTestId('search-modal-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('renders English UI copy when router locale is en', async () => {
    useRouter.mockReturnValue({ locale: 'en', push: mockPush });
    render(<SearchModal isOpen onClose={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Building Production AI Agents with Google ADK')).toBeInTheDocument();
    });

    expect(screen.getByPlaceholderText('Search articles in English or Spanish...')).toBeInTheDocument();
    expect(screen.getByText('Recent articles')).toBeInTheDocument();
  });

  it('fires debounced GA4 search event only for queries >= 3 chars', async () => {
    jest.useFakeTimers();
    render(<SearchModal isOpen onClose={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Estructuras y Punteros en Go')).toBeInTheDocument();
    });

    const input = screen.getByRole('combobox');

    // Short query (< 3 chars): should NOT fire GA4 event
    fireEvent.change(input, { target: { value: 'go' } });
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(trackAnalyticsEvent).not.toHaveBeenCalled();

    // Meaningful query (>= 3 chars): debounced ~600ms
    fireEvent.change(input, { target: { value: 'adk' } });
    act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(trackAnalyticsEvent).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: 'adk agents' } });
    act(() => {
      jest.advanceTimersByTime(600);
    });

    expect(trackAnalyticsEvent).toHaveBeenCalledTimes(1);
    expect(trackAnalyticsEvent).toHaveBeenCalledWith({
      action: 'search',
      category: 'engagement',
      label: 'adk agents',
    });
  });
});
