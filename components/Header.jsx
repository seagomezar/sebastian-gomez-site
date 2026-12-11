import { useState, useEffect, useCallback } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/router';
import { getCategories } from '../services';
import CategoryList from './CategoryList';
import SearchModal from './SearchModal';

function Header({ categories: initialCategories }) {
  const router = useRouter();
  const isEnglish = router?.locale === 'en';

  const [categories, setCategories] = useState(
    Array.isArray(initialCategories) ? initialCategories : []
  );
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const handleCloseSearch = useCallback(() => {
    setIsSearchOpen(false);
  }, []);

  useEffect(() => {
    if (Array.isArray(initialCategories)) {
      setCategories(initialCategories);
      return;
    }
    if (categories.length > 0) {
      return;
    }
    let isMounted = true;
    getCategories().then((newCategories) => {
      if (isMounted) {
        setCategories(newCategories || []);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [initialCategories, categories.length]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key && e.key.toLowerCase() === 'k') {
        const target = e.target;
        const tagName = target?.tagName?.toLowerCase();
        const isEditable =
          tagName === 'input' ||
          tagName === 'textarea' ||
          tagName === 'select' ||
          target?.isContentEditable;
        if (isEditable) {
          return;
        }
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header className="container mx-auto px-4 sm:px-6 lg:px-8 mb-8">
      <div className="border-b w-full inline-block border-blue-400 py-8">
        <div className="flex justify-between items-center gap-4">
          <div>
            <Link href="/">
              <span className="cursor-pointer font-bold text-2xl sm:text-3xl text-white min-w-200 max-w-330">
                Sebastian Gomez
              </span>
            </Link>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label={isEnglish ? 'Search articles (Cmd+K)' : 'Buscar artículos (Cmd+K)'}
              aria-haspopup="dialog"
              aria-expanded={isSearchOpen}
              className={[
                'inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-2',
                'rounded-full bg-white/10 hover:bg-white/20 border border-white/25',
                'px-3 py-1.5 sm:px-3.5 text-sm font-medium text-white',
                'transition duration-200 cursor-pointer',
                'focus:outline-none focus:ring-2 focus:ring-pink-400',
              ].join(' ')}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4 text-white/90"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z"
                />
              </svg>
              <span className="hidden sm:inline">
                {isEnglish ? 'Search' : 'Buscar'}
              </span>
              <kbd className="hidden md:inline-flex items-center rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-semibold text-white/90 border border-white/20">
                ⌘K
              </kbd>
            </button>
            <CategoryList categories={categories} />
          </div>
        </div>
      </div>
      <SearchModal isOpen={isSearchOpen} onClose={handleCloseSearch} />
    </header>
  );
}

export default Header;
