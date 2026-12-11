import {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from 'react';
import { useRouter } from 'next/router';
import { event as trackAnalyticsEvent } from '../lib/analytics';
import { formatDate } from '../lib/formatDate';

const SEARCH_INDEX_ENDPOINT = '/api/search-index.json';
const MAX_RESULTS = 12;
const RECENT_PREVIEW_COUNT = 6;
const GA_SEARCH_DEBOUNCE_MS = 600;
const MIN_GA_QUERY_LENGTH = 3;

let cachedPosts = null;
let inFlightFetch = null;

export function resetSearchIndexCache() {
  cachedPosts = null;
  inFlightFetch = null;
}

async function loadSearchIndex() {
  if (cachedPosts) {
    return cachedPosts;
  }
  if (!inFlightFetch) {
    inFlightFetch = fetch(SEARCH_INDEX_ENDPOINT)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Search index request failed (${res.status})`);
        }
        return res.json();
      })
      .then((data) => {
        const posts = Array.isArray(data) ? data : (data?.posts || []);
        cachedPosts = posts;
        return posts;
      })
      .catch((err) => {
        inFlightFetch = null;
        throw err;
      });
  }
  return inFlightFetch;
}

export function normalizeText(value = '') {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getCategorySearchText(categories = []) {
  if (!Array.isArray(categories)) {
    return '';
  }
  return categories
    .map((cat) => (typeof cat === 'string' ? cat : `${cat?.name || ''} ${cat?.slug || ''}`))
    .join(' ');
}

function scoreFields(tokens, normalizedQuery, titleNorm, excerptNorm, categoriesNorm, slugNorm) {
  let score = 0;
  let titleOrExcerptScore = 0;

  if (titleNorm && titleNorm.includes(normalizedQuery)) {
    score += 100;
    titleOrExcerptScore += 100;
  }

  for (const token of tokens) {
    if (titleNorm && titleNorm.includes(token)) {
      score += 40;
      titleOrExcerptScore += 40;
    } else if (categoriesNorm && categoriesNorm.includes(token)) {
      score += 25;
    } else if (slugNorm && slugNorm.includes(token)) {
      score += 20;
    } else if (excerptNorm && excerptNorm.includes(token)) {
      score += 10;
      titleOrExcerptScore += 10;
    } else {
      return { matched: false, score: 0, textScore: 0 };
    }
  }

  return { matched: true, score, textScore: titleOrExcerptScore };
}

export function searchPosts(posts = [], query = '', activeLocale = 'es') {
  if (!Array.isArray(posts) || posts.length === 0) {
    return [];
  }

  const normalizedQuery = normalizeText(query);
  const preferEnglish = activeLocale === 'en';

  if (!normalizedQuery) {
    return posts.slice(0, RECENT_PREVIEW_COUNT).map((post) => {
      const hasEnglish = Boolean(post.en && post.en.title);
      const targetLocale = preferEnglish && hasEnglish ? 'en' : 'es';
      return {
        post,
        targetLocale,
        href: targetLocale === 'en' ? `/en/post/${post.slug}` : `/post/${post.slug}`,
        displayTitle: targetLocale === 'en' ? post.en.title : post.title,
        displayExcerpt: targetLocale === 'en' ? (post.en.excerpt || post.excerpt) : post.excerpt,
      };
    });
  }

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const scored = [];

  for (const post of posts) {
    if (!post?.slug) {
      continue;
    }

    const categoriesNorm = normalizeText(getCategorySearchText(post.categories));
    const slugNorm = normalizeText(post.slug.replace(/-/g, ' '));
    const esTitleNorm = normalizeText(post.title || '');
    const esExcerptNorm = normalizeText(post.excerpt || '');

    const esMatch = scoreFields(
      tokens,
      normalizedQuery,
      esTitleNorm,
      esExcerptNorm,
      categoriesNorm,
      slugNorm,
    );

    const hasEnglish = Boolean(post.en && (post.en.title || post.en.excerpt));
    let enMatch = { matched: false, score: 0, textScore: 0 };
    if (hasEnglish) {
      const enTitleNorm = normalizeText(post.en.title || '');
      const enExcerptNorm = normalizeText(post.en.excerpt || '');
      enMatch = scoreFields(
        tokens,
        normalizedQuery,
        enTitleNorm,
        enExcerptNorm,
        categoriesNorm,
        slugNorm,
      );
    }

    // Also allow mixed-language token queries when all tokens appear across combined bilingual metadata
    let combinedScore = 0;
    if (!esMatch.matched && !enMatch.matched && hasEnglish) {
      const combinedNorm = `${esTitleNorm} ${esExcerptNorm} ${normalizeText(post.en.title || '')} ${normalizeText(post.en.excerpt || '')} ${categoriesNorm} ${slugNorm}`;
      const allInCombined = tokens.every((token) => combinedNorm.includes(token));
      if (allInCombined) {
        combinedScore = 15;
      }
    }

    if (!esMatch.matched && !enMatch.matched && combinedScore === 0) {
      continue;
    }

    let targetLocale = 'es';
    if (hasEnglish) {
      if (enMatch.matched && !esMatch.matched) {
        targetLocale = 'en';
      } else if (esMatch.matched && !enMatch.matched) {
        targetLocale = 'es';
      } else if (enMatch.textScore > esMatch.textScore) {
        targetLocale = 'en';
      } else if (esMatch.textScore > enMatch.textScore) {
        targetLocale = 'es';
      } else {
        targetLocale = preferEnglish ? 'en' : 'es';
      }
    }

    const bestScore = Math.max(esMatch.score, enMatch.score, combinedScore);

    scored.push({
      post,
      score: bestScore,
      targetLocale,
      href: targetLocale === 'en' ? `/en/post/${post.slug}` : `/post/${post.slug}`,
      displayTitle: targetLocale === 'en' ? (post.en?.title || post.title) : post.title,
      displayExcerpt: targetLocale === 'en'
        ? (post.en?.excerpt || post.excerpt)
        : post.excerpt,
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, MAX_RESULTS);
}

const UI_COPY = {
  es: {
    dialogLabel: 'Buscar artículos',
    placeholder: 'Buscar artículos en español o inglés...',
    clearLabel: 'Limpiar búsqueda',
    closeLabel: 'Cerrar búsqueda',
    loading: 'Cargando artículos...',
    error: 'No se pudo cargar el índice de búsqueda. Intenta de nuevo.',
    recentHeading: 'Artículos recientes',
    resultsHeading: (count) => (count === 1 ? '1 resultado' : `${count} resultados`),
    noResults: (q) => `No se encontraron artículos para "${q}".`,
    noResultsHint: 'Prueba con otro término en español o inglés (ej. ADK, Next.js, Go, Chrome).',
    navHint: 'navegar',
    openHint: 'abrir',
    closeHint: 'cerrar',
  },
  en: {
    dialogLabel: 'Search articles',
    placeholder: 'Search articles in English or Spanish...',
    clearLabel: 'Clear search',
    closeLabel: 'Close search',
    loading: 'Loading articles...',
    error: 'Could not load the search index. Please try again.',
    recentHeading: 'Recent articles',
    resultsHeading: (count) => (count === 1 ? '1 result' : `${count} results`),
    noResults: (q) => `No articles found for "${q}".`,
    noResultsHint: 'Try another keyword in English or Spanish (e.g. ADK, Next.js, Go, Chrome).',
    navHint: 'navigate',
    openHint: 'open',
    closeHint: 'close',
  },
};

export default function SearchModal({ isOpen, onClose }) {
  const router = useRouter();
  const activeLocale = router?.locale === 'en' ? 'en' : 'es';
  const copy = UI_COPY[activeLocale];

  const [query, setQuery] = useState('');
  const [posts, setPosts] = useState(() => cachedPosts || []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef(null);
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);
  const lastTrackedQueryRef = useRef('');

  // Lazy-fetch index once on first open
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    if (cachedPosts) {
      setPosts(cachedPosts);
      setError(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError(false);

    loadSearchIndex()
      .then((loadedPosts) => {
        if (!cancelled) {
          setPosts(loadedPosts);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Focus management & body scroll lock
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    previousFocusRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    inputRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen]);

  // Reset active highlight when query or open state changes
  useEffect(() => {
    setActiveIndex(0);
  }, [query, isOpen]);

  // Debounced GA4 search event for meaningful queries (>= 3 chars)
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const trimmedQuery = query.trim();
    if (trimmedQuery.length < MIN_GA_QUERY_LENGTH) {
      return undefined;
    }

    if (lastTrackedQueryRef.current === trimmedQuery) {
      return undefined;
    }

    const timer = setTimeout(() => {
      lastTrackedQueryRef.current = trimmedQuery;
      trackAnalyticsEvent({
        action: 'search',
        category: 'engagement',
        label: trimmedQuery,
      });
    }, GA_SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  const results = useMemo(
    () => searchPosts(posts, query, activeLocale),
    [posts, query, activeLocale],
  );

  const navigateToResult = useCallback((item) => {
    if (!item?.post?.slug) {
      return;
    }
    if (typeof onClose === 'function') {
      onClose();
    }
    if (router && typeof router.push === 'function') {
      router.push(`/post/${item.post.slug}`, undefined, { locale: item.targetLocale });
    }
  }, [onClose, router]);

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (typeof onClose === 'function') {
        onClose();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      }
      return;
    }

    if (e.key === 'Enter') {
      const selected = results[activeIndex];
      if (selected) {
        e.preventDefault();
        navigateToResult(selected);
      }
      return;
    }

    if (e.key === 'Tab' && dialogRef.current) {
      const focusable = dialogRef.current.querySelectorAll(
        'input, button, a[href], [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) {
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  if (!isOpen) {
    return null;
  }

  const trimmedQuery = query.trim();
  const activeOptionId = results[activeIndex]
    ? `search-result-${results[activeIndex].post.slug}`
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/60 backdrop-blur-sm px-4 pt-16 sm:pt-24"
      data-testid="search-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && typeof onClose === 'function') {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={copy.dialogLabel}
        onKeyDown={handleKeyDown}
        className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl border border-gray-200"
      >
        <div className="flex items-center border-b border-gray-200 px-4 py-3">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5 text-gray-400 mr-3 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
            />
          </svg>
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={results.length > 0}
            aria-controls="search-results-listbox"
            aria-activedescendant={activeOptionId}
            aria-label={copy.dialogLabel}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.placeholder}
            className="w-full bg-transparent text-gray-900 placeholder-gray-400 text-base focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label={copy.clearLabel}
              className="ml-2 rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            >
              <span aria-hidden="true">✕</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeLabel}
            className="ml-2 rounded-md border border-gray-200 px-2 py-0.5 text-xs font-medium text-gray-500 hover:bg-gray-100"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto px-2 py-2">
          {loading && (
            <p className="py-8 text-center text-sm text-gray-500" role="status">
              {copy.loading}
            </p>
          )}

          {!loading && error && (
            <p className="py-8 text-center text-sm text-red-600" role="alert">
              {copy.error}
            </p>
          )}

          {!loading && !error && results.length === 0 && trimmedQuery && (
            <div className="py-10 px-4 text-center">
              <p className="text-sm font-medium text-gray-800">{copy.noResults(trimmedQuery)}</p>
              <p className="mt-1 text-xs text-gray-500">{copy.noResultsHint}</p>
            </div>
          )}

          {!loading && !error && results.length > 0 && (
            <div>
              <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400">
                {trimmedQuery ? copy.resultsHeading(results.length) : copy.recentHeading}
              </div>
              <ul
                id="search-results-listbox"
                role="listbox"
                style={{ listStyle: 'none', paddingLeft: 0 }}
                className="space-y-1"
              >
                {results.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  const formattedDate = formatDate(item.post.createdAt, item.targetLocale);
                  const categories = Array.isArray(item.post.categories) ? item.post.categories : [];

                  return (
                    <li
                      key={item.post.slug}
                      id={`search-result-${item.post.slug}`}
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(idx)}
                    >
                      <a
                        href={item.href}
                        onClick={(e) => {
                          if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                            e.preventDefault();
                            navigateToResult(item);
                          }
                        }}
                        className={`block rounded-xl px-3 py-2.5 transition-colors ${
                          isActive
                            ? 'bg-indigo-50 text-indigo-950'
                            : 'text-gray-800 hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-sm leading-snug text-gray-900">
                            {item.displayTitle}
                          </span>
                          <span className="shrink-0 inline-flex items-center gap-1.5 text-xs text-gray-500">
                            {item.targetLocale !== activeLocale && (
                              <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                                {item.targetLocale}
                              </span>
                            )}
                            {formattedDate && <span>{formattedDate}</span>}
                          </span>
                        </div>
                        {item.displayExcerpt && (
                          <p className="mt-1 text-xs text-gray-600 line-clamp-2">
                            {item.displayExcerpt}
                          </p>
                        )}
                        {categories.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {categories.slice(0, 3).map((cat) => (
                              <span
                                key={cat.slug || cat.name}
                                className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600"
                              >
                                {cat.name || cat}
                              </span>
                            ))}
                          </div>
                        )}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50 px-4 py-2 text-xs text-gray-500">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="rounded border border-gray-300 bg-white px-1.5 py-0.5 font-sans text-[11px]">↑↓</kbd>
              {' '}
              {copy.navHint}
            </span>
            <span>
              <kbd className="rounded border border-gray-300 bg-white px-1.5 py-0.5 font-sans text-[11px]">↵</kbd>
              {' '}
              {copy.openHint}
            </span>
            <span>
              <kbd className="rounded border border-gray-300 bg-white px-1.5 py-0.5 font-sans text-[11px]">ESC</kbd>
              {' '}
              {copy.closeHint}
            </span>
          </div>
          <span className="font-medium text-gray-400">ES / EN</span>
        </div>
      </div>
    </div>
  );
}
