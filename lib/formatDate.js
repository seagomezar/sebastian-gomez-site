const formatterCache = new Map();

function resolveLocale(locale) {
  if (typeof locale !== 'string' || !locale.trim()) {
    return 'es-ES';
  }
  const normalized = locale.trim().toLowerCase();
  if (normalized === 'es') {
    return 'es-ES';
  }
  if (normalized === 'en') {
    return 'en-US';
  }
  return locale.trim();
}

function parseDateInput(dateInput) {
  if (dateInput === null || dateInput === undefined || typeof dateInput === 'boolean') {
    return null;
  }

  if (dateInput instanceof Date) {
    return Number.isNaN(dateInput.getTime()) ? null : dateInput;
  }

  if (typeof dateInput === 'number') {
    if (!Number.isFinite(dateInput)) {
      return null;
    }
    const date = new Date(dateInput);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    if (!trimmed) {
      return null;
    }
    const date = new Date(trimmed);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

function getFormatter(locale, monthStyle) {
  const resolvedLocale = resolveLocale(locale);
  const cacheKey = `${resolvedLocale}:${monthStyle}`;

  if (formatterCache.has(cacheKey)) {
    return formatterCache.get(cacheKey);
  }

  const options = {
    day: 'numeric',
    month: monthStyle,
    year: 'numeric',
    timeZone: 'UTC',
  };

  let formatter;
  try {
    formatter = new Intl.DateTimeFormat(resolvedLocale, options);
  } catch {
    formatter = new Intl.DateTimeFormat('es-ES', options);
  }

  formatterCache.set(cacheKey, formatter);
  return formatter;
}

export function formatDate(dateInput, locale = 'es') {
  const date = parseDateInput(dateInput);
  if (!date) {
    return '';
  }
  return getFormatter(locale, 'short').format(date);
}

export function formatDateLong(dateInput, locale = 'es') {
  const date = parseDateInput(dateInput);
  if (!date) {
    return '';
  }
  return getFormatter(locale, 'long').format(date);
}
