// AdSense gating & native DOM script loader.
// Both the client (publisher) ID and the ad slot ID must be present and non-placeholder,
// and the route must not be excluded (e.g. /conferences/[slug] never loads AdSense).

export const PLACEHOLDER_CLIENT = 'ca-pub-XXXXXXXXX';
export const PLACEHOLDER_SLOT = 'XXXXXXXXX';
export const ADSENSE_SCRIPT_ID = 'google-adsense-script';
export const ADSENSE_SCRIPT_BASE_URL = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

// Routes where AdSense must never run (stripped of optional /es or /en locale prefix).
const EXCLUDED_ROUTE_PATTERNS = [/^\/conferences(\/|$)/i];

const normalizePathname = (pathname) => {
  if (typeof pathname !== 'string') {
    return '';
  }
  const withoutQuery = pathname.split(/[?#]/)[0].trim();
  if (!withoutQuery) {
    return '';
  }
  return withoutQuery.replace(/^\/(es|en)(?=\/|$)/i, '') || '/';
};

export const isAdSenseRouteAllowed = (pathname) => {
  const normalized = normalizePathname(pathname);
  if (!normalized) {
    return true;
  }
  return !EXCLUDED_ROUTE_PATTERNS.some((pattern) => pattern.test(normalized));
};

export const isAdSenseEnabled = ({ nodeEnv, clientId, slotId, pathname } = {}) => Boolean(
  nodeEnv === 'production'
    && clientId && clientId !== PLACEHOLDER_CLIENT
    && slotId && slotId !== PLACEHOLDER_SLOT
    && isAdSenseRouteAllowed(pathname),
);

export const getAdSenseScriptSrc = (clientId) => (
  `${ADSENSE_SCRIPT_BASE_URL}?client=${encodeURIComponent(clientId)}`
);

// Idempotent native DOM loader: avoids next/script's `data-nscript` attribute
// (which Google AdSense rejects) and guarantees the script is injected at most once.
export const loadAdSenseScript = (clientId) => {
  if (typeof document === 'undefined' || !clientId || clientId === PLACEHOLDER_CLIENT) {
    return null;
  }

  const existing = document.getElementById(ADSENSE_SCRIPT_ID)
    || document.querySelector(`script[src*="${ADSENSE_SCRIPT_BASE_URL}"]`);

  if (existing) {
    return existing;
  }

  const script = document.createElement('script');
  script.id = ADSENSE_SCRIPT_ID;
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = getAdSenseScriptSrc(clientId);
  document.head.appendChild(script);
  return script;
};
