import { render, screen, act } from '@testing-library/react';
import { useRouter } from 'next/router';
import AdWidget from '../../components/AdWidget';
import { ADSENSE_SCRIPT_ID } from '../../lib/ads';

jest.mock('next/router', () => ({
  useRouter: jest.fn(),
}));

const ORIGINAL_ENV = process.env;

function setProdAdEnv(overrides = {}) {
  process.env = {
    ...ORIGINAL_ENV,
    NODE_ENV: 'production',
    NEXT_PUBLIC_ADSENSE_PUBLISHER_ID: 'ca-pub-5241677876798110',
    NEXT_PUBLIC_ADSENSE_AD_SLOT_ID: '1234567890',
    ...overrides,
  };
}

beforeEach(() => {
  document.head.innerHTML = '';
  delete window.adsbygoogle;
  useRouter.mockReturnValue({ pathname: '/post/[slug]', asPath: '/post/sample' });
});

afterEach(() => {
  process.env = ORIGINAL_ENV;
  jest.useRealTimers();
});

describe('AdWidget', () => {
  it('loads native AdSense script without data-nscript, reserves 250px height, and is idempotent across widgets', () => {
    setProdAdEnv();

    const { container } = render(
      <>
        <AdWidget />
        <AdWidget />
      </>,
    );

    const scripts = document.head.querySelectorAll('script');
    expect(scripts).toHaveLength(1);

    const script = document.getElementById(ADSENSE_SCRIPT_ID);
    expect(script).not.toBeNull();
    expect(script.async).toBe(true);
    expect(script.crossOrigin).toBe('anonymous');
    expect(script.src).toBe(
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5241677876798110',
    );
    expect(script.hasAttribute('data-nscript')).toBe(false);

    expect(window.adsbygoogle).toHaveLength(2);

    const slots = screen.getAllByTestId('ad-slot-container');
    expect(slots).toHaveLength(2);
    slots.forEach((slot) => {
      expect(slot.className).toContain('min-h-[250px]');
    });

    const insElements = container.querySelectorAll('ins.adsbygoogle');
    expect(insElements).toHaveLength(2);
    expect(insElements[0]).toHaveStyle({ display: 'block', minHeight: '250px' });
  });

  it('never renders or injects AdSense script on /conferences/[slug] routes', () => {
    setProdAdEnv();
    useRouter.mockReturnValue({
      pathname: '/conferences/[slug]',
      asPath: '/conferences/gofest-bogota-building-trustable-ia',
    });

    const { container } = render(<AdWidget />);

    expect(container.firstChild).toBeNull();
    expect(document.head.querySelectorAll('script')).toHaveLength(0);
    expect(window.adsbygoogle).toBeUndefined();
  });

  it('never renders or injects AdSense on localized /en/conferences routes', () => {
    setProdAdEnv();
    useRouter.mockReturnValue({
      pathname: '/conferences/[slug]',
      asPath: '/en/conferences/build-with-ai',
    });

    const { container } = render(<AdWidget />);

    expect(container.firstChild).toBeNull();
    expect(document.head.querySelectorAll('script')).toHaveLength(0);
  });

  it('shows reserved-height fallback without loading script outside production', () => {
    setProdAdEnv({ NODE_ENV: 'development' });

    render(<AdWidget />);

    expect(document.head.querySelectorAll('script')).toHaveLength(0);
    expect(screen.getByText('Advertisement space')).toBeInTheDocument();
    expect(screen.getByText('Ads are only shown in production')).toBeInTheDocument();
    expect(screen.getByTestId('ad-slot-container').className).toContain('min-h-[250px]');
  });

  it('switches to fallback if the AdSense script fails to load (e.g. adblocker)', () => {
    setProdAdEnv();

    render(<AdWidget />);

    const script = document.getElementById(ADSENSE_SCRIPT_ID);
    act(() => {
      script.dispatchEvent(new Event('error'));
    });

    expect(screen.getByText('Ad content temporarily unavailable')).toBeInTheDocument();
    expect(screen.getByTestId('ad-slot-container').className).toContain('min-h-[250px]');
  });

  it('stays on the ad slot after timeout when adsbygoogle.loaded is true', () => {
    jest.useFakeTimers();
    setProdAdEnv();
    window.adsbygoogle = [];
    window.adsbygoogle.loaded = true;

    const { container } = render(<AdWidget />);

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(container.querySelector('ins.adsbygoogle')).toBeInTheDocument();
    expect(screen.queryByText('Ad content temporarily unavailable')).not.toBeInTheDocument();
  });
});
