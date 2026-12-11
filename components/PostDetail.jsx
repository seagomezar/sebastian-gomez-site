import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import SocialShare from './SocialShare';
import Applause from './Applause';
import TableOfContents from './TableOfContents';
import SeriesNav from './SeriesNav';
import { formatDate } from '../lib/formatDate';
import getContentFragment, {
  estimateReadingTime,
  extractHeadings,
} from '../services/parsing';

const RAW_FILENAME_PATTERN = /\.(png|jpe?g|gif|webp|svg|avif)$/i;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function getAccessibleAlt(candidate, fallback) {
  if (typeof candidate === 'string') {
    const trimmed = candidate.trim();
    if (trimmed && !RAW_FILENAME_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }
  return fallback;
}

function hasMeaningfulUpdate(createdAt, updatedAt, locale) {
  if (!updatedAt) return false;
  const formattedUpdated = formatDate(updatedAt, locale);
  if (!formattedUpdated) return false;
  if (!createdAt) return true;

  const createdMs = Date.parse(createdAt);
  const updatedMs = Date.parse(updatedAt);
  if (Number.isNaN(createdMs) || Number.isNaN(updatedMs)) {
    return formattedUpdated !== formatDate(createdAt, locale);
  }

  return (
    updatedMs - createdMs >= ONE_DAY_MS &&
    formattedUpdated !== formatDate(createdAt, locale)
  );
}

function ReadingProgressBar({ locale = 'es' }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }

    let rafId = null;

    const updateProgress = () => {
      rafId = null;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const scrollHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (scrollHeight <= 0) {
        setProgress(0);
        return;
      }
      const next = Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100));
      setProgress(next);
    };

    const handleScroll = () => {
      if (rafId !== null) return;
      if (typeof window.requestAnimationFrame === 'function') {
        rafId = window.requestAnimationFrame(updateProgress);
      } else {
        updateProgress();
      }
    };

    updateProgress();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (rafId !== null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <div
      role="progressbar"
      aria-label={locale === 'en' ? 'Reading progress' : 'Progreso de lectura'}
      aria-valuenow={Math.round(progress)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="fixed top-0 left-0 h-1 bg-indigo-500 z-50 pointer-events-none transition-[width] duration-75 ease-out"
      style={{ width: `${progress}%` }}
    />
  );
}

function PostBreadcrumb({ post, locale = 'es' }) {
  const isEn = locale === 'en';
  const homeLabel = isEn ? 'Home' : 'Inicio';
  const primaryCategory = Array.isArray(post.categories)
    ? post.categories[0]
    : null;

  return (
    <nav aria-label="Breadcrumb" className="mb-5">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-gray-600 !list-none !pl-0">
        <li className="inline-flex items-center">
          <Link
            href="/"
            locale="es"
            className="text-gray-600 hover:text-pink-600 transition-colors"
          >
            {homeLabel}
          </Link>
        </li>
        {primaryCategory && (
          <>
            <li aria-hidden="true" className="text-gray-400 select-none">
              /
            </li>
            <li className="inline-flex items-center">
              <Link
                href={`/category/${primaryCategory.slug}`}
                locale="es"
                className="text-gray-600 hover:text-pink-600 transition-colors"
              >
                {primaryCategory.name}
              </Link>
            </li>
          </>
        )}
        <li aria-hidden="true" className="text-gray-400 select-none">
          /
        </li>
        <li className="min-w-0">
          <span
            aria-current="page"
            className="font-medium text-gray-900 line-clamp-1"
          >
            {post.title}
          </span>
        </li>
      </ol>
    </nav>
  );
}

function AuthorInfo({ author }) {
  if (!author) return null;

  return (
    <div className="hidden md:flex items-center justify-center lg:mb-0 lg:w-auto mr-6">
      {author.photo?.url && (
        <Image
          src={author.photo.url}
          alt={author.name || 'Sebastian Gomez'}
          width={32}
          height={32}
          sizes="32px"
          className="h-8 w-8 rounded-full object-cover object-center"
        />
      )}
      <p className="inline align-middle text-gray-700 ml-2 font-medium text-base">
        {author.name}
      </p>
    </div>
  );
}

