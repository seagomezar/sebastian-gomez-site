import {
  getSeriesForPost,
  matchSeriesForSlug,
  SERIES_DEFINITIONS,
} from '../../lib/series';

const ADK_SLUGS = [
  'adk-clase-1-construye-tu-primer-agente-con-google-adk',
  'adk-clase-2-potencia-tu-agente-con-herramientas-personalizadas',
  'adk-clase-3-construye-un-agente-investigador-en-segundo-plano',
  'adk-clase-4-callbacks-y-guardrails-para-agentes-confiables',
  'adk-clase-5-respuestas-estructuradas-con-esquemas-y-validacion',
  'adk-clase-6-de-desarrollo-a-produccion-streaming-memoria-evaluacion-despliegue-y-observabilidad',
  'adk-conclusion',
];

const CHROME_EXT_SLUGS = [
  'chrome-extensions-capitulo-1-introduccion',
  'chrome-extensions-capitulo-2-manifest-v3',
  'chrome-extensions-capitulo-3-popup',
  'chrome-extensions-capitulo-4-opciones',
  'chrome-extensions-capitulo-5-background',
  'chrome-extensions-capitulo-6-content-script',
  'chrome-extensions-capitulo-7-permisos',
  'chrome-extensions-capitulo-8-badges-tooltips',
  'chrome-extensions-capitulo-9-alarmas',
  'chrome-extensions-capitulo-10-menus-contextuales',
  'chrome-extensions-capitulo-11-pestanas',
  'chrome-extensions-capitulo-12-debugging',
  'chrome-extensions-capitulo-13-runtime',
  'chrome-extensions-capitulo-14-esbuild',
];

const GO_SLUGS = [
  'introduccion-a-golang',
  'empezando-a-programar-en-go',
  'variables-datos-y-estructuras-en-go',
  'condicionales-en-go',
  'arreglos-y-ciclos-en-go',
  'estructuras-en-go',
  'programacion-orientada-a-objetos-en-go',
  'pilas-en-go',
  'colas-en-go',
  'dequeue-en-go',
  'listas-enlazadas-en-go',
  'listas-doblemente-enlazadas-en-go',
  'listas-enlazadas-circulares-en-go',
];

const NEXTJS_SLUGS = [
  'introduccion-a-nextjs',
  'comenzando-con-nextjs',
  'enrutando-paginas-en-nextjs',
  'navegacion-entre-rutas-en-nextjs',
  'css-y-estilos-en-nextjs',
  'theme-ui-en-nextjs',
  'personalizando-la-configuracion-en-nextjs',
  'plugins-con-nextjs',
  'crea-tu-api-rest-con-nextjs',
  'obteniendo-datos-con-nextjs',
  'modos-de-renderizado-en-nextjs',
  'carga-de-componentes-dinamicos-en-nextjs',
  'despliegue-de-aplicaciones-nextjs',
];

const NON_SERIES_SLUGS = [
  'google-io-gemini-ecosistema',
  'chrome-y-la-web-se-reinventa-google-io-2025',
  'invocar-gemini-desde-pubsub-google-cloud',
  'introduccion-a-google-vision-api',
  'implementando-google-cloud-vision-en-nodejs',
  'react-props',
  'guia-crux-dashboard',
  'spring-boot-tutorial-vistas-controllers',
];

const makePost = (slug, idx) => ({
  slug,
  title: `ES: ${slug}`,
  createdAt: `2025-01-${String((idx % 28) + 1).padStart(2, '0')}T00:00:00Z`,
  localizations: [{ locale: 'en', title: `EN: ${slug}` }],
});

// Intentionally reverse/interleave the full catalog to verify deterministic learning order
const ALL_CATALOG_POSTS = [
  ...NEXTJS_SLUGS.slice().reverse(),
  ...NON_SERIES_SLUGS,
  ...GO_SLUGS.slice().reverse(),
  ...CHROME_EXT_SLUGS.slice().reverse(),
  ...ADK_SLUGS.slice().reverse(),
].map(makePost);

