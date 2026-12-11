import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { ANALYTICS_CONSENT_STORAGE_KEY, setAnalyticsConsent } from '../lib/analytics';

const CONSENT_COPY = {
  es: {
    ariaLabel: 'Preferencias de cookies',
    message:
      'Usamos cookies de analítica y publicidad para mejorar tu experiencia y medir el rendimiento de nuestro contenido. Puedes aceptar o rechazar estas cookies en cualquier momento.',
    decline: 'Rechazar',
    accept: 'Aceptar',
  },
  en: {
    ariaLabel: 'Cookie preferences',
    message:
      'We use analytics and advertising cookies to improve your experience and measure content performance. You can accept or decline these cookies at any time.',
    decline: 'Decline',
    accept: 'Accept',
  },
};

function readStoredConsent() {
  try {
    return window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredConsent(value) {
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, value);
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions)
  }
}

function CookieConsent() {
  const router = useRouter();
  const locale = router?.locale === 'en' ? 'en' : 'es';
  const copy = CONSENT_COPY[locale];

  const [showBanner, setShowBanner] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const consentGiven = readStoredConsent();
    if (consentGiven === null) {
      setShowBanner(true);
    } else {
      // Synchronize returning consent via dataLayer queue so it is never dropped
      setAnalyticsConsent(consentGiven === 'true');
    }
    setIsLoading(false);
  }, []);

  const handleAccept = () => {
    writeStoredConsent('true');
    setAnalyticsConsent(true);
    setShowBanner(false);
  };

  const handleDecline = () => {
    writeStoredConsent('false');
    setAnalyticsConsent(false);
    setShowBanner(false);
  };

  if (isLoading || !showBanner) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label={copy.ariaLabel}
      className="fixed bottom-0 left-0 right-0 bg-gray-900 text-white p-4 z-50 shadow-lg"
    >
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex-1 text-sm">
          <p>{copy.message}</p>
        </div>
        <div className="flex gap-3 whitespace-nowrap">
          <button
            onClick={handleDecline}
            className="px-4 py-2 text-sm bg-gray-700 hover:bg-gray-600 rounded transition-colors cursor-pointer"
            type="button"
          >
            {copy.decline}
          </button>
          <button
            onClick={handleAccept}
            className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-500 rounded transition-colors cursor-pointer"
            type="button"
          >
            {copy.accept}
          </button>
        </div>
      </div>
    </div>
  );
}

export default CookieConsent;
