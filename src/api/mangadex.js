/**
 * /api/mangadex.js
 * Thin client for the public MangaDex API (https://api.mangadex.org).
 * All responses are cached in memory (TTL) to keep the app snappy on
 * GitHub Pages and to avoid hammering the API.
 */

const API_BASE = 'https://api.mangadex.org';
const COVER_BASE = 'https://uploads.mangadex.org/covers';

const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const cache = new Map(); // url -> { expires, data }

const CONTENT_RATINGS = ['safe', 'suggestive'];
const DEFAULT_LANGS = ['en', 'it'];

/* ---------------------------------------------------------------- *
 * Low-level request helpers
 * ---------------------------------------------------------------- */

/**
 * Build a MangaDex-style query string.
 * Arrays become repeated `key[]=v` params, plain objects become `key[sub]=v`.
 */
function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value == null) continue;
    if (Array.isArray(value)) {
      value.forEach((v) => sp.append(`${key}[]`, v));
    } else if (typeof value === 'object') {
      Object.entries(value).forEach(([sub, v]) => sp.append(`${key}[${sub}]`, v));
    } else {
      sp.append(key, value);
    }
  }
  return sp.toString();
}

async function request(path, params = {}, { useCache = true } = {}) {
  const query = buildQuery(params);
  const url = `${API_BASE}${path}${query ? `?${query}` : ''}`;

  if (useCache) {
    const hit = cache.get(url);
    if (hit && hit.expires > Date.now()) return hit.data;
  }

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`MangaDex API error ${res.status} on ${path}`);
  }
  const data = await res.json();
  if (useCache) cache.set(url, { expires: Date.now() + CACHE_TTL, data });
  return data;
}

/* ---------------------------------------------------------------- *
 * Entity parsing
 * ---------------------------------------------------------------- */

function pickLocalized(obj = {}, preferred = ['en', 'it', 'ja-ro', 'ja']) {
  for (const lang of preferred) if (obj[lang]) return obj[lang];
  return Object.values(obj)[0] || '';
}

export function coverUrl(mangaId, fileName, size = 512) {
  if (!fileName) return '';
  // size null -> original file (always exists; thumbnails sometimes 404)
  return size
    ? `${COVER_BASE}/${mangaId}/${fileName}.${size}.jpg`
    : `${COVER_BASE}/${mangaId}/${fileName}`;
}

/** Normalize a raw MangaDex manga entity into a flat object the UI consumes. */
export function parseManga(raw) {
  const attrs = raw.attributes || {};
  const rels = raw.relationships || [];

  const coverRel = rels.find((r) => r.type === 'cover_art');
  const authorRel = rels.find((r) => r.type === 'author');

  const title =
    pickLocalized(attrs.title) ||
    pickLocalized(attrs.altTitles?.find((t) => t.en) || {}) ||
    'Untitled';

  return {
    id: raw.id,
    title,
    description: pickLocalized(attrs.description),
    status: attrs.status || 'unknown',
    year: attrs.year,
    contentRating: attrs.contentRating,
    tags: (attrs.tags || [])
      .map((t) => pickLocalized(t.attributes?.name))
      .filter(Boolean)
      .slice(0, 6),
    author: authorRel?.attributes?.name || '',
    coverFile: coverRel?.attributes?.fileName || '',
    cover: coverUrl(raw.id, coverRel?.attributes?.fileName, 512),
    coverSmall: coverUrl(raw.id, coverRel?.attributes?.fileName, 256),
    // original-size URL, used as a fallback when a thumbnail 404s
    coverFull: coverUrl(raw.id, coverRel?.attributes?.fileName, null),
  };
}

function parseChapter(raw) {
  const attrs = raw.attributes || {};
  const group = (raw.relationships || []).find((r) => r.type === 'scanlation_group');
  const mangaRel = (raw.relationships || []).find((r) => r.type === 'manga');
  return {
    id: raw.id,
    mangaId: mangaRel?.id || null,
    manga: mangaRel?.attributes ? parseManga(mangaRel) : null,
    chapter: attrs.chapter,
    volume: attrs.volume,
    title: attrs.title || '',
    language: attrs.translatedLanguage,
    pages: attrs.pages,
    publishedAt: attrs.publishAt,
    externalUrl: attrs.externalUrl || null,
    group: group?.attributes?.name || '',
    label: attrs.chapter ? `Ch. ${attrs.chapter}` : (attrs.title || 'Oneshot'),
  };
}

/* ---------------------------------------------------------------- *
 * Public API
 * ---------------------------------------------------------------- */