describe('lib/series', () => {
  it('defines all 4 flagship series covering 47 posts total', () => {
    expect(SERIES_DEFINITIONS).toHaveLength(4);
    const totalSeriesSlugs =
      ADK_SLUGS.length +
      CHROME_EXT_SLUGS.length +
      GO_SLUGS.length +
      NEXTJS_SLUGS.length;
    expect(totalSeriesSlugs).toBe(47);
  });

  it('orders all 7 Google ADK posts from class 1 through conclusion', () => {
    const result = getSeriesForPost(ADK_SLUGS[0], ALL_CATALOG_POSTS, 'es');

    expect(result).not.toBeNull();
    expect(result.seriesId).toBe('google-adk');
    expect(result.total).toBe(7);
    expect(result.currentIndex).toBe(0);
    expect(result.prev).toBeNull();
    expect(result.next).toEqual({
      slug: ADK_SLUGS[1],
      title: `ES: ${ADK_SLUGS[1]}`,
    });
    expect(result.chapters.map((c) => c.slug)).toEqual(ADK_SLUGS);
    expect(result.chapters[0].isCurrent).toBe(true);
    expect(result.chapters[6].isCurrent).toBe(false);

    const last = getSeriesForPost('adk-conclusion', ALL_CATALOG_POSTS, 'es');
    expect(last.currentIndex).toBe(6);
    expect(last.next).toBeNull();
    expect(last.prev.slug).toBe(ADK_SLUGS[5]);
  });

  it('orders all 14 Chrome Extensions chapters numerically (1..14, not lexicographically)', () => {
    const result = getSeriesForPost(
      'chrome-extensions-capitulo-10-menus-contextuales',
      ALL_CATALOG_POSTS,
      'es'
    );

    expect(result).not.toBeNull();
    expect(result.seriesId).toBe('chrome-extensions');
    expect(result.total).toBe(14);
    expect(result.currentIndex).toBe(9);
    expect(result.chapters.map((c) => c.slug)).toEqual(CHROME_EXT_SLUGS);
    expect(result.prev.slug).toBe('chrome-extensions-capitulo-9-alarmas');
    expect(result.next.slug).toBe('chrome-extensions-capitulo-11-pestanas');
  });

  it('orders all 13 Go posts in logical learning order starting with introduccion-a-golang', () => {
    const result = getSeriesForPost('pilas-en-go', ALL_CATALOG_POSTS, 'es');

    expect(result).not.toBeNull();
    expect(result.seriesId).toBe('go-lang');
    expect(result.total).toBe(13);
    expect(result.currentIndex).toBe(7);
    expect(result.chapters.map((c) => c.slug)).toEqual(GO_SLUGS);
    expect(result.prev.slug).toBe('programacion-orientada-a-objetos-en-go');
    expect(result.next.slug).toBe('colas-en-go');
  });

  it('orders all 13 Next.js posts in logical learning order regardless of Hygraph creation order', () => {
    const result = getSeriesForPost('enrutando-paginas-en-nextjs', ALL_CATALOG_POSTS, 'es');

    expect(result).not.toBeNull();
    expect(result.seriesId).toBe('nextjs');
    expect(result.total).toBe(13);
    expect(result.currentIndex).toBe(2);
    expect(result.chapters.map((c) => c.slug)).toEqual(NEXTJS_SLUGS);
    expect(result.prev.slug).toBe('comenzando-con-nextjs');
    expect(result.next.slug).toBe('navegacion-entre-rutas-en-nextjs');
  });

  it('returns null for non-series posts without false positives on google/chrome keywords', () => {
    for (const slug of NON_SERIES_SLUGS) {
      expect(matchSeriesForSlug(slug)).toBeNull();
      expect(getSeriesForPost(slug, ALL_CATALOG_POSTS, 'es')).toBeNull();
    }
  });

  it('returns English series metadata and localized chapter titles when locale is en', () => {
    const result = getSeriesForPost(ADK_SLUGS[1], ALL_CATALOG_POSTS, 'en');

    expect(result.seriesTitle).toContain('Google ADK');
    expect(result.seriesDescription).toContain('AI agents');
    expect(result.chapters[0].title).toBe(`EN: ${ADK_SLUGS[0]}`);
    expect(result.prev.title).toBe(`EN: ${ADK_SLUGS[0]}`);
    expect(result.next.title).toBe(`EN: ${ADK_SLUGS[2]}`);
  });

  it('falls back gracefully to Spanish title if English localization is absent', () => {
    const postsWithoutEn = [
      { slug: ADK_SLUGS[0], title: 'Leccion 1', localizations: [] },
      { slug: ADK_SLUGS[1], title: 'Clase 2' },
    ];
    const result = getSeriesForPost(ADK_SLUGS[0], postsWithoutEn, 'en');
    expect(result.chapters[0].title).toBe('Leccion 1');
    expect(result.chapters[1].title).toBe('Clase 2');
  });

  it('returns null for empty inputs, missing current slug, or fewer than 2 chapters', () => {
    expect(getSeriesForPost('', ALL_CATALOG_POSTS)).toBeNull();
    expect(getSeriesForPost(ADK_SLUGS[0], [])).toBeNull();
    expect(getSeriesForPost(ADK_SLUGS[0], [makePost(ADK_SLUGS[0], 0)])).toBeNull();
    expect(getSeriesForPost(ADK_SLUGS[0], [makePost(ADK_SLUGS[1], 1), makePost(ADK_SLUGS[2], 2)])).toBeNull();
  });

  it('deduplicates duplicate slugs and appends future matching chapters cleanly', () => {
    const postsWithExtra = [
      makePost(GO_SLUGS[0], 1),
      makePost(GO_SLUGS[0], 1),
      makePost(GO_SLUGS[12], 2),
      makePost('concurrencia-y-canales-en-go', 3),
    ];
    const result = getSeriesForPost('concurrencia-y-canales-en-go', postsWithExtra, 'es');
    expect(result.total).toBe(3);
    expect(result.chapters.map((c) => c.slug)).toEqual([
      GO_SLUGS[0],
      GO_SLUGS[12],
      'concurrencia-y-canales-en-go',
    ]);
  });
});
