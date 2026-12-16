export function stripAccents(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function normalizeKey(str = '') {
  return stripAccents(str)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(str = '') {
  return stripAccents(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function cleanWhitespace(str = '') {
  return String(str).replace(/\s+/g, ' ').trim();
}

export function cleanAuthorRaw(str = '') {
  return cleanWhitespace(
    String(str)
      .replace(/^\(\s*vereadore?s?a?\s*\)\s*/i, '')
      .replace(/^vereadore?s?a?\s+/i, '')
      .replace(/^ver\.?\s+/i, '')
  );
}

export function toTitleCasePt(str = '') {
  const lowerWords = new Set([
    'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos', 'a', 'o', 'ao', 'aos', 'para', 'por', 'com', 'sem',
  ]);
  return cleanWhitespace(str)
    .toLowerCase()
    .split(' ')
    .map((word, idx) => {
      if (!word) return '';
      if (idx > 0 && lowerWords.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export function formatEmenta(str = '') {
  const cleaned = cleanWhitespace(str);
  if (!cleaned) return '';
  // If more than 75% uppercase letters, normalize to sentence case for readability
  const letters = cleaned.replace(/[^a-zA-ZÀ-ÿ]/g, '');
  const upper = cleaned.replace(/[^A-ZÀ-Ý]/g, '');
  if (letters.length > 20 && upper.length / letters.length > 0.75) {
    const lower = cleaned.toLowerCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }
  return cleaned;
}
