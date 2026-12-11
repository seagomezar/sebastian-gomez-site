import { useState, useEffect, useRef } from 'react';
import { submitComment } from '../services';
import * as ga from '../lib/analytics';

const TURNSTILE_SCRIPT_ID = 'cloudflare-turnstile-script';
const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

const readStorageItem = (key) => {
  try {
    return window.localStorage.getItem(key) || '';
  } catch {
    return '';
  }
};

const writeStorageItem = (key, value) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private mode errors
  }
};

const removeStorageItem = (key) => {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
};

function CommentsForm({ slug }) {
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [website, setWebsite] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    comment: '',
    storeData: false,
  });

  const turnstileContainerRef = useRef(null);
  const turnstileWidgetIdRef = useRef(null);
  const successTimerRef = useRef(null);

  useEffect(() => {
    const savedName = readStorageItem('name');
    const savedEmail = readStorageItem('email');
    setFormData((prevState) => ({
      ...prevState,
      name: savedName,
      email: savedEmail,
      storeData: Boolean(savedName || savedEmail),
    }));

    return () => {
      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!turnstileSiteKey || typeof window === 'undefined') {
      return undefined;
    }

    let cancelled = false;
    let scriptEl = null;

    const renderWidget = () => {
      if (
        cancelled
        || !turnstileContainerRef.current
        || !window.turnstile
        || typeof window.turnstile.render !== 'function'
        || turnstileWidgetIdRef.current !== null
      ) {
        return;
      }

      turnstileWidgetIdRef.current = window.turnstile.render(turnstileContainerRef.current, {
        sitekey: turnstileSiteKey,
        callback: (token) => {
          if (!cancelled) {
            setTurnstileToken(token || '');
            setErrorMessage('');
          }
        },
        'expired-callback': () => {
          if (!cancelled) {
            setTurnstileToken('');
          }
        },
        'error-callback': () => {
          if (!cancelled) {
            setTurnstileToken('');
          }
        },
      });
    };

    if (window.turnstile && typeof window.turnstile.render === 'function') {
      renderWidget();
    } else {
      scriptEl = document.getElementById(TURNSTILE_SCRIPT_ID)
        || document.querySelector('script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]');

      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = TURNSTILE_SCRIPT_ID;
        scriptEl.src = TURNSTILE_SCRIPT_SRC;
        scriptEl.async = true;
        scriptEl.defer = true;
        document.head.appendChild(scriptEl);
      }

      scriptEl.addEventListener('load', renderWidget);
    }

    return () => {
      cancelled = true;
      if (scriptEl) {
        scriptEl.removeEventListener('load', renderWidget);
      }
      if (
        turnstileWidgetIdRef.current !== null
        && window.turnstile
        && typeof window.turnstile.remove === 'function'
      ) {
        window.turnstile.remove(turnstileWidgetIdRef.current);
      }
      turnstileWidgetIdRef.current = null;
    };
  }, [turnstileSiteKey]);

  const resetTurnstile = () => {
    if (
      turnstileWidgetIdRef.current !== null
      && typeof window !== 'undefined'
      && window.turnstile
      && typeof window.turnstile.reset === 'function'
    ) {
      window.turnstile.reset(turnstileWidgetIdRef.current);
    }
    setTurnstileToken('');
  };

  const onInputChange = (e) => {
    const { target } = e;
    if (target.type === 'checkbox') {
      setFormData((prevState) => ({
        ...prevState,
        [target.name]: target.checked,
      }));
    } else {
      setFormData((prevState) => ({
        ...prevState,
        [target.name]: target.value,
      }));
    }
  };

  const handlePostSubmission = async () => {
    if (isSubmitting) {
      return;
    }

    setErrorMessage('');
    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedComment = formData.comment.trim();
    const { storeData } = formData;

    if (!trimmedName || !trimmedEmail || !trimmedComment) {
      setErrorMessage('All fields are mandatory.');
      return;
    }

    if (turnstileSiteKey && !turnstileToken) {
      setErrorMessage('Please complete the verification challenge.');
      return;
    }

    const commentObj = {
      name: trimmedName,
      email: trimmedEmail,
      comment: trimmedComment,
      slug,
      website,
    };

    if (turnstileSiteKey) {
      commentObj.turnstileToken = turnstileToken;
    }

    if (storeData) {
      writeStorageItem('name', trimmedName);
      writeStorageItem('email', trimmedEmail);
    } else {
      removeStorageItem('name');
      removeStorageItem('email');
    }

    setIsSubmitting(true);

    try {
      const res = await submitComment(commentObj);
      const isSuccess = Boolean(
        res
        && res.ok !== false
        && (res.ok === true || res.createComment || res.id),
      );

      if (isSuccess) {
        ga.event({
          action: 'comment_submit',
          category: 'engagement',
          label: slug,
        });
        setFormData((prevState) => ({
          ...prevState,
          name: storeData ? prevState.name : '',
          email: storeData ? prevState.email : '',
          comment: '',
        }));
        setShowSuccessMessage(true);
        resetTurnstile();

        if (successTimerRef.current) {
          clearTimeout(successTimerRef.current);
        }
        successTimerRef.current = setTimeout(() => {
          setShowSuccessMessage(false);
        }, 3000);
      } else {
        setErrorMessage(res?.error || 'Unable to submit comment. Please try again.');
        resetTurnstile();
      }
    } catch {
      setErrorMessage('Unable to submit comment. Please try again.');
      resetTurnstile();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white shadow-lg rounded-lg p-8 pb-12 mb-8">
      <h3 className="text-xl mb-8 font-semibold border-b pb-4">
        Leave a Reply
      </h3>

      {/* Hidden honeypot field: real users never see or fill it; bots often auto-fill it. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-5000px' }}>
        <label htmlFor="comment-website">Leave this field empty</label>
        <input
          type="text"
          id="comment-website"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 mb-4">
        <textarea
          value={formData.comment}
          onChange={onInputChange}
          className="p-4 outline-none w-full rounded-lg h-40 focus:ring-2 focus:ring-gray-200 bg-gray-100 text-gray-700"
          name="comment"
          placeholder="Comment"
          maxLength={2000}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        <input
          type="text"
          value={formData.name}
          onChange={onInputChange}
          className="py-2 px-4 outline-none w-full rounded-lg focus:ring-2 focus:ring-gray-200 bg-gray-100 text-gray-700"
          placeholder="Name"
          name="name"
          maxLength={100}
        />
        <input
          type="email"
          value={formData.email}
          onChange={onInputChange}
          className="py-2 px-4 outline-none w-full rounded-lg focus:ring-2 focus:ring-gray-200 bg-gray-100 text-gray-700"
          placeholder="Email"
          name="email"
          maxLength={254}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 mb-4">
        <div>
          <input
            checked={formData.storeData}
            onChange={onInputChange}
            type="checkbox"
            id="storeData"
            name="storeData"
            value="true"
          />
          <label
            className="text-gray-600 cursor-pointer"
            htmlFor="storeData"
          >
            {' '}
            Save my name, email in this browser for the next time I
            comment.
          </label>
        </div>
      </div>

      {turnstileSiteKey && (
        <div
          ref={turnstileContainerRef}
          data-testid="turnstile-container"
          className="mb-4"
        />
      )}

      {errorMessage && (
        <p role="alert" className="text-xs text-red-500 mb-4">
          {errorMessage}
        </p>
      )}

      <div className="mt-8">
        <button
          type="button"
          onClick={handlePostSubmission}
          disabled={isSubmitting}
          className="transition duration-500 ease hover:bg-indigo-900 disabled:opacity-50 disabled:cursor-not-allowed inline-block bg-pink-600 text-lg font-medium rounded-full text-white px-8 py-3 cursor-pointer"
        >
          {isSubmitting ? 'Submitting...' : 'Post Comment'}
        </button>
        {showSuccessMessage && (
          <span className="text-xl float-right font-semibold mt-3 text-green-500">
            Comment submitted for review
          </span>
        )}
      </div>
    </div>
  );
}

export default CommentsForm;
