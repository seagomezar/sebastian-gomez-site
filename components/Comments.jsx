import { useEffect, useState } from 'react';

import { getComments } from '../services';
import { formatDate } from '../lib/formatDate';

function Comments({ slug, locale = 'es' }) {
  const [comments, setComments] = useState([]);

  useEffect(() => {
    let cancelled = false;
    setComments([]);

    if (!slug) {
      return () => {
        cancelled = true;
      };
    }

    getComments(slug)
      .then((result) => {
        if (!cancelled) {
          setComments(Array.isArray(result) ? result : []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setComments([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <div>
      {comments.length > 0 ? (
        <div className="bg-white shadow-lg rounded-lg p-8 pb-12 mb-8">
          <h3 className="text-xl mb-8 font-semibold border-b pb-4">
            {comments.length} Comments
          </h3>
          {comments.map((comment, index) => (
            <div
              key={`${comment.createdAt || 'comment'}-${index}`}
              className="border-b border-gray-100 mb-4 pb-4"
            >
              <p className="mb-4">
                <span className="font-semibold">{comment.name}</span>{' '}
                on {formatDate(comment.createdAt, locale)}
              </p>
              <p className="whitespace-pre-line break-words text-gray-600 w-full">
                {comment.comment}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div>0 Comments</div>
      )}
    </div>
  );
}

export default Comments;
