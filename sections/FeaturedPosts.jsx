import React, { useState, useEffect } from 'react';
import Carousel from 'react-multi-carousel';
import 'react-multi-carousel/lib/styles.css';

import FeaturedPostCard from '../components/FeaturedPostCard';
import { getFeaturedPosts } from '../services';

const responsive = {
  superLargeDesktop: {
    breakpoint: { max: 4000, min: 1024 },
    items: 5,
  },
  desktop: {
    breakpoint: { max: 1024, min: 768 },
    items: 3,
  },
  tablet: {
    breakpoint: { max: 768, min: 640 },
    items: 2,
  },
  mobile: {
    breakpoint: { max: 640, min: 0 },
    items: 1,
  },
};

function FeaturedPosts({ featuredPosts: initialFeaturedPosts }) {
  const hasInitial = Array.isArray(initialFeaturedPosts);
  const [featuredPosts, setFeaturedPosts] = useState(
    hasInitial ? initialFeaturedPosts : []
  );
  const [dataLoaded, setDataLoaded] = useState(hasInitial);

  useEffect(() => {
    if (Array.isArray(initialFeaturedPosts)) {
      setFeaturedPosts(initialFeaturedPosts);
      setDataLoaded(true);
      return;
    }
    let isMounted = true;
    getFeaturedPosts().then((result) => {
      if (isMounted) {
        setFeaturedPosts(result || []);
        setDataLoaded(true);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [initialFeaturedPosts]);

  const CustomLeftArrow = ({ onClick }) => (
    <button
      type="button"
      onClick={onClick}
      aria-label="Post destacado anterior"
      className="absolute arrow-btn left-0 text-center py-3 cursor-pointer bg-pink-600 rounded-full"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-6 text-white w-full"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          d="M10 19l-7-7m0 0l7-7m-7 7h18"
        />
      </svg>
    </button>
  );

  const CustomRightArrow = ({ onClick }) => (
    <button
      type="button"
      onClick={onClick}
      aria-label="Siguiente post destacado"
      className="absolute arrow-btn right-0 text-center py-3 cursor-pointer bg-pink-600 rounded-full"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-6 text-white w-full"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          d="M14 5l7 7m0 0l-7 7m7-7H3"
        />
      </svg>
    </button>
  );

  return (
    <div className="mb-8 min-h-[288px]">
      {dataLoaded && featuredPosts.length > 0 && (
        <Carousel
          ssr
          deviceType="superLargeDesktop"
          infinite
          customLeftArrow={<CustomLeftArrow />}
          customRightArrow={<CustomRightArrow />}
          responsive={responsive}
          itemClass="px-4"
        >
          {featuredPosts.map((post, index) => (
            <FeaturedPostCard key={post.slug || index} post={post} />
          ))}
        </Carousel>
      )}
    </div>
  );
}

export default FeaturedPosts;
