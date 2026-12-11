import { render, screen } from '@testing-library/react';
import getContentFragment, {
  slugifyHeading,
  extractHeadings,
  estimateReadingTime,
} from '../../services/parsing';

// Mock Next.js Link
jest.mock('next/link', () => ({ children, href }) => <a href={href}>{children}</a>);

// Mock react-youtube
jest.mock('react-youtube', () => () => <div>YouTube Video</div>);

describe('getContentFragment', () => {
  it('renders a paragraph correctly', () => {
    const text = ['This is a paragraph'];
    const obj = { text: 'This is a paragraph' };
    const result = getContentFragment(0, text, obj, 'paragraph');
    render(result);
    expect(screen.getByText('This is a paragraph')).toBeInTheDocument();
    expect(screen.getByText('This is a paragraph').closest('p')).toBeInTheDocument();
  });

  it('renders bold text correctly', () => {
    const text = 'Bold Text';
    const obj = { bold: true };
    const result = getContentFragment(0, text, obj, 'text');
    render(result);
    const element = screen.getByText('Bold Text');
    expect(element.tagName).toBe('STRONG');
  });

  it('renders italic text correctly', () => {
    const text = 'Italic Text';
    const obj = { italic: true };
    const result = getContentFragment(0, text, obj, 'text');
    render(result);
    const element = screen.getByText('Italic Text');
    expect(element.tagName).toBe('EM');
  });

  it('renders inline code with word-wrapping classes to prevent mobile horizontal overflow', () => {
    const longPath =
      '~/Library/Application Support/Google/Chrome/Default/Extensions/<EXTENSION_ID>/<VERSION>';
    const result = getContentFragment(0, longPath, { code: true }, 'text');
    render(result);
    const element = screen.getByText(longPath);
    expect(element.tagName).toBe('CODE');
    expect(element).toHaveClass('break-words', '[overflow-wrap:anywhere]', 'wrap-anywhere');
  });

  it('renders inline links with word-wrapping classes for long URLs', () => {
    const longUrl =
      'https://developer.chrome.com/docs/webstore/program-policies/single-purpose-and-long-segment';
    const linkObj = {
      type: 'link',
      href: longUrl,
      children: [{ text: longUrl }],
    };
    const result = getContentFragment(0, null, linkObj, 'link');
    render(result);
    const textSpan = screen.getByText(longUrl);
    expect(textSpan).toHaveClass('break-words', '[overflow-wrap:anywhere]', 'wrap-anywhere');
    expect(screen.getByRole('link', { name: longUrl })).toHaveAttribute('href', longUrl);
  });

  it('renders a bulleted list correctly integration', () => {
    // We simulate the Loop in PostDetail by manually mapping the children of the list container
    // and passing them to getContentFragment
    // Structure matches actual GraphCMS rich text: bulleted-list -> list-item -> list-item-child -> paragraph -> text
    const listObj = {
      type: 'bulleted-list',
      children: [
        {
          type: 'list-item',
          children: [
            {
              type: 'list-item-child',
              children: [
                {
                  type: 'paragraph',
                  children: [
                    {
                      text: 'Text Item 1'
                    }
                  ]
                }
              ]
            }
          ]
        },
        {
          type: 'list-item',
          children: [
            {
              type: 'list-item-child',
              children: [
                {
                  type: 'paragraph',
                  children: [
                    {
                      bold: true,
                      text: 'Bold Item 2'
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    };

    // Simulate PostDetail.jsx loop:
    const renderedChildren = listObj.children.map((item, i) =>
      getContentFragment(i, item.text, item, item.type)
    );
    // Then call the list container handler
    const result = getContentFragment(0, renderedChildren, listObj, 'bulleted-list');

    render(result);

    const list = screen.getByRole('list');
    expect(list).toHaveClass('list-disc');

    // Check for list items
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);

    // Check content
    expect(screen.getByText('Text Item 1')).toBeInTheDocument();

    const boldItem = screen.getByText('Bold Item 2');
    expect(boldItem).toBeInTheDocument();
    expect(boldItem.tagName).toBe('STRONG');
  });

  it('renders a code block correctly with CodeBlock wrapper and language class', () => {
    const obj = {
      type: 'code-block',
      children: [{ text: 'console.log("Hello World");' }],
    };
    const result = getContentFragment(0, null, obj, 'code-block');
    const { container } = render(result);
    const codeElement = container.querySelector('code');
    expect(codeElement).toBeInTheDocument();
    expect(codeElement).toHaveTextContent('console.log("Hello World");');
    expect(codeElement).toHaveClass('language-javascript');
    expect(screen.getByText('JavaScript')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /copiar código javascript/i })).toBeInTheDocument();
  });

  it('renders a Hygraph RichText table with headers, body rows, and inline code', () => {
    const tableObj = {
      type: 'table',
      children: [
        {
          type: 'table_head',
          children: [
            {
              type: 'table_row',
              children: [
                {
                  type: 'table_header_cell',
                  children: [
                    {
                      type: 'paragraph',
                      children: [
                        { text: 'API global (' },
                        { code: true, text: 'self[name]' },
                        { text: ')' },
                      ],
                    },
                  ],
                },
                {
                  type: 'table_header_cell',
                  children: [
                    {
                      type: 'paragraph',
                      children: [
                        { text: 'Token de ' },
                        { code: true, text: 'Permissions-Policy' },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          type: 'table_body',
          children: [
            {
              type: 'table_row',
              children: [
                {
                  type: 'table_cell',
                  children: [
                    {
                      type: 'paragraph',
                      children: [{ code: true, text: 'LanguageModel' }],
                    },
                  ],
                },
                {
                  type: 'table_cell',
                  children: [
                    {
                      type: 'paragraph',
                      children: [{ code: true, text: 'language-model' }],
                    },
                  ],
                },
              ],
            },
            {
              type: 'table_row',
              children: [
                {
                  type: 'table_cell',
                  children: [
                    {
                      type: 'paragraph',
                      children: [
                        {
                          type: 'link',
                          href: 'https://developer.chrome.com/docs/ai/get-started',
                          children: [{ text: 'Proofreader' }],
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'table_cell',
                  children: [
                    {
                      type: 'paragraph',
                      children: [
                        { bold: true, text: 'Developer trial (' },
                        { code: true, text: '#proofreader-api' },
                        { text: ')' },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    // Simulate PostDetail.jsx one-level map loop:
    const renderedChildren = tableObj.children.map((item, i) =>
      getContentFragment(i, item.text, item, item.type)
    );
    const result = getContentFragment(0, renderedChildren, tableObj, 'table');

    render(result);

    expect(screen.getByRole('table')).toBeInTheDocument();
    const headers = screen.getAllByRole('columnheader');
    expect(headers).toHaveLength(2);
    expect(headers[0]).toHaveTextContent('API global (self[name])');
    expect(headers[1]).toHaveTextContent('Token de Permissions-Policy');

    const cells = screen.getAllByRole('cell');
    expect(cells).toHaveLength(4);
    expect(cells[0].querySelector('code')).toHaveTextContent('LanguageModel');
    expect(cells[1].querySelector('code')).toHaveTextContent('language-model');
    expect(screen.getByRole('link', { name: 'Proofreader' })).toHaveAttribute(
      'href',
      'https://developer.chrome.com/docs/ai/get-started'
    );
    expect(screen.getByText('#proofreader-api').tagName).toBe('CODE');
  });

  it('renders heading-three as a semantic <h3> element (not <h2>) with deterministic id and scroll-mt-24', () => {
    const result = getContentFragment(
      0,
      ['Subsección Técnica'],
      { type: 'heading-three', children: [{ text: 'Subsección Técnica' }] },
      'heading-three'
    );
    render(result);
    const heading = screen.getByRole('heading', { level: 3, name: 'Subsección Técnica' });
    expect(heading).toBeInTheDocument();
    expect(heading.tagName).toBe('H3');
    expect(heading).toHaveAttribute('id', 'subseccion-tecnica');
    expect(heading).toHaveClass('scroll-mt-24');
  });

  it('renders block-quote as a semantic <blockquote> element with inline children', () => {
    const quoteObj = {
      type: 'block-quote',
      children: [
        { text: 'La simplicidad es la máxima ' },
        { bold: true, text: 'sofisticación' },
      ],
    };
    const renderedChildren = quoteObj.children.map((item, i) =>
      getContentFragment(i, item.text, item, item.type)
    );
    const result = getContentFragment(0, renderedChildren, quoteObj, 'block-quote');
    const { container } = render(result);

    const blockquote = container.querySelector('blockquote');
    expect(blockquote).toBeInTheDocument();
    expect(blockquote).toHaveTextContent('La simplicidad es la máxima sofisticación');
    expect(screen.getByText('sofisticación').tagName).toBe('STRONG');
  });

  it('renders block-quote with nested paragraph children cleanly', () => {
    const quoteObj = {
      type: 'block-quote',
      children: [
        {
          type: 'paragraph',
          children: [
            { text: 'Nota importante sobre ' },
            { code: true, text: 'ISR' },
          ],
        },
      ],
    };
    const result = getContentFragment(0, [], quoteObj, 'block-quote');
    const { container } = render(result);

    const blockquote = container.querySelector('blockquote');
    expect(blockquote).toBeInTheDocument();
    expect(blockquote).toHaveTextContent('Nota importante sobre ISR');
    expect(screen.getByText('ISR').tagName).toBe('CODE');
  });

  it('injects matching deduplicated heading IDs across repeated H2/H3 nodes', () => {
    const raw = {
      children: [
        { type: 'heading-two', children: [{ text: 'Configuración Inicial' }] },
        {
          type: 'heading-three',
          children: [{ text: 'Uso de ' }, { code: true, text: 'AbortController' }],
        },
        { type: 'heading-two', children: [{ text: 'Configuración Inicial' }] },
        { type: 'heading-two', children: [{ text: 'Configuración Inicial' }] },
      ],
    };

    const headings = extractHeadings(raw);
    expect(headings).toEqual([
      { id: 'configuracion-inicial', text: 'Configuración Inicial', level: 2 },
      { id: 'uso-de-abortcontroller', text: 'Uso de AbortController', level: 3 },
      { id: 'configuracion-inicial-2', text: 'Configuración Inicial', level: 2 },
      { id: 'configuracion-inicial-3', text: 'Configuración Inicial', level: 2 },
    ]);

    const headingCounts = new Map();
    const fragments = raw.children.map((node, index) => {
      const children = node.children.map((item, i) =>
        getContentFragment(i, item.text, item, item.type)
      );
      return getContentFragment(index, children, node, node.type, { headingCounts });
    });

    const { container } = render(<div>{fragments}</div>);
    const domHeadings = Array.from(container.querySelectorAll('h2, h3'));
    expect(domHeadings.map((el) => el.id)).toEqual(headings.map((h) => h.id));
    domHeadings.forEach((el) => {
      expect(el).toHaveClass('scroll-mt-24');
    });
  });
});

describe('slugifyHeading & estimateReadingTime', () => {
  it('strips Spanish diacritics and deduplicates repeated slugs deterministically', () => {
    expect(slugifyHeading('¿Cómo diseñar arquitecturas en España y Ñ?')).toBe(
      'como-disenar-arquitecturas-en-espana-y-n'
    );
    expect(slugifyHeading('!!!')).toBe('section');

    const seen = new Map();
    expect(slugifyHeading('Ejemplos', seen)).toBe('ejemplos');
    expect(slugifyHeading('Ejemplos', seen)).toBe('ejemplos-2');
    expect(slugifyHeading('Ejemplos', seen)).toBe('ejemplos-3');
    expect(slugifyHeading('Ejemplos 2', seen)).toBe('ejemplos-2-2');
  });

  it('estimates reading time at 220 WPM across text and code blocks with a 1-minute floor', () => {
    expect(estimateReadingTime(null)).toBe(1);
    expect(estimateReadingTime({ children: [] })).toBe(1);

    const words220 = Array.from({ length: 220 }, (_, i) => `word${i}`).join(' ');
    expect(
      estimateReadingTime({
        children: [{ type: 'paragraph', children: [{ text: words220 }] }],
      })
    ).toBe(1);

    const words200 = Array.from({ length: 200 }, (_, i) => `text${i}`).join(' ');
    const code50 = Array.from({ length: 50 }, (_, i) => `var${i}`).join(' ');
    expect(
      estimateReadingTime({
        children: [
          { type: 'paragraph', children: [{ text: words200 }] },
          { type: 'code-block', children: [{ text: code50 }] },
        ],
      })
    ).toBe(2);
  });
});
