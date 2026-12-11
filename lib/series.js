const ADK_CLASS_REGEX = /^adk-clase-(\d+)(?:-|$)/i;
const ADK_CONCLUSION_SLUG = 'adk-conclusion';
const CHROME_EXT_CHAPTER_REGEX = /^chrome-extensions-capitulo-(\d+)(?:-|$)/i;

const GO_SERIES_ORDER = [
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

const NEXTJS_SERIES_ORDER = [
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

const GO_SLUG_INDEX = new Map(GO_SERIES_ORDER.map((slug, idx) => [slug, idx + 1]));
const NEXTJS_SLUG_INDEX = new Map(NEXTJS_SERIES_ORDER.map((slug, idx) => [slug, idx + 1]));

const GO_FALLBACK_REGEX = /-(?:en-go|golang)$/i;
const NEXTJS_FALLBACK_REGEX = /-nextjs$/i;

export const SERIES_DEFINITIONS = [
  {
    id: 'google-adk',
    title: {
      es: 'Curso de Google ADK (Agentes de IA)',
      en: 'Google ADK Course (AI Agents)',
    },
    description: {
      es: 'Diseña, construye y lleva a producción agentes de IA confiables con Google Agent Development Kit.',
      en: 'Design, build, and deploy reliable production AI agents with Google Agent Development Kit.',
    },
    matchOrder(slug) {
      if (typeof slug !== 'string') return null;
      const normalized = slug.trim().toLowerCase();
      if (normalized === ADK_CONCLUSION_SLUG) return 999;
      const match = normalized.match(ADK_CLASS_REGEX);
      if (match) return parseInt(match[1], 10);
      return null;
    },
  },
  {
    id: 'chrome-extensions',
    title: {
      es: 'Curso de Extensiones de Chrome (Manifest V3)',
      en: 'Chrome Extensions Course (Manifest V3)',
    },
    description: {
      es: 'Guía práctica paso a paso para crear, depurar y empaquetar extensiones modernas para Chrome con Manifest V3.',
      en: 'Step-by-step hands-on guide to building, debugging, and bundling modern Chrome extensions with Manifest V3.',
    },
    matchOrder(slug) {
      if (typeof slug !== 'string') return null;
      const normalized = slug.trim().toLowerCase();
      const match = normalized.match(CHROME_EXT_CHAPTER_REGEX);
      if (match) return parseInt(match[1], 10);
      return null;
    },
  },
  {
    id: 'go-lang',
    title: {
      es: 'Curso de Go (Golang) y Estructuras de Datos',
      en: 'Go (Golang) & Data Structures Course',
    },
    description: {
      es: 'Domina Go desde sus fundamentos hasta la implementación paso a paso de estructuras de datos clásicas.',
      en: 'Master Go from core fundamentals through step-by-step implementations of classic data structures.',
    },
    matchOrder(slug) {
      if (typeof slug !== 'string') return null;
      const normalized = slug.trim().toLowerCase();
      if (GO_SLUG_INDEX.has(normalized)) return GO_SLUG_INDEX.get(normalized);
      if (GO_FALLBACK_REGEX.test(normalized)) return 1000;
      return null;
    },
  },
  {
    id: 'nextjs',
    title: {
      es: 'Curso de Next.js desde Cero',
      en: 'Next.js from Scratch Course',
    },
    description: {
      es: 'Recorrido completo por Next.js: enrutamiento, estilos, API Routes, obtención de datos, renderizado y despliegue.',
      en: 'Complete Next.js walkthrough: routing, styling, API routes, data fetching, rendering modes, and deployment.',
    },
    matchOrder(slug) {
      if (typeof slug !== 'string') return null;
      const normalized = slug.trim().toLowerCase();
      if (NEXTJS_SLUG_INDEX.has(normalized)) return NEXTJS_SLUG_INDEX.get(normalized);
      if (NEXTJS_FALLBACK_REGEX.test(normalized)) return 1000;
      return null;
    },
  },
];

function getLocalizedPostTitle(post, locale) {
  if (!post) return '';
  if (locale === 'en' && Array.isArray(post.localizations)) {
    const enLoc = post.localizations.find(
      (loc) => loc && loc.locale === 'en' && typeof loc.title === 'string' && loc.title.trim()
    );
    if (enLoc) {
      return enLoc.title;
    }
  }
  return post.title || post.slug || '';
}

function getTimestamp(dateStr) {
  if (!dateStr) return Number.MAX_SAFE_INTEGER;
  const parsed = Date.parse(dateStr);
  return Number.isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed;
}

export function matchSeriesForSlug(slug) {
  if (typeof slug !== 'string' || !slug.trim()) return null;
  for (const series of SERIES_DEFINITIONS) {
    const order = series.matchOrder(slug);
    if (order !== null) {
      return { series, order };
    }
  }
  return null;
}

export function getSeriesForPost(slug, allPosts = [], locale = 'es') {
  if (typeof slug !== 'string' || !slug.trim() || !Array.isArray(allPosts) || allPosts.length === 0) {
    return null;
  }

  const normalizedSlug = slug.trim().toLowerCase();
  const matched = matchSeriesForSlug(normalizedSlug);
  if (!matched) {
    return null;
  }

  const { series } = matched;
  const seenSlugs = new Set();
  const seriesPosts = [];

  for (const post of allPosts) {
    if (!post || typeof post.slug !== 'string') continue;
    const candidateSlug = post.slug.trim();
    const candidateKey = candidateSlug.toLowerCase();
    if (!candidateSlug || seenSlugs.has(candidateKey)) continue;

    const order = series.matchOrder(candidateKey);
    if (order === null) continue;

    seenSlugs.add(candidateKey);
    seriesPosts.push({
      slug: candidateSlug,
      key: candidateKey,
      title: getLocalizedPostTitle(post, locale),
      order,
      createdAtMs: getTimestamp(post.createdAt),
    });
  }

  if (seriesPosts.length < 2) {
    return null;
  }

  seriesPosts.sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
    return a.key.localeCompare(b.key);
  });

  const currentIndex = seriesPosts.findIndex((item) => item.key === normalizedSlug);
  if (currentIndex === -1) {
    return null;
  }

  const langKey = locale === 'en' ? 'en' : 'es';
  const chapters = seriesPosts.map((item, idx) => ({
    slug: item.slug,
    title: item.title,
    isCurrent: idx === currentIndex,
  }));

  const prev =
    currentIndex > 0
      ? { slug: chapters[currentIndex - 1].slug, title: chapters[currentIndex - 1].title }
      : null;

  const next =
    currentIndex < chapters.length - 1
      ? { slug: chapters[currentIndex + 1].slug, title: chapters[currentIndex + 1].title }
      : null;

  return {
    seriesId: series.id,
    seriesTitle: series.title[langKey],
    seriesDescription: series.description[langKey],
    currentIndex,
    total: chapters.length,
    chapters,
    prev,
    next,
  };
}