function PostDate({ createdAt, updatedAt, locale = 'es' }) {
  const showUpdated = hasMeaningfulUpdate(createdAt, updatedAt, locale);
  const updatedLabel = locale === 'en' ? 'Updated:' : 'Actualizado:';

  return (
    <div className="font-medium text-gray-700 text-sm sm:text-base">
      <div className="flex items-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-5 w-5 inline mr-1.5 text-pink-500 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
        <time dateTime={createdAt} className="align-middle">
          {formatDate(createdAt, locale)}
        </time>
      </div>
      {showUpdated && (
        <div className="text-gray-600 text-xs sm:text-sm mt-1 ml-6">
          {updatedLabel}{' '}
          <time dateTime={updatedAt}>{formatDate(updatedAt, locale)}</time>
        </div>
      )}
    </div>
  );
}

function ReadingTimeBadge({ minutes, locale = 'es' }) {
  const label =
    locale === 'en' ? `${minutes} min read` : `${minutes} min de lectura`;

  return (
    <div className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-4 w-4 text-indigo-500 shrink-0"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <span>{label}</span>
    </div>
  );
}

function PostDetail({ post, locale = 'es', series = null }) {
  const rawContent = post.content?.raw;

  const headings = useMemo(() => extractHeadings(rawContent), [rawContent]);
  const readingMinutes = useMemo(
    () => estimateReadingTime(rawContent),
    [rawContent]
  );

  const renderedContent = useMemo(() => {
    const rawChildren = rawContent?.children || [];
    const headingCounts = new Map();
    return rawChildren.map((typeObj, index) => {
      const children = (typeObj.children || []).map((item, itemindex) =>
        getContentFragment(itemindex, item.text, item, item.type, { locale })
      );
      return getContentFragment(index, children, typeObj, typeObj.type, {
        headingCounts,
        locale,
      });
    });
  }, [rawContent, locale]);

  const heroAlt = getAccessibleAlt(
    post.featuredImage?.alt || post.featuredImage?.title,
    post.title
  );

  return (
    <>
      <ReadingProgressBar locale={locale} />
      <article className="bg-white shadow-lg rounded-lg lg:p-8 pb-12 mb-8">
        {post.featuredImage?.url && (
          <div className="relative overflow-hidden shadow-md mb-6 h-48 lg:h-64 rounded-t-lg lg:rounded-lg">
            <Image
              src={post.featuredImage.url}
              alt={heroAlt}
              fill
              priority
              fetchPriority="high"
              className="rounded-t-lg lg:rounded-lg object-contain object-center"
              sizes="(max-width: 1024px) 100vw, 768px"
            />
          </div>
        )}
        <div className="px-4 lg:px-0">
          <PostBreadcrumb post={post} locale={locale} />
          <SeriesNav series={series} locale={locale} variant="compact" />
          <div className="flex flex-wrap items-center gap-y-2 gap-x-4 mb-6 w-full">
            <AuthorInfo author={post.author} />
            <PostDate
              createdAt={post.createdAt}
              updatedAt={post.lastReviewedAt || post.updatedAt}
              locale={locale}
            />
            <ReadingTimeBadge minutes={readingMinutes} locale={locale} />
          </div>
          <h1 className="mb-8 text-3xl font-semibold text-gray-900">
            {post.title}
          </h1>
          <TableOfContents headings={headings} locale={locale} />
          {renderedContent}
          <SeriesNav series={series} locale={locale} variant="full" />
          <SocialShare
            url={post.slug}
            locale={locale}
            media={post.featuredImage?.url || ''}
            title={post.title}
          />
          <Applause slug={post.slug} />
        </div>
      </article>
    </>
  );
}

export default PostDetail;
