const ORIGINAL_ENV = process.env;

function loadAnalyticsModule(envOverrides = {}) {
  jest.resetModules();
  process.env = {
    ...ORIGINAL_ENV,
    NODE_ENV: 'production',
    NEXT_PUBLIC_GA_MEASUREMENT_ID: 'G-HM718Q7C20',
    ...envOverrides,
  };
  return require('../../lib/analytics');
}

beforeEach(() => {
  delete window.dataLayer;
  delete window.gtag;
  delete window['ga-disable-G-HM718Q7C20'];
  window.localStorage.clear();
});

afterEach(() => {
  process.env = ORIGINAL_ENV;
  jest.restoreAllMocks();
});

describe('CONSENT_MODE_INIT_SCRIPT (Consent Mode v2 bootstrap)', () => {
  it('initializes dataLayer/gtag with Arguments objects, EEA denied default, and non-EEA granted default', () => {
    const { CONSENT_MODE_INIT_SCRIPT, EEA_UK_CH_REGIONS } = loadAnalyticsModule();

    // Execute the inline script just as the browser does synchronously in <Head>
    window.eval(CONSENT_MODE_INIT_SCRIPT);

    expect(Array.isArray(window.dataLayer)).toBe(true);
    expect(typeof window.gtag).toBe('function');
    expect(window.dataLayer).toHaveLength(2);

    // Every queued item must be a genuine Arguments object (required by Google's gtag.js)
    window.dataLayer.forEach((entry) => {
      expect(Object.prototype.toString.call(entry)).toBe('[object Arguments]');
    });

    // 1. EEA + UK + CH default: denied with wait_for_update
    const eeaDefault = Array.from(window.dataLayer[0]);
    expect(eeaDefault[0]).toBe('consent');
    expect(eeaDefault[1]).toBe('default');
    expect(eeaDefault[2]).toEqual({
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      region: EEA_UK_CH_REGIONS,
      wait_for_update: 500,
    });
    expect(EEA_UK_CH_REGIONS).toEqual(expect.arrayContaining(['ES', 'GB', 'CH', 'DE', 'FR', 'NO', 'IS', 'LI']));

    // 2. Non-EEA global default: granted
    const globalDefault = Array.from(window.dataLayer[1]);
    expect(globalDefault).toEqual([
      'consent',
      'default',
      {
        analytics_storage: 'granted',
        ad_storage: 'granted',
        ad_user_data: 'granted',
        ad_personalization: 'granted',
      },
    ]);
  });

  it('applies immediate granted update synchronously for returning opted-in users', () => {
    window.localStorage.setItem('analytics-consent', 'true');
    const { CONSENT_MODE_INIT_SCRIPT } = loadAnalyticsModule();

    window.eval(CONSENT_MODE_INIT_SCRIPT);

    expect(window.dataLayer).toHaveLength(3);
    expect(Array.from(window.dataLayer[2])).toEqual([
      'consent',
      'update',
      {
        analytics_storage: 'granted',
        ad_storage: 'granted',
        ad_user_data: 'granted',
        ad_personalization: 'granted',
      },
    ]);
  });

  it('applies immediate denied defaults and update synchronously for returning opted-out users', () => {
    window.localStorage.setItem('analytics-consent', 'false');
    const { CONSENT_MODE_INIT_SCRIPT } = loadAnalyticsModule();

    window.eval(CONSENT_MODE_INIT_SCRIPT);

    expect(window.dataLayer).toHaveLength(3);
    expect(Array.from(window.dataLayer[1])).toEqual([
      'consent',
      'default',
      {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      },
    ]);
    expect(Array.from(window.dataLayer[2])).toEqual([
      'consent',
      'update',
      {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      },
    ]);
  });

  it('survives localStorage SecurityError cleanly', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const { CONSENT_MODE_INIT_SCRIPT } = loadAnalyticsModule();

    expect(() => {
      window.eval(CONSENT_MODE_INIT_SCRIPT);
    }).not.toThrow();
    expect(window.dataLayer).toHaveLength(2);
  });
});

