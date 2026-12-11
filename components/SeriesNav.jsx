import { useState } from 'react';
import Link from 'next/link';
import * as ga from '../lib/analytics';

function SeriesNav({ series, locale = 'es', variant = 'full' }) {
  const [isListExpanded, setIsListExpanded] = useState(true);

  if (!series || !Array.isArray(series.chapters) || series.chapters.length < 2) {
    return null;
  }

  const isEn = locale === 'en';
  const partNumber = (series.currentIndex ?? 0) + 1;
  const total = series.total || series.chapters.length;
  const progressPercent = Math.min(100, Math.round((partNumber / total) * 100));

  const partLabel = isEn
    ? `Part ${partNumber} of ${total}`
    : `Parte ${partNumber} de ${total}`;

  const handleSeriesClick = (targetSlug, navType) => {
    ga.event({
      action: 'series_nav_click',
      category: 'engagement',
      label: `${series.seriesId || series.seriesTitle}:${targetSlug}`,
      nav_type: navType,
    });
  };

  if (variant === 'compact') {
    return (
      <div
        className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-100 bg-indigo-50/70 px-4 py-2.5 text-sm"
        data-testid="series-nav-compact"
      >
        <div className="flex flex-wrap items-center gap-2 text-indigo-950">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4 text-indigo-600 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d={
                'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13' +
                'C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 ' +
                '14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 ' +
                '18 16.5 18c-1.746 0-3.332.477-4.5 1.253'
              }
            />
          </svg>
          <span className="font-semibold">{series.seriesTitle}</span>
          <span className="text-indigo-700 font-medium">({partLabel})</span>
        </div>
        <a
          href="#series-nav"
          className="font-medium text-indigo-700 hover:text-indigo-900 hover:underline"
        >
          {isEn ? 'View all chapters' : 'Ver todos los capítulos'} ↓
        </a>
      </div>
    );
  }

  const navAriaLabel = isEn
    ? `Series navigation: ${series.seriesTitle}`
    : `Navegación de serie: ${series.seriesTitle}`;

  return (
    <nav
      id="series-nav"
      aria-label={navAriaLabel}
      className="my-10 rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 to-white p-6 shadow-sm scroll-mt-24"
      data-testid="series-nav-full"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
            {partLabel}
          </p>
          <h3 className="mt-1 text-lg font-bold text-gray-900">
            {series.seriesTitle}
          </h3>
          {series.seriesDescription && (
            <p className="mt-1 text-sm text-gray-600">
              {series.seriesDescription}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setIsListExpanded((prev) => !prev)}
          aria-expanded={isListExpanded}
          aria-controls="series-chapters-list"
          className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <span>
            {isListExpanded
              ? isEn
                ? 'Hide chapters'
                : 'Ocultar capítulos'
              : isEn
                ? `Show chapters (${total})`
                : `Ver capítulos (${total})`}
          </span>
        </button>
      </div>

      <div
        className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-indigo-100"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-indigo-600 transition-all"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <ol
        id="series-chapters-list"
        className={`mt-4 space-y-1.5 !list-none !pl-0 ${isListExpanded ? 'block' : 'hidden'}`}
      >
        {series.chapters.map((chapter, idx) => (
          <li key={chapter.slug}>
            {chapter.isCurrent ? (
              <div
                aria-current="page"
                className="flex items-start gap-2.5 rounded-lg border border-pink-200 bg-pink-50 px-3 py-2 text-sm font-semibold text-pink-800"
              >
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pink-600 text-xs font-bold text-white">
                  {idx + 1}
                </span>
                <span>{chapter.title}</span>
              </div>
            ) : (
              <Link
                href={`/post/${chapter.slug}`}
                locale={locale}
                onClick={() => handleSeriesClick(chapter.slug, 'chapter')}
                className="flex items-start gap-2.5 rounded-lg px-3 py-2 text-sm text-gray-700 transition-colors hover:bg-indigo-50 hover:text-indigo-900"
              >
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-200 text-xs font-semibold text-gray-700">
                  {idx + 1}
                </span>
                <span>{chapter.title}</span>
              </Link>
            )}
          </li>
        ))}
      </ol>

      {(series.prev || series.next) && (
        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-indigo-100 pt-4 sm:grid-cols-2">
          <div>
            {series.prev && (
              <Link
                href={`/post/${series.prev.slug}`}
                locale={locale}
                onClick={() => handleSeriesClick(series.prev.slug, 'prev')}
                className="group flex flex-col rounded-lg border border-gray-200 bg-white p-3 transition-colors hover:border-indigo-300 hover:bg-indigo-50/40"
              >
                <span className="text-xs font-medium text-gray-500">
                  ← {isEn ? 'Previous' : 'Anterior'}
                </span>
                <span className="mt-0.5 text-sm font-semibold text-gray-900 group-hover:text-indigo-700 line-clamp-2">
                  {series.prev.title}
                </span>
              </Link>
            )}
          </div>
          <div>
            {series.next && (
              <Link
                href={`/post/${series.next.slug}`}
                locale={locale}
                onClick={() => handleSeriesClick(series.next.slug, 'next')}
                className="group flex flex-col rounded-lg border border-gray-200 bg-white p-3 text-right transition-colors hover:border-indigo-300 hover:bg-indigo-50/40"
              >
                <span className="text-xs font-medium text-gray-500">
                  {isEn ? 'Next' : 'Siguiente'} →
                </span>
                <span className="mt-0.5 text-sm font-semibold text-gray-900 group-hover:text-indigo-700 line-clamp-2">
                  {series.next.title}
                </span>
              </Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

export default SeriesNav;
