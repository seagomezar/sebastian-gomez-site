import {
  ADSENSE_SCRIPT_ID,
  getAdSenseScriptSrc,
  isAdSenseEnabled,
  isAdSenseRouteAllowed,
  loadAdSenseScript,
} from '../../lib/ads';

const VALID = {
  nodeEnv: 'production',
  clientId: 'ca-pub-5241677876798110',
  slotId: '1234567890',
};

describe('isAdSenseRouteAllowed', () => {
  it('allows standard content routes', () => {
    expect(isAdSenseRouteAllowed('/')).toBe(true);
    expect(isAdSenseRouteAllowed('/post/hello-world')).toBe(true);
    expect(isAdSenseRouteAllowed('/en/post/hello-world')).toBe(true);
    expect(isAdSenseRouteAllowed('/about')).toBe(true);
    expect(isAdSenseRouteAllowed('/talks')).toBe(true);
    expect(isAdSenseRouteAllowed('/portafolio')).toBe(true);
    expect(isAdSenseRouteAllowed(undefined)).toBe(true);
  });

  it('blocks /conferences and localized /conferences/[slug] routes', () => {
    expect(isAdSenseRouteAllowed('/conferences')).toBe(false);
    expect(isAdSenseRouteAllowed('/conferences/[slug]')).toBe(false);
    expect(isAdSenseRouteAllowed('/conferences/gofest-bogota')).toBe(false);
    expect(isAdSenseRouteAllowed('/en/conferences/gofest-bogota')).toBe(false);
    expect(isAdSenseRouteAllowed('/es/conferences/build-with-ai?utm=qr')).toBe(false);
  });
});

describe('isAdSenseEnabled', () => {
  it('is true only when production + client ID + slot ID are all present on an allowed route', () => {
    expect(isAdSenseEnabled(VALID)).toBe(true);
    expect(isAdSenseEnabled({ ...VALID, pathname: '/post/sample' })).toBe(true);
  });

  it('is false on excluded conference routes even in production with valid IDs', () => {
    expect(isAdSenseEnabled({ ...VALID, pathname: '/conferences/[slug]' })).toBe(false);
    expect(isAdSenseEnabled({ ...VALID, pathname: '/conferences/gofest-bogota' })).toBe(false);
    expect(isAdSenseEnabled({ ...VALID, pathname: '/en/conferences/gofest-bogota' })).toBe(false);
  });

  it('is false when the ad slot ID is missing (script must not load)', () => {
    expect(isAdSenseEnabled({ ...VALID, slotId: '' })).toBe(false);
    expect(isAdSenseEnabled({ ...VALID, slotId: undefined })).toBe(false);
  });

  it('is false when the client ID is missing', () => {
    expect(isAdSenseEnabled({ ...VALID, clientId: '' })).toBe(false);
  });

  it('is false for placeholder client or slot IDs', () => {
    expect(isAdSenseEnabled({ ...VALID, clientId: 'ca-pub-XXXXXXXXX' })).toBe(false);
    expect(isAdSenseEnabled({ ...VALID, slotId: 'XXXXXXXXX' })).toBe(false);
  });

  it('is false outside production even with both IDs', () => {
    expect(isAdSenseEnabled({ ...VALID, nodeEnv: 'development' })).toBe(false);
  });

  it('is false with no args', () => {
    expect(isAdSenseEnabled()).toBe(false);
  });
});

describe('loadAdSenseScript', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
  });

  it('injects a native async crossOrigin script without data-nscript and is idempotent', () => {
    const first = loadAdSenseScript('ca-pub-5241677876798110');
    const second = loadAdSenseScript('ca-pub-5241677876798110');

    expect(first).not.toBeNull();
    expect(second).toBe(first);
    expect(first.id).toBe(ADSENSE_SCRIPT_ID);
    expect(first.async).toBe(true);
    expect(first.crossOrigin).toBe('anonymous');
    expect(first.src).toBe(getAdSenseScriptSrc('ca-pub-5241677876798110'));
    expect(first.hasAttribute('data-nscript')).toBe(false);
    expect(document.head.querySelectorAll('script')).toHaveLength(1);
  });

  it('does not inject a script for empty or placeholder client IDs', () => {
    expect(loadAdSenseScript('')).toBeNull();
    expect(loadAdSenseScript('ca-pub-XXXXXXXXX')).toBeNull();
    expect(document.head.querySelectorAll('script')).toHaveLength(0);
  });
});
