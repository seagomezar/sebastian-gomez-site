import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';

import { getSimilarPosts, getRecentPosts } from '../services';
import { formatDate } from '../lib/formatDate';

function PostWidget({
  categories,
  slug,
  recentPosts,
  relatedPosts: initialRelatedPosts,
  locale = 'es',
}) {
  const initialPosts = slug ? initialRelatedPosts : recentPosts;
  const [relatedPosts, setRelatedPosts] = useState(
    Array.isArray(initialPosts) ? initialPosts : []
  );

  useEffect(() => {
    if (Array.isArray(initialPosts)) {
      setRelatedPosts(initialPosts);
      return;
    }

    let isMounted = true;
    if (slug) {
      getSimilarPosts(categories, slug).then((result) => {
        if (isMounted) {
          setRelatedPosts(result || []);
        }
      });
    } else {
      getRecentPosts().then((result) => {
        if (isMounted) {
          setRelatedPosts(result || []);
        }
      });
    }
    return () => {
      isMounted = false;
    };
  }, [slug, initialPosts]);

  return (
    <div className="bg-white shadow-lg rounded-lg p-8 pb-12 mb-8">
      <h3 className="text-xl mb-8 font-semibold border-b pb-4">
        {slug ? 'Related Posts' : 'Recent Posts'}
      </h3>
      {relatedPosts.map((post, index) => (
        <div key={post.slug || index} className="flex items-center w-full mb-4">
          <div className="w-16 flex-none">
            {post.featuredImage?.url && (
              <Image
                alt={post.title}
                height={60}
                width={60}
                sizes="60px"
                className="align-middle rounded-full w-[60px] h-[60px] object-cover"
                src={post.featuredImage.url}
              />
            )}
          </div>
          <div className="flex-grow ml-4">
            <p className="text-gray-600 font-xs">
              <time dateTime={post.createdAt}>
                {formatDate(post.createdAt, locale)}
              </time>
            </p>
            <Link
              href={`/post/${post.slug}`}
              className="text-md"
            >
              {post.title}
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}

export default PostWidget;
