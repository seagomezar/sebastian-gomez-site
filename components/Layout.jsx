import React from 'react';
import Header from './Header';
import Footer from './Footer';
import CookieConsent from './CookieConsent';

const extractBlogCategories = (children) => {
  let found;
  React.Children.forEach(children, (child) => {
    if (found !== undefined || !React.isValidElement(child)) return;
    const props = child.props || {};
    if (Array.isArray(props.navCategories)) {
      found = props.navCategories;
      return;
    }
    if (
      Array.isArray(props.categories) &&
      !props.projects &&
      !props.categories.some((item) => item && 'categoryName' in item)
    ) {
      found = props.categories;
    }
  });
  return found;
};

function Layout({ children, categories }) {
  const resolvedCategories =
    categories !== undefined ? categories : extractBlogCategories(children);

  return (
    <>
      <a href="#main-content" className="skip-link absolute -top-96 left-0 bg-white p-4 focus:top-0 z-50">Skip to content</a>
      <Header categories={resolvedCategories} />
      <main id="main-content">
        {children}
      </main>
      <Footer categories={resolvedCategories} />
      <CookieConsent />
    </>
  );
}

export default Layout;
