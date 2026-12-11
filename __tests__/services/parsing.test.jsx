import React from 'react';
import { render, screen } from '@testing-library/react';
import getContentFragment from '../../services/parsing';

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

  it('renders a code block correctly', () => {
    const obj = {
      type: 'code-block',
      children: [{ text: 'console.log("Hello World");' }],
    };
    const result = getContentFragment(0, null, obj, 'code-block');
    render(result);
    const codeElement = screen.getByText('console.log("Hello World");');
    expect(codeElement).toBeInTheDocument();
    expect(codeElement).toHaveClass('language-javascript');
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

  it('renders heading-three as a semantic <h3> element (not <h2>)', () => {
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
});
