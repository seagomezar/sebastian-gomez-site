import { render, screen, fireEvent } from '@testing-library/react';
import { useRouter } from 'next/router';
import CookieConsent from '../../components/CookieConsent';
import { setAnalyticsConsent } from '../../lib/analytics';

jest.mock('next/router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('../../lib/analytics', () => ({
  ANALYTICS_CONSENT_STORAGE_KEY: 'analytics-consent',
  setAnalyticsConsent: jest.fn(),
}));

beforeEach(() => {
  window.localStorage.clear();
  setAnalyticsConsent.mockReset();
  useRouter.mockReturnValue({ locale: 'es' });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('CookieConsent', () => {
  it('renders Spanish copy by default (locale es) when no prior choice exists', () => {
    render(<CookieConsent />);

    expect(screen.getByRole('region', { name: 'Preferencias de cookies' })).toBeInTheDocument();
    expect(screen.getByText(/Usamos cookies de analítica y publicidad/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aceptar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rechazar' })).toBeInTheDocument();
  });

  it('renders English copy when router locale is en', () => {
    useRouter.mockReturnValue({ locale: 'en' });

    render(<CookieConsent />);

    expect(screen.getByRole('region', { name: 'Cookie preferences' })).toBeInTheDocument();
    expect(screen.getByText(/We use analytics and advertising cookies/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Accept' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Decline' })).toBeInTheDocument();
  });

  it('persists true, calls setAnalyticsConsent(true), and hides banner on Accept', () => {
    render(<CookieConsent />);

    fireEvent.click(screen.getByRole('button', { name: 'Aceptar' }));

    expect(window.localStorage.getItem('analytics-consent')).toBe('true');
    expect(setAnalyticsConsent).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('persists false, calls setAnalyticsConsent(false), and hides banner on Decline', () => {
    useRouter.mockReturnValue({ locale: 'en' });
    render(<CookieConsent />);

    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));

    expect(window.localStorage.getItem('analytics-consent')).toBe('false');
    expect(setAnalyticsConsent).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('synchronizes saved returning consent without showing the banner', () => {
    window.localStorage.setItem('analytics-consent', 'true');

    render(<CookieConsent />);

    expect(setAnalyticsConsent).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('synchronizes saved returning opt-out without showing the banner', () => {
    window.localStorage.setItem('analytics-consent', 'false');

    render(<CookieConsent />);

    expect(setAnalyticsConsent).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('handles localStorage access errors gracefully', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Blocked');
    });

    render(<CookieConsent />);

    expect(screen.getByRole('button', { name: 'Aceptar' })).toBeInTheDocument();
  });
});
