import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FaGithub, FaLinkedin, FaXTwitter } from 'react-icons/fa6';
import { getCategories } from '../services';
import * as ga from '../lib/analytics';

const LINKEDIN_URL = 'https://www.linkedin.com/in/sebastian-gomez-frontend/';
const GITHUB_URL = 'https://github.com/seagomezar';
const X_URL = 'https://x.com/sebasgojs';

const COPY = {
  es: {
    bio: 'Google Developer Expert en Web Technologies, Engineering Manager en Twilio y MSc en Ingeniería de Sistemas. Autor y conferencista sobre ingeniería web e inteligencia artificial.',
    categoriesHeading: 'Categorías',
    categoriesNavLabel: 'Categorías del blog',
    siteLinksHeading: 'Explorar',
    siteLinksNavLabel: 'Enlaces principales del sitio',
    about: 'Sobre mí',
    talks: 'Conferencias',
    portfolio: 'Portafolio',
    rss: 'RSS Feed',
    llms: 'llms.txt',
    sitemap: 'Sitemap',
    contactHeading: 'Contacto y Colaboración',
    ctaPrompt: '¿Buscas un speaker, mentoría o consultoría en IA/Web?',
    ctaPrimary: 'Conectar en LinkedIn',
    ctaSecondary: 'Ver conferencias',
    rights: 'Todos los derechos reservados.',
  },
  en: {
    bio: 'Google Developer Expert in Web Technologies, Engineering Manager at Twilio, and MSc in Systems Engineering. Author and speaker on web engineering and applied AI.',
    categoriesHeading: 'Categories',
    categoriesNavLabel: 'Blog categories',
    siteLinksHeading: 'Explore',
    siteLinksNavLabel: 'Primary site links',
    about: 'About',
    talks: 'Talks',
    portfolio: 'Portfolio',
    rss: 'RSS Feed',
    llms: 'llms.txt',
    sitemap: 'Sitemap',
    contactHeading: 'Contact & Collaboration',
    ctaPrompt: 'Looking for a speaker, mentoring, or AI/Web consulting?',
    ctaPrimary: 'Connect on LinkedIn',
    ctaSecondary: 'View talks',
    rights: 'All rights reserved.',
  },
};

function Footer({ categories: initialCategories }) {
  const router = useRouter();
  const isEnglish = router?.locale === 'en';
  const copy = isEnglish ? COPY.en : COPY.es;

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
    getCategories()
      .then((newCategories) => {
        if (isMounted) {
          setCategories(Array.isArray(newCategories) ? newCategories : []);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [initialCategories, categories.length]);

  const handleContactCtaClick = () => {
    ga.event({
      action: 'contact_cta_click',
      category: 'conversion',
      label: 'footer',
    });
  };

  return (
    <footer className="mt-16 border-t border-white/15 bg-slate-950/75 backdrop-blur-md text-slate-200">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand & E-E-A-T Bio */}
          <div className="lg:col-span-4 space-y-4">
            <Link
              href="/"
              className="inline-block text-2xl font-bold text-white hover:text-pink-400 transition"
            >
              Sebastian Gomez
            </Link>
            <p className="text-sm leading-relaxed text-slate-300">
              {copy.bio}
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub de Sebastian Gomez"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-slate-100 hover:bg-pink-600 hover:text-white transition"
              >
                <FaGithub className="h-5 w-5" aria-hidden="true" />
              </a>
              <a
                href={LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn de Sebastian Gomez"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-slate-100 hover:bg-pink-600 hover:text-white transition"
              >
                <FaLinkedin className="h-5 w-5" aria-hidden="true" />
              </a>
              <a
                href={X_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="X (@sebasgojs) de Sebastian Gomez"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-slate-100 hover:bg-pink-600 hover:text-white transition"
              >
                <FaXTwitter className="h-5 w-5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* SSR Blog Categories */}
          <div className="lg:col-span-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white mb-4">
              {copy.categoriesHeading}
            </h3>
            <nav aria-label={copy.categoriesNavLabel}>
              <ul className="space-y-2">
                {categories.map((category, index) => (
                  <li key={category.slug || index}>
                    <Link
                      href={`/category/${category.slug}`}
                      className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-pink-400 transition py-0.5"
                    >
                      <span>{category.name}</span>
                      {typeof category.count === 'number' && (
                        <span className="text-xs text-slate-400">
                          ({category.count})
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {/* Key Site & Feed Links */}
          <div className="lg:col-span-2">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white mb-4">
              {copy.siteLinksHeading}
            </h3>
            <nav aria-label={copy.siteLinksNavLabel}>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link
                    href="/about"
                    className="inline-block text-slate-300 hover:text-pink-400 transition py-0.5"
                  >
                    {copy.about}
                  </Link>
                </li>
                <li>
                  <Link
                    href="/talks"
                    className="inline-block text-slate-300 hover:text-pink-400 transition py-0.5"
                  >
                    {copy.talks}
                  </Link>
                </li>
                <li>
                  <Link
                    href="/portafolio"
                    className="inline-block text-slate-300 hover:text-pink-400 transition py-0.5"
                  >
                    {copy.portfolio}
                  </Link>
                </li>
                <li>
                  {/* Raw XML/text documents must use full navigation instead of Next SPA Link */}
                  {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                  <a
                    href="/rss.xml"
                    className="inline-block text-slate-300 hover:text-pink-400 transition py-0.5"
                  >
                    {copy.rss}
                  </a>
                </li>
                <li>
                  {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                  <a
                    href="/llms.txt"
                    className="inline-block text-slate-300 hover:text-pink-400 transition py-0.5"
                  >
                    {copy.llms}
                  </a>
                </li>
                <li>
                  {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                  <a
                    href="/sitemap.xml"
                    className="inline-block text-slate-300 hover:text-pink-400 transition py-0.5"
                  >
                    {copy.sitemap}
                  </a>
                </li>
              </ul>
            </nav>
          </div>

          {/* Contact Conversion Block */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              {copy.contactHeading}
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              {copy.ctaPrompt}
            </p>
            <div className="flex flex-col sm:flex-row lg:flex-col gap-3">
              <a
                href={LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleContactCtaClick}
                className="inline-flex items-center justify-center rounded-full bg-pink-600 hover:bg-pink-700 px-5 py-2.5 text-sm font-semibold text-white transition shadow-sm"
              >
                {copy.ctaPrimary}
              </a>
              <Link
                href="/talks"
                onClick={handleContactCtaClick}
                className="inline-flex items-center justify-center rounded-full border border-white/30 hover:border-pink-400 hover:text-pink-300 px-5 py-2.5 text-sm font-semibold text-white transition"
              >
                {copy.ctaSecondary}
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} Sebastian Gomez. {copy.rights}
          </p>
          <p className="text-slate-400">@sebasgojs</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
