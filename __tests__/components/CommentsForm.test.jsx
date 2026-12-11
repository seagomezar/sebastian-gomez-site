import {
  render, screen, fireEvent, waitFor, act,
} from '@testing-library/react';
import CommentsForm from '../../components/CommentsForm';
import { submitComment } from '../../services';
import * as ga from '../../lib/analytics';

jest.mock('../../services', () => ({
  submitComment: jest.fn(),
}));
jest.mock('../../lib/analytics', () => ({
  event: jest.fn(),
}));

const ORIGINAL_ENV = process.env;

function fillForm({ name = 'Ada', email = 'ada@example.com', comment = 'Great article!' } = {}) {
  if (name !== undefined) {
    fireEvent.change(screen.getByPlaceholderText('Name'), { target: { value: name } });
  }
  if (email !== undefined) {
    fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: email } });
  }
  if (comment !== undefined) {
    fireEvent.change(screen.getByPlaceholderText('Comment'), { target: { value: comment } });
  }
}

beforeEach(() => {
  process.env = {
    ...ORIGINAL_ENV,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: '',
  };
  submitComment.mockReset();
  submitComment.mockResolvedValue({ ok: true, id: 'c1', createComment: { id: 'c1' } });
  ga.event.mockReset();
  window.localStorage.clear();
  document.head.innerHTML = '';
  delete window.turnstile;
});

afterEach(() => {
  process.env = ORIGINAL_ENV;
  jest.useRealTimers();
});

describe('CommentsForm', () => {
  it('shows validation error when mandatory fields are missing', () => {
    render(<CommentsForm slug="my-post" />);
    fireEvent.click(screen.getByRole('button', { name: 'Post Comment' }));

    expect(screen.getByRole('alert')).toHaveTextContent('All fields are mandatory.');
    expect(submitComment).not.toHaveBeenCalled();
  });

  it('renders a hidden honeypot field with tabIndex=-1, autoComplete=off, and aria-hidden=true', () => {
    render(<CommentsForm slug="my-post" />);
    const honeypot = document.querySelector('input[name="website"]');

    expect(honeypot).toBeInTheDocument();
    expect(honeypot).toHaveValue('');
    expect(honeypot).toHaveAttribute('tabindex', '-1');
    expect(honeypot).toHaveAttribute('autocomplete', 'off');
    expect(honeypot).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows submitting state, submits trimmed payload, and resets fields immutably on success', async () => {
    let resolveSubmit;
    submitComment.mockReturnValueOnce(new Promise((resolve) => {
      resolveSubmit = resolve;
    }));

    render(<CommentsForm slug="my-post" />);
    fillForm({
      name: '  Ada  ',
      email: '  ada@example.com  ',
      comment: '  Loved this post!  ',
    });

    const button = screen.getByRole('button', { name: 'Post Comment' });
    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(button).toHaveTextContent('Submitting...');

    await act(async () => {
      resolveSubmit({ ok: true, id: 'c1' });
    });

    await waitFor(() => {
      expect(screen.getByText('Comment submitted for review')).toBeInTheDocument();
    });

    expect(submitComment).toHaveBeenCalledWith({
      name: 'Ada',
      email: 'ada@example.com',
      comment: 'Loved this post!',
      slug: 'my-post',
      website: '',
    });
    expect(ga.event).toHaveBeenCalledWith({
      action: 'comment_submit',
      category: 'engagement',
      label: 'my-post',
    });

    expect(screen.getByPlaceholderText('Name')).toHaveValue('');
    expect(screen.getByPlaceholderText('Email')).toHaveValue('');
    expect(screen.getByPlaceholderText('Comment')).toHaveValue('');
    expect(button).not.toBeDisabled();
  });

  it('persists name and email in localStorage when remember checkbox is checked and restores on mount', async () => {
    const { unmount } = render(<CommentsForm slug="my-post" />);
    fillForm({ name: 'Ada', email: 'ada@example.com', comment: 'Nice!' });
    fireEvent.click(screen.getByLabelText(/Save my name, email/i));
    fireEvent.click(screen.getByRole('button', { name: 'Post Comment' }));

    await waitFor(() => expect(submitComment).toHaveBeenCalledTimes(1));
    expect(window.localStorage.getItem('name')).toBe('Ada');
    expect(window.localStorage.getItem('email')).toBe('ada@example.com');
    expect(screen.getByPlaceholderText('Name')).toHaveValue('Ada');
    expect(screen.getByPlaceholderText('Email')).toHaveValue('ada@example.com');
    expect(screen.getByPlaceholderText('Comment')).toHaveValue('');

    unmount();

    render(<CommentsForm slug="my-post" />);
    expect(screen.getByPlaceholderText('Name')).toHaveValue('Ada');
    expect(screen.getByPlaceholderText('Email')).toHaveValue('ada@example.com');
    expect(screen.getByLabelText(/Save my name, email/i)).toBeChecked();
  });

  it('displays server error message when submitComment returns { ok: false, error }', async () => {
    submitComment.mockResolvedValueOnce({
      ok: false,
      error: 'Verification failed. Please try again.',
    });

    render(<CommentsForm slug="my-post" />);
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Post Comment' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Verification failed. Please try again.');
    expect(ga.event).not.toHaveBeenCalled();
  });

  it('displays generic error message when submitComment throws', async () => {
    submitComment.mockRejectedValueOnce(new Error('Network down'));

    render(<CommentsForm slug="my-post" />);
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Post Comment' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to submit comment. Please try again.');
    expect(ga.event).not.toHaveBeenCalled();
  });

  it('integrates Cloudflare Turnstile when site key is configured, requires token, and resets widget after submit', async () => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = '0x4AAAAAA_site_key';

    let capturedOptions;
    window.turnstile = {
      render: jest.fn((_el, options) => {
        capturedOptions = options;
        return 'widget-1';
      }),
      reset: jest.fn(),
      remove: jest.fn(),
    };

    const { unmount } = render(<CommentsForm slug="my-post" />);

    expect(screen.getByTestId('turnstile-container')).toBeInTheDocument();
    expect(window.turnstile.render).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({ sitekey: '0x4AAAAAA_site_key' }),
    );

    fillForm();

    // Attempting submit before Turnstile token is resolved shows verification error
    fireEvent.click(screen.getByRole('button', { name: 'Post Comment' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please complete the verification challenge.');
    expect(submitComment).not.toHaveBeenCalled();

    // Simulate Turnstile issuing a valid token
    act(() => {
      capturedOptions.callback('cf-token-xyz');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Post Comment' }));

    await waitFor(() => expect(submitComment).toHaveBeenCalledTimes(1));
    expect(submitComment).toHaveBeenCalledWith({
      name: 'Ada',
      email: 'ada@example.com',
      comment: 'Great article!',
      slug: 'my-post',
      website: '',
      turnstileToken: 'cf-token-xyz',
    });
    expect(window.turnstile.reset).toHaveBeenCalledWith('widget-1');

    unmount();
    expect(window.turnstile.remove).toHaveBeenCalledWith('widget-1');
  });

  it('injects native Cloudflare Turnstile explicit script when window.turnstile is not loaded yet', () => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = '0x4AAAAAA_site_key';

    render(<CommentsForm slug="my-post" />);

    const script = document.getElementById('cloudflare-turnstile-script');
    expect(script).not.toBeNull();
    expect(script.src).toBe('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit');
    expect(script.async).toBe(true);
    expect(script.defer).toBe(true);
  });
});
