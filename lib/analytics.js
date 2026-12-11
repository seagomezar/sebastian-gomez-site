// Google Analytics utility functions
// Provides Consent Mode v2 compliant, queue-safe, and error-safe GA4 tracking

// Configuration
export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-HM718Q7C20';
export const isProduction = process.env.NODE_ENV === 'production';
export const isAnalyticsEnabled = Boolean(
  isProduction && GA_MEASUREMENT_ID && GA_MEASUREMENT_ID !== 'G-XXXXXXXXXX',
);

export const ANALYTICS_CONSENT_STORAGE_KEY = 'analytics-consent';

// EEA + UK + CH ISO 3166-1 alpha-2 country codes for Google Consent Mode v2
export const EEA_UK_CH_REGIONS = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
  'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO',
  'GB', 'CH',
];

// Synchronous inline bootstrap script for pages/_document.js <Head>.
// Runs BEFORE gtag/js loads so Consent Mode v2 defaults and returning user choices
// are always registered in window.dataLayer in the exact order Google requires.
export const CONSENT_MODE_INIT_SCRIPT = [
  '(function(){',
  'window.dataLayer=window.dataLayer||[];',
  'function gtag(){window.dataLayer.push(arguments);}',
  'window.gtag=window.gtag||gtag;',
  'var saved=null;',
  `try{saved=window.localStorage.getItem('${ANALYTICS_CONSENT_STORAGE_KEY}');}catch(e){}`,
  "window.gtag('consent','default',{",
  "analytics_storage:'denied',",
  "ad_storage:'denied',",
  "ad_user_data:'denied',",
  "ad_personalization:'denied',",
  `region:${JSON.stringify(EEA_UK_CH_REGIONS)},`,
  'wait_for_update:500',
  '});',
  "var defState=saved==='false'?'denied':'granted';",
  "window.gtag('consent','default',{",
  'analytics_storage:defState,',
  'ad_storage:defState,',
  'ad_user_data:defState,',
  'ad_personalization:defState',
  '});',
  "if(saved==='true'||saved==='false'){",
  "var uState=saved==='true'?'granted':'denied';",
  "window.gtag('consent','update',{",
  'analytics_storage:uState,',
  'ad_storage:uState,',
  'ad_user_data:uState,',
  'ad_personalization:uState',
  '});',
  '}',
  '})();',
].join('');

// Debug logging for development
const debug = (message, data) => {
  if (!isProduction && typeof console !== 'undefined') {
    console.log(`[Analytics] ${message}`, data);
  }
};

// Queue-safe gtag dispatcher.
// Never silently drops calls if gtag/js has not finished loading yet:
// pushes the genuine `arguments` object onto window.dataLayer (required by Google's gtag.js).
function pushGtag() {
  if (typeof window === 'undefined') {
    return;
  }

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag === 'function') {
    window.gtag.apply(window, arguments);
  } else {
    window.dataLayer.push(arguments);
  }
}

const canTrack = () => typeof window !== 'undefined' && isAnalyticsEnabled;

// Initialize Google Analytics with Consent Mode v2 compatible settings
export const initGA = () => {
  if (!canTrack()) {
    debug('Analytics initialization skipped', {
      isProduction,
      measurementId: GA_MEASUREMENT_ID,
    });
    return;
  }

  try {
    pushGtag('js', new Date());
    pushGtag('config', GA_MEASUREMENT_ID, {
      allow_google_signals: false,
      send_page_view: true,
      cookie_flags: 'SameSite=Lax;Secure',
    });

    debug('Analytics initialized', { measurementId: GA_MEASUREMENT_ID });
  } catch (error) {
    console.error('[Analytics] Initialization error:', error);
  }
};

// Track SPA route-change page views (initial landing pageview is sent by initGA)
export const pageview = (url) => {
  if (!canTrack() || !url) {
    debug('Pageview tracking skipped', { url });
    return;
  }

  try {
    const params = {
      page_path: url,
    };

    if (typeof window !== 'undefined' && window.location && window.location.href) {
      params.page_location = window.location.href;
    }

    if (typeof document !== 'undefined' && document.title) {
      params.page_title = document.title;
    }

    pushGtag('event', 'page_view', params);

    debug('Pageview tracked', { url, measurementId: GA_MEASUREMENT_ID });
  } catch (error) {
    console.error('[Analytics] Pageview tracking error:', error);
  }
};

// Track custom events
export const event = ({ action, category = 'general', label, value, ...customParams } = {}) => {
  if (!canTrack() || typeof action !== 'string' || !action.trim()) {
    debug('Event tracking skipped', { action, category, label });
    return;
  }

  try {
    const eventParams = {
      ...customParams,
    };

    if (category !== undefined) {
      eventParams.event_category = category;
    }

    if (label !== undefined) {
      eventParams.event_label = label;
    }

    // GA4 requires `value` to be a finite number; drop non-numeric values (e.g. strings)
    // so GA4 does not reject or discard the parameter.
    if (typeof value === 'number' && Number.isFinite(value)) {
      eventParams.value = value;
    }

    // Remove undefined values
    Object.keys(eventParams).forEach((key) => {
      if (eventParams[key] === undefined) {
        delete eventParams[key];
      }
    });

    pushGtag('event', action, eventParams);

    debug('Event tracked', { action, params: eventParams });
  } catch (error) {
    console.error('[Analytics] Event tracking error:', error);
  }
};

// Predefined common events for better tracking consistency
export const trackCommonEvents = {
  // Content interactions
  viewContent: (contentType, contentId, contentTitle) => {
    event({
      action: 'view_item',
      category: 'content',
      label: contentTitle,
      content_type: contentType,
      content_id: contentId,
    });
  },

  // Navigation
  clickExternalLink: (url, linkText) => {
    event({
      action: 'click',
      category: 'external_link',
      label: linkText,
      external_url: url,
    });
  },

  // Engagement
  timeOnPage: (timeInSeconds, pageUrl) => {
    event({
      action: 'timing_complete',
      category: 'engagement',
      label: pageUrl,
      value: Math.round(timeInSeconds),
    });
  },

  // Search (if applicable)
  search: (searchTerm, resultsCount) => {
    event({
      action: 'search',
      category: 'site_search',
      label: searchTerm,
      value: resultsCount,
    });
  },

  // Downloads
  downloadFile: (fileName, fileType) => {
    event({
      action: 'file_download',
      category: 'downloads',
      label: fileName,
      file_type: fileType,
    });
  },
};

// Consent Mode v2 management (always queues into dataLayer even before gtag/js loads)
export const setAnalyticsConsent = (granted) => {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const state = granted ? 'granted' : 'denied';
    pushGtag('consent', 'update', {
      analytics_storage: state,
      ad_storage: state,
      ad_user_data: state,
      ad_personalization: state,
    });

    debug('Consent updated', { granted: Boolean(granted), state });
  } catch (error) {
    console.error('[Analytics] Consent update error:', error);
  }
};

// Opt-out functionality
export const optOutOfAnalytics = () => {
  if (typeof window !== 'undefined') {
    try {
      window[`ga-disable-${GA_MEASUREMENT_ID}`] = true;
      setAnalyticsConsent(false);
      debug('Analytics opt-out enabled');
    } catch (error) {
      console.error('[Analytics] Opt-out error:', error);
    }
  }
};
