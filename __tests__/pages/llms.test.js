jest.mock('../../services', () => ({
  getFeedPosts: jest.fn(),
  getCategories: jest.fn(),
}));

import { getFeedPosts, getCategories } from '../../services';
import LlmsTxt, { buildLlmsTxt, getServerSideProps } from '../../pages/llms.txt';

describe('pages/llms.txt', () => {
  beforeEach(() => {
    getFeedPosts.mockReset();
    getCategories.mockReset();
  });

  it('renders null as a Next.js page component', () => {
    expect(LlmsTxt()).toBeNull();
  });

  it('follows llmstxt.org structure with E-E-A-T summary, flagship series, categories, and ES + EN article sections', () => {
    const output = buildLlmsTxt({
      posts: [
        {
          slug: 'adk-clase-1-construye-tu-primer-agente-con-google-adk',
          title: 'ADK Clase 1: Construye tu primer agente [Guía]',
          excerpt: 'Aprende a construir agentes\ncon Google ADK.',
          categories: [{ name: 'Inteligencia Artificial', slug: 'inteligencia-artificial' }],
          localizations: [
            {
              locale: 'en',
              title: 'ADK Class 1: Build Your First Agent',
              excerpt: 'Learn how to build AI agents with Google ADK.',
            },
          ],
        },
        {
          slug: 'solo-espanol',
          title: 'Artículo solo en español',
          excerpt: 'Resumen breve en español.',
          categories: [{ name: 'Go', slug: 'go' }],
          localizations: [],
        },
        {
          slug: 'chrome-extensions-capitulo-1-introduccion',
          title: 'Chrome Extensions Capítulo 1',
          excerpt: 'Introducción a Manifest V3.',
          categories: [{ name: 'Desarrollo Frontend', slug: 'desarrollo-frontend' }],
          localizations: [],
        },
      ],
      categories: [
        { name: 'Inteligencia Artificial', slug: 'inteligencia-artificial', count: 12 },
        { name: 'Go', slug: 'go', count: 8 },
      ],
    });

    // llmstxt.org H1 + blockquote E-E-A-T credentials
    expect(output.startsWith('# Sebastian Gomez\n')).toBe(true);
    expect(output).toContain('Google Developer Expert (GDE) in Web Technologies');
    expect(output).toContain('Engineering Manager at Twilio');
    expect(output).toContain('MSc in Systems Engineering');
    expect(output).not.toContain('Staff Software Engineer');

    // Flagship series & categories
    expect(output).toContain('## Flagship Technical Series');
    expect(output).toContain('Google ADK (Agentes de IA)');
    expect(output).toContain('Chrome Extensions (Manifest V3)');
    expect(output).toContain('## Categories');
    expect(output).toContain(
      '- [Inteligencia Artificial](https://www.sebastian-gomez.com/category/inteligencia-artificial): Technical articles on Inteligencia Artificial (12 articles).',
    );

    // Spanish posts with escaped brackets and single-line excerpt
    expect(output).toContain('## Articles (Spanish / Español)');
    expect(output).toContain(
      '- [ADK Clase 1: Construye tu primer agente \\[Guía\\]](https://www.sebastian-gomez.com/post/adk-clase-1-construye-tu-primer-agente-con-google-adk): Aprende a construir agentes con Google ADK.',
    );
    expect(output).toContain(
      '- [Artículo solo en español](https://www.sebastian-gomez.com/post/solo-espanol): Resumen breve en español.',
    );

    // English posts under /en/post/... only for translated entries
    expect(output).toContain('## Articles (English)');
    expect(output).toContain(
      '- [ADK Class 1: Build Your First Agent](https://www.sebastian-gomez.com/en/post/adk-clase-1-construye-tu-primer-agente-con-google-adk): Learn how to build AI agents with Google ADK.',
    );
    expect(output).not.toContain('/en/post/solo-espanol');
  });

  it('sets text/plain content-type and Vercel CDN Cache-Control headers in getServerSideProps', async () => {
    getFeedPosts.mockResolvedValue([
      {
        slug: 'nextjs-guide',
        title: 'Guía de Next.js',
        excerpt: 'Todo sobre Next.js.',
        categories: [{ name: 'Next.js', slug: 'nextjs' }],
        localizations: [
          { locale: 'en', title: 'Next.js Guide', excerpt: 'Everything about Next.js.' },
        ],
      },
    ]);
    getCategories.mockResolvedValue([
      { name: 'Next.js', slug: 'nextjs', count: 5 },
    ]);

    const res = {
      setHeader: jest.fn(),
      write: jest.fn(),
      end: jest.fn(),
    };

    const result = await getServerSideProps({ res });

    expect(getFeedPosts).toHaveBeenCalledTimes(1);
    expect(getCategories).toHaveBeenCalledTimes(1);
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'text/plain; charset=utf-8');
    expect(res.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'public, s-maxage=86400, stale-while-revalidate=604800',
    );
    expect(res.write).toHaveBeenCalledWith(
      expect.stringContaining('https://www.sebastian-gomez.com/en/post/nextjs-guide'),
    );
    expect(res.end).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ props: {} });
  });
});
