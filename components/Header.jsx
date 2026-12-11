import React, { useState, useEffect } from 'react';

import Link from 'next/link';
import { getCategories } from '../services';
import CategoryList from './CategoryList';

function Header({ categories: initialCategories }) {
  const [categories, setCategories] = useState(
    Array.isArray(initialCategories) ? initialCategories : []
  );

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
  }, [initialCategories]);

  return (
    <header className="container mx-auto px-4 sm:px-6 lg:px-8 mb-8">
      <div className="border-b w-full inline-block border-blue-400 py-8">
        <div className="flex justify-between items-center">
          <div>
            <Link href="/">
              <span className="cursor-pointer font-bold text-3xl text-white min-w-200 max-w-330">
                Sebastian Gomez
              </span>
            </Link>
          </div>
          <div>
            <CategoryList categories={categories} />
          </div>
        </div>
      </div>
    </header>
  );
}

export default Header;
