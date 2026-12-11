import { render, screen, fireEvent, act } from '@testing-library/react';
import TableOfContents from '../../components/TableOfContents';

const sampleHeadings = [
  { id: 'introduccion', text: 'Introducción', level: 2 },
  { id: 'arquitectura-base', text: 'Arquitectura Base', level: 2 },
  { id: 'flujo-de-datos', text: 'Flujo de datos', level: 3 },
  { id: 'conclusiones', text: 'Conclusiones', level: 2 },
];

describe('TableOfContents', () => {
  const originalIO = global.IntersectionObserver;

  afterEach(() => {
    global.IntersectionObserver = originalIO;
    document.body.innerHTML = '';
  });

  it('renders null when fewer than 2 headings are provided', () => {
    const { container: emptyContainer } = render(<TableOfContents headings={[]} />);
    expect(emptyContainer.firstChild).toBeNull();

    const { container: singleContainer } = render(
      <TableOfContents headings={[sampleHeadings[0]]} />
    );
    expect(singleContainer.firstChild).toBeNull();
  });

  it('renders bilingual navigation, anchor links, and level-3 indentation', () => {
    const { rerender } = render(
      <TableOfContents headings={sampleHeadings} locale="es" />
    );

    expect(screen.getByRole('navigation', { name: 'Contenido' })).toBeInTheDocument();
    const subHeadingLink = screen.getByRole('link', { name: 'Flujo de datos' });
    expect(subHeadingLink).toHaveAttribute('href', '#flujo-de-datos');
    expect(subHeadingLink.closest('li')).toHaveClass('pl-4');

    const topHeadingLink = screen.getByRole('link', { name: 'Introducción' });
    expect(topHeadingLink).toHaveAttribute('href', '#introduccion');
    expect(topHeadingLink.closest('li')).not.toHaveClass('pl-4');

    rerender(<TableOfContents headings={sampleHeadings} locale="en" />);
    expect(screen.getByRole('navigation', { name: 'On this page' })).toBeInTheDocument();
  });

  it('toggles mobile visibility via accessible button', () => {
    render(<TableOfContents headings={sampleHeadings} locale="es" />);

    const toggleBtn = screen.getByRole('button', { name: /mostrar contenido/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
  });

  it('tracks active heading via IntersectionObserver and disconnects on unmount', () => {
    let observerCallback;
    const observe = jest.fn();
    const disconnect = jest.fn();

    global.IntersectionObserver = jest.fn((cb) => {
      observerCallback = cb;
      return { observe, disconnect };
    });

    // Attach target elements to DOM
    for (const h of sampleHeadings) {
      const el = document.createElement(h.level === 3 ? 'h3' : 'h2');
      el.id = h.id;
      document.body.appendChild(el);
    }

    const { unmount } = render(
      <TableOfContents headings={sampleHeadings} locale="es" />
    );

    expect(observe).toHaveBeenCalledTimes(4);

    act(() => {
      observerCallback([
        {
          isIntersecting: true,
          target: document.getElementById('flujo-de-datos'),
        },
      ]);
    });

    expect(screen.getByRole('link', { name: 'Flujo de datos' })).toHaveAttribute(
      'aria-current',
      'location'
    );

    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
