import { useEffect, useMemo } from 'react';
import moment from 'moment';
import Prism from 'prismjs';
import Image from 'next/image';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import SocialShare from './SocialShare';
import Applause from './Applause';
import getContentFragment from '../services/parsing';

const RAW_FILENAME_PATTERN = /\.(png|jpe?g|gif|webp|svg|avif)$/i;

function getAccessibleAlt(candidate, fallback) {
  if (typeof candidate === 'string') {
    const trimmed = candidate.trim();
    if (trimmed && !RAW_FILENAME_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }
  return fallback;
}

function AuthorInfo({ author }) {
  if (!author) return null;

  return (
    <div className="hidden md:flex items-center justify-center lg:mb-0 lg:w-auto mr-8">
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
      <p className="inline align-middle text-gray-700 ml-2 font-medium text-lg">
        {author.name}
      </p>
    </div>
  );
}

function PostDate({ createdAt, updatedAt }) {
  return (
    <div className="font-medium text-gray-700">
      <div className="flex items-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-6 w-6 inline mr-2 text-pink-500"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
        <time
          dateTime={createdAt}
          className="align-middle"
          suppressHydrationWarning
        >
          {moment(createdAt).format('MMM DD, YYYY')}
        </time>
      </div>
      {updatedAt && (
        <div className="text-gray-600 text-sm mt-1 ml-8" suppressHydrationWarning>
          Updated:{' '}
          <time dateTime={updatedAt} suppressHydrationWarning>
            {moment(updatedAt).format('MMM DD, YYYY')}
          </time>
        </div>
      )}
    </div>
  );
}

function PostDetail({ post, locale = 'es' }) {
  const rawChildren = post.content?.raw?.children || [];

  useEffect(() => {
    if (typeof window !== 'undefined') {
      Prism.highlightAll();
    }
  }, [post.content?.raw]);

  const renderedContent = useMemo(
    () =>
      rawChildren.map((typeObj, index) => {
        const children = (typeObj.children || []).map((item, itemindex) =>
          getContentFragment(itemindex, item.text, item, item.type)
        );
        return getContentFragment(index, children, typeObj, typeObj.type);
      }),
    [rawChildren]
  );

  const heroAlt = getAccessibleAlt(
    post.featuredImage?.alt || post.featuredImage?.title,
    post.title
  );

  return (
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
        <div className="flex items-center mb-8 w-full">
          <AuthorInfo author={post.author} />
          <PostDate createdAt={post.createdAt} updatedAt={post.updatedAt} />
        </div>
        <h1 className="mb-8 text-3xl font-semibold">{post.title}</h1>
        {renderedContent}
        <SocialShare
          url={post.slug}
          locale={locale}
          media={post.featuredImage?.url || ''}
          title={post.title}
        />
        <Applause slug={post.slug} />
      </div>
    </article>
  );
}

export default PostDetail;
