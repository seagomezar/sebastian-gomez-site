import { useEffect, useState } from 'react';

function TableOfContents({ headings = [], locale = 'es' }) {
  const [activeId, setActiveId] = useState(headings[0]?.id || '');
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const isValid = Array.isArray(headings) && headings.length >= 2;
  const headingIdsKey = isValid ? headings.map((h) => h.id).join('|') : '';

  useEffect(() => {
    if (!isValid) return undefined;

    setActiveId(headings[0]?.id || '');

    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter(Boolean);

    if (elements.length === 0) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible?.target?.id) {
          setActiveId(visible.target.id);
        }
      },
      {
        rootMargin: '-80px 0px -65% 0px',
        threshold: 0.1,
      }
    );

    elements.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
    };
  }, [isValid, headingIdsKey]);

  if (!isValid) {
    return null;
  }

  const isEn = locale === 'en';
  const title = isEn ? 'On this page' : 'Contenido';
  const toggleLabel = isEn
    ? isMobileOpen
      ? 'Hide table of contents'
      : 'Show table of contents'
    : isMobileOpen
      ? 'Ocultar contenido'
      : 'Mostrar contenido';

  const handleLinkClick = (event, id) => {
    setActiveId(id);
    if (typeof document === 'undefined') return;
    const target = document.getElementById(id);
    if (!target) return;

    event.preventDefault();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }

    if (typeof window !== 'undefined' && window.history?.replaceState) {
      window.history.replaceState(null, '', `#${id}`);
    }
  };

  return (
    <nav
      aria-label={title}
      className="mb-8 rounded-lg border border-gray-200 bg-gray-50 p-4"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-gray-900 flex items-center gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4 text-pink-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 6h16M4 12h12M4 18h8"
            />
          </svg>
          <span>{title}</span>
        </p>
        <button
          type="button"
          onClick={() => setIsMobileOpen((prev) => !prev)}
          aria-expanded={isMobileOpen}
          aria-controls="toc-heading-list"
          aria-label={toggleLabel}
          className="md:hidden inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-pink-500"
        >
          <span>{isMobileOpen ? (isEn ? 'Hide' : 'Ocultar') : (isEn ? 'Show' : 'Ver')}</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-4 w-4 transition-transform ${isMobileOpen ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      <ol
        id="toc-heading-list"
        className={`mt-3 space-y-1.5 !list-none !pl-0 ${isMobileOpen ? 'block' : 'hidden md:block'}`}
      >
        {headings.map((heading) => {
          const isActive = activeId === heading.id;
          const isSubHeading = heading.level === 3;

          return (
            <li
              key={heading.id}
              className={isSubHeading ? 'pl-4' : ''}
            >
              <a
                href={`#${heading.id}`}
                onClick={(e) => handleLinkClick(e, heading.id)}
                aria-current={isActive ? 'location' : undefined}
                className={`block border-l-2 py-0.5 pl-3 text-sm transition-colors ${
                  isActive
                    ? 'border-pink-600 font-semibold text-pink-600'
                    : 'border-transparent text-gray-700 hover:border-gray-300 hover:text-pink-600'
                }`}
              >
                {heading.text}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default TableOfContents;