describe('lib/analytics queue-safe tracking', () => {
  it('queues initGA onto window.dataLayer even when window.gtag has not loaded yet', () => {
    const ga = loadAnalyticsModule();

    ga.initGA();

    expect(window.dataLayer).toHaveLength(2);
    expect(Object.prototype.toString.call(window.dataLayer[0])).toBe('[object Arguments]');
    expect(Object.prototype.toString.call(window.dataLayer[1])).toBe('[object Arguments]');

    const jsCall = Array.from(window.dataLayer[0]);
    expect(jsCall[0]).toBe('js');
    expect(jsCall[1]).toBeInstanceOf(Date);

    const configCall = Array.from(window.dataLayer[1]);
    expect(configCall).toEqual([
      'config',
      'G-HM718Q7C20',
      {
        allow_google_signals: false,
        send_page_view: true,
        cookie_flags: 'SameSite=Lax;Secure',
      },
    ]);
  });

  it('queues SPA pageview events without dropping when window.gtag is undefined', () => {
    const ga = loadAnalyticsModule();
    document.title = 'Test Post';

    ga.pageview('/post/hello-world');

    expect(window.dataLayer).toHaveLength(1);
    const call = Array.from(window.dataLayer[0]);
    expect(call[0]).toBe('event');
    expect(call[1]).toBe('page_view');
    expect(call[2]).toMatchObject({
      page_path: '/post/hello-world',
      page_title: 'Test Post',
    });
  });

  it('drops non-numeric event value (e.g. strings) and keeps finite numeric values', () => {
    const ga = loadAnalyticsModule();
    window.gtag = jest.fn();

    ga.event({
      action: 'toggle_post_language',
      category: 'post',
      label: 'linked-lists',
      value: 'en',
      target_language: 'en',
    });

    expect(window.gtag).toHaveBeenCalledWith('event', 'toggle_post_language', {
      event_category: 'post',
      event_label: 'linked-lists',
      target_language: 'en',
    });

    window.gtag.mockClear();

    ga.event({
      action: 'submit_conference_feedback',
      category: 'conference',
      label: 'GoFest',
      value: 5,
    });

    expect(window.gtag).toHaveBeenCalledWith('event', 'submit_conference_feedback', {
      event_category: 'conference',
      event_label: 'GoFest',
      value: 5,
    });

    window.gtag.mockClear();

    ga.event({
      action: 'bad_number',
      value: Number.NaN,
    });

    expect(window.gtag).toHaveBeenCalledWith('event', 'bad_number', {
      event_category: 'general',
    });
  });

  it('updates all 4 Consent Mode v2 signals in setAnalyticsConsent even before gtag loads', () => {
    const ga = loadAnalyticsModule();

    ga.setAnalyticsConsent(true);
    ga.setAnalyticsConsent(false);

    expect(window.dataLayer).toHaveLength(2);
    expect(Array.from(window.dataLayer[0])).toEqual([
      'consent',
      'update',
      {
        analytics_storage: 'granted',
        ad_storage: 'granted',
        ad_user_data: 'granted',
        ad_personalization: 'granted',
      },
    ]);
    expect(Array.from(window.dataLayer[1])).toEqual([
      'consent',
      'update',
      {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      },
    ]);
  });

  it('skips tracking outside production or with placeholder measurement ID', () => {
    const devGa = loadAnalyticsModule({ NODE_ENV: 'development' });
    devGa.initGA();
    devGa.pageview('/dev');
    devGa.event({ action: 'click' });
    expect(window.dataLayer).toBeUndefined();

    const placeholderGa = loadAnalyticsModule({
      NODE_ENV: 'production',
      NEXT_PUBLIC_GA_MEASUREMENT_ID: 'G-XXXXXXXXXX',
    });
    placeholderGa.initGA();
    expect(window.dataLayer).toBeUndefined();
  });

  it('sets ga-disable flag and revokes consent in optOutOfAnalytics', () => {
    const ga = loadAnalyticsModule();
    ga.optOutOfAnalytics();

    expect(window['ga-disable-G-HM718Q7C20']).toBe(true);
    expect(window.dataLayer).toHaveLength(1);
    expect(Array.from(window.dataLayer[0])).toEqual([
      'consent',
      'update',
      {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      },
    ]);
  });
});
