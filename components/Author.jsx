import Image from 'next/image';

import { grpahCMSImageLoader } from '../util';

function Author({ author }) {
  if (!author) return null;

  return (
    <div className="text-center mt-20 mb-8 p-12 relative rounded-lg bg-black bg-opacity-20">
      {author.photo?.url && (
        <div className="absolute left-0 right-0 -top-14">
          <Image
            loader={grpahCMSImageLoader}
            alt={author.name || 'Sebastian Gomez'}
            height={100}
            width={100}
            sizes="100px"
            className="align-middle rounded-full"
            src={author.photo.url}
          />
        </div>
      )}
      <h3 className="text-white mt-4 mb-4 text-xl font-bold">
        {author.name}
      </h3>
      <p className="text-white text-lg">{author.bio}</p>
    </div>
  );
}

export default Author;