/**
 * Search manga. Returns { items, total, limit, offset }.
 * `order` follows the MangaDex shape, e.g. { followedCount: 'desc' }.
 */
export async function searchManga({ query = '', limit = 24, offset = 0, order = null } = {}) {
  const params = {
    limit,
    offset,
    contentRating: CONTENT_RATINGS,
    includes: ['cover_art', 'author'],
    availableTranslatedLanguage: DEFAULT_LANGS,
    hasAvailableChapters: 'true',
  };
  if (query) params.title = query;
  if (order) params.order = order;
  else if (query) params.order = { relevance: 'desc' };

  const data = await request('/manga', params);
  return {
    items: (data.data || []).map(parseManga),
    total: Math.min(data.total ?? 0, 10000), // MangaDex caps offset at 10k
    limit,
    offset,
  };
}

export const getPopular = (limit = 12, offset = 0) =>
  searchManga({ limit, offset, order: { followedCount: 'desc' } });

export const getRecent = (limit = 12, offset = 0) =>
  searchManga({ limit, offset, order: { latestUploadedChapter: 'desc' } });

/**
 * Fetch many manga at once by id (used to hydrate Library/Progress covers
 * live from the API, exactly like the home grids). Returns a flat array.
 * MangaDex caps `ids[]` at 100 per call, so we chunk.
 */
export async function getMangaByIds(ids = []) {
  const unique = [...new Set(ids)].filter(Boolean);
  if (!unique.length) return [];

  const out = [];
  for (let i = 0; i < unique.length; i += 100) {
    const chunk = unique.slice(i, i + 100);
    const data = await request('/manga', {
      ids: chunk,
      limit: 100,
      includes: ['cover_art', 'author'],
      contentRating: ['safe', 'suggestive', 'erotica', 'pornographic'],
    });
    out.push(...(data.data || []).map(parseManga));
  }
  return out;
}

/** Full details for a single manga. */
export async function getManga(id) {
  const data = await request(`/manga/${id}`, {
    includes: ['cover_art', 'author', 'artist'],
  });
  return parseManga(data.data);
}

/**
 * Paginated chapter feed of a manga (ascending by chapter number).
 * Returns { chapters, total, limit, offset }.
 */
export async function getChapterFeed(mangaId, { limit = 96, offset = 0, includeExternal = true } = {}) {
  const params = {
    limit,
    offset,
    translatedLanguage: DEFAULT_LANGS,
    contentRating: CONTENT_RATINGS,
    includes: ['scanlation_group'],
    order: { volume: 'asc', chapter: 'asc' },
  };
  // For reader navigation we only want chapters MangaDex actually hosts.
  // For the detail list we show external ones too (with an outbound link).
  if (!includeExternal) params.includeExternalUrl = 0;

  const data = await request(`/manga/${mangaId}/feed`, params);
  return {
    chapters: (data.data || []).map(parseChapter),
    total: data.total ?? 0,
    limit,
    offset,
  };
}

/**
 * The complete ordered chapter list of a manga (used by the reader for
 * prev/next navigation and progress %). Fetched in batches and cached.
 */
const fullListCache = new Map(); // mangaId -> chapters[]
export async function getAllChapters(mangaId) {
  if (fullListCache.has(mangaId)) return fullListCache.get(mangaId);

  const all = [];
  let offset = 0;
  const limit = 500;
  // Hard cap of 2000 chapters to stay light on long-runners.
  for (let i = 0; i < 4; i++) {
    const { chapters, total } = await getChapterFeed(mangaId, { limit, offset, includeExternal: false });
    all.push(...chapters);
    offset += limit;
    if (offset >= total) break;
  }
  fullListCache.set(mangaId, all);
  return all;
}

/** Single chapter with its parent manga resolved. */
export async function getChapter(chapterId) {
  const data = await request(`/chapter/${chapterId}`, {
    includes: ['manga', 'scanlation_group'],
  });
  return parseChapter(data.data);
}

/**
 * Page image URLs for a chapter via the at-home server.
 * quality: 'data' (original) | 'data-saver' (compressed).
 * Not cached: at-home base URLs expire after ~15 minutes.
 */
export async function getChapterPages(chapterId, quality = 'data') {
  const data = await request(`/at-home/server/${chapterId}`, {}, { useCache: false });
  const { baseUrl, chapter } = data;
  const files = quality === 'data-saver' ? chapter.dataSaver : chapter.data;
  return files.map((file) => `${baseUrl}/${quality}/${chapter.hash}/${file}`);
}
