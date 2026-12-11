import Image from 'next/image';
import Link from 'next/link';
import { formatDate } from '../lib/formatDate';

function FeaturedPostCard({ post, locale = 'es' }) {
  return (
    <div className="relative h-72">
      {post.featuredImage?.url && (
        <Image
          src={post.featuredImage.url}
          alt={post.title}
          fill
          className="rounded-lg object-cover shadow-md"
          sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 25vw"
        />
      )}
      <div className="absolute rounded-lg bg-center bg-gradient-to-b opacity-50 from-gray-400 via-gray-700 to-black w-full h-72" />
      <div className="flex flex-col rounded-lg p-4 items-center justify-center absolute w-full h-full">
        <p className="text-white mb-4 text-shadow font-semibold text-xs">
          <time dateTime={post.createdAt}>
            {formatDate(post.createdAt, locale)}
          </time>
        </p>
        <p className="text-white mb-4 text-shadow font-semibold text-2xl text-center">
          {post.title}
        </p>
        <div className="flex items-center absolute bottom-5 w-full justify-center">
          {post.author?.photo?.url && (
            <Image
              alt={post.author.name}
              height={30}
              width={30}
              sizes="30px"
              className="align-middle drop-shadow-lg rounded-full w-[30px] h-[30px] object-cover"
              src={post.author.photo.url}
            />
          )}
          <p className="inline align-middle text-white text-shadow ml-2 font-medium">
            {post.author.name}
          </p>
        </div>
      </div>
      <Link href={`/post/${post.slug}`} aria-label={`Read more about ${post.title}`}>
        <span className="cursor-pointer absolute w-full h-full" />
      </Link>
    </div>
  );
}

export default FeaturedPostCard;
