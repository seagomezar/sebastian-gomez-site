import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import {
  isAdSenseEnabled,
  isAdSenseRouteAllowed,
  loadAdSenseScript,
} from '../lib/ads';

const FALLBACK_TIMEOUT_MS = 3000;

function AdWidget() {
  const router = useRouter();
  const [showFallback, setShowFallback] = useState(false);
  const hasPushedRef = useRef(false);
  const insRef = useRef(null);

  const clientId = process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID;
  const slotId = process.env.NEXT_PUBLIC_ADSENSE_AD_SLOT_ID;
  const routeAllowed = isAdSenseRouteAllowed(router?.pathname)
    && isAdSenseRouteAllowed(router?.asPath);

  // Require production + valid client & slot IDs + allowed route (never /conferences/[slug]).
  const adsEnabled = routeAllowed && isAdSenseEnabled({
    nodeEnv: process.env.NODE_ENV,
    clientId,
    slotId,
    pathname: router?.pathname || router?.asPath,
  });

  useEffect(() => {
    if (!routeAllowed) {
      return undefined;
    }

    if (!adsEnabled) {
      setShowFallback(true);
      return undefined;
    }

    let cancelled = false;
    let fallbackTimer;

    const pushAdSlot = () => {
      if (cancelled || hasPushedRef.current) {
        return;
      }
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
        hasPushedRef.current = true;
      } catch {
        if (!cancelled) {
          setShowFallback(true);
        }
      }
    };

    const script = loadAdSenseScript(clientId);

    const handleScriptError = () => {
      if (!cancelled) {
        setShowFallback(true);
      }
    };

    if (window.adsbygoogle && window.adsbygoogle.loaded) {
      pushAdSlot();
    } else if (script) {
      pushAdSlot();
      script.addEventListener('error', handleScriptError);
      fallbackTimer = setTimeout(() => {
        if (cancelled) {
          return;
        }
        const adStatus = insRef.current?.getAttribute('data-ad-status');
        if (!window.adsbygoogle?.loaded && adStatus !== 'filled') {
          setShowFallback(true);
        }
      }, FALLBACK_TIMEOUT_MS);
    } else {
      setShowFallback(true);
    }

    return () => {
      cancelled = true;
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
      }
      if (script) {
        script.removeEventListener('error', handleScriptError);
      }
    };
  }, [adsEnabled, clientId, routeAllowed]);

  if (!routeAllowed) {
    return null;
  }

  return (
    <div className="mb-8">
      <h3 className="text-xl mb-3 font-semibold border-b pb-3">
        Advertisements
      </h3>
      {/* Explicit min-h-[250px] wrapper reserves slot space to prevent CLS on ad fill or fallback. */}
      <div
        className="min-h-[250px] w-full flex items-center justify-center overflow-hidden"
        data-testid="ad-slot-container"
      >
        {showFallback ? (
          <div className="w-full min-h-[250px] flex flex-col items-center justify-center bg-gray-100 border border-gray-300 rounded-lg p-6 text-center text-gray-600">
            <p className="text-sm">
              Advertisement space
            </p>
            <p className="text-xs mt-2 opacity-75">
              {process.env.NODE_ENV !== 'production'
                ? 'Ads are only shown in production'
                : 'Ad content temporarily unavailable'}
            </p>
          </div>
        ) : (
          <ins
            ref={insRef}
            className="adsbygoogle w-full"
            style={{ display: 'block', minHeight: '250px' }}
            data-ad-client={clientId}
            data-ad-slot={slotId}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        )}
      </div>
    </div>
  );
}

export default AdWidget;
