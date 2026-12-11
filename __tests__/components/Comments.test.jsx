import { render, screen, waitFor } from '@testing-library/react';
import Comments from '../../components/Comments';
import { getComments } from '../../services';

jest.mock('../../services', () => ({
  getComments: jest.fn(),
}));

beforeEach(() => {
  getComments.mockReset();
  delete window.__xssExecuted;
});

describe('Comments', () => {
  it('renders 0 Comments when no comments exist', async () => {
    getComments.mockResolvedValueOnce([]);

    render(<Comments slug="empty-post" />);

    expect(await screen.findByText('0 Comments')).toBeInTheDocument();
  });

  it('renders XSS payloads safely as escaped plain text without injecting DOM elements', async () => {
    const xssPayload = '<img src=x onerror=alert(1)> <script>window.__xssExecuted = true;</script>';
    getComments.mockResolvedValueOnce([
      {
        name: 'Mallory',
        createdAt: '2026-12-01T12:00:00Z',
        comment: xssPayload,
      },
    ]);

    const { container } = render(<Comments slug="xss-test-post" />);

    expect(await screen.findByText('1 Comments')).toBeInTheDocument();
    expect(screen.getByText('Mallory')).toBeInTheDocument();

    const commentParagraph = screen.getByText(xssPayload);
    expect(commentParagraph).toBeInTheDocument();
    expect(commentParagraph.className).toContain('whitespace-pre-line');
    expect(commentParagraph.className).toContain('break-words');

    // No <img> or <script> element must ever be created from comment content
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(window.__xssExecuted).toBeUndefined();
  });

  it('refetches comments when slug changes and ignores stale out-of-order responses', async () => {
    let resolveFirst;
    const firstPromise = new Promise((resolve) => {
      resolveFirst = resolve;
    });

    getComments
      .mockReturnValueOnce(firstPromise)
      .mockResolvedValueOnce([
        {
          name: 'Grace',
          createdAt: '2026-12-02T12:00:00Z',
          comment: 'Comment on second post',
        },
      ]);

    const { rerender } = render(<Comments slug="post-one" />);
    rerender(<Comments slug="post-two" />);

    expect(await screen.findByText('Comment on second post')).toBeInTheDocument();

    // Resolve the stale response for post-one AFTER post-two has loaded
    resolveFirst([
      {
        name: 'Stale Author',
        createdAt: '2026-11-01T12:00:00Z',
        comment: 'Stale comment from post one',
      },
    ]);

    await waitFor(() => {
      expect(screen.getByText('Comment on second post')).toBeInTheDocument();
    });
    expect(screen.queryByText('Stale comment from post one')).not.toBeInTheDocument();
  });

  it('falls back cleanly to 0 Comments when getComments rejects', async () => {
    getComments.mockRejectedValueOnce(new Error('Network error'));

    render(<Comments slug="broken-post" />);

    expect(await screen.findByText('0 Comments')).toBeInTheDocument();
  });
});
