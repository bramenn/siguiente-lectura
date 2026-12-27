// Construye el catálogo curado de "Siguiente Lectura" a partir de Open Library + Wikipedia (es).
// Uso: node scripts/build-catalog.mjs [filter|enrich|report|finalize|all]
import fs from 'node:fs/promises';
import path from 'node:path';
import { existsSync } from 'node:fs';
import crypto from 'node:crypto';
import {
  weightedScore, normalize, GUIDE_RE, BAD_AUTHOR_RE, isSelfHelpOrBusiness, isKidsOrPictureBook,
  isSagaByMeta, classifyGenre, sagaFlags, SAGA_TITLE_PATTERNS, SELF_TITLE_PATTERNS, SELF_AUTHOR_RE, isComicOrGraphic, isTechnicalOrTextbook,
} from './lib-catalog.mjs';

const STAGE = process.argv[2] || 'all';
const CACHE = path.resolve('scripts/.cache');
// Si openlibrary.org no responde directamente desde esta red, se puede usar el proxy de Google Traductor:
// OL_BASE=https://openlibrary-org.translate.goog node scripts/build-catalog.mjs enrich
const OL_BASE = (process.env.OL_BASE || 'https://openlibrary.org').replace(/\/$/, '');
const OL_VIA_PROXY = OL_BASE !== 'https://openlibrary.org';
function olUrl(pathAndQuery) {
  if (!OL_VIA_PROXY) return OL_BASE + pathAndQuery;
  const sep = pathAndQuery.includes('?') ? '&' : '?';
  return OL_BASE + pathAndQuery + sep + '_x_tr_sl=auto&_x_tr_tl=es&_x_tr_hl=es';
}
const OUT_DATA = path.resolve('src/data/catalog.json');
const COVERS_DIR = path.resolve('public/covers');
const UA = 'SiguienteLecturaCatalogBuilder/1.0 (proyecto personal sin fines comerciales)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJSON = async (p) => JSON.parse(await fs.readFile(p, 'utf8'));
const writeJSON = async (p, v) => { await fs.mkdir(path.dirname(p), { recursive: true }); await fs.writeFile(p, JSON.stringify(v)); };

let fetchCount = 0;
async function fetchJSON(url, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      fetchCount++;
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
      if (res.status === 404) return null;
      if (res.status === 429) { await sleep(2500 * (i + 1)); continue; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      lastErr = e;
      await sleep(900 * (i + 1) + Math.random() * 500);
    }
  }
  throw lastErr || new Error('No se pudo obtener ' + url);
}

async function mapPool(items, concurrency, fn, label) {
  let i = 0, done = 0;
  const started = Date.now();
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      try { await fn(items[idx], idx); } catch (e) { console.error(`[${label}] error en ${items[idx]?.olid || items[idx]?.key || idx}: ${e?.message || e}`); }
      done++;
      if (done % 25 === 0 || done === items.length) {
        console.log(`[${label}] ${done}/${items.length} (${((Date.now() - started) / 1000).toFixed(0)}s, ${fetchCount} fetch)`);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
}

// ---------- 1. FILTRADO ----------------------------------------------------

const OVERRIDES_FILE = path.resolve('scripts/overrides.json');

async function loadOverrides() {
  return existsSync(OVERRIDES_FILE) ? await readJSON(OVERRIDES_FILE) : { block: [], allow: [] };
}

async function stageFilter() {
  const { docs } = await readJSON(path.join(CACHE, 'search.json'));
  const overrides = await loadOverrides();
  const allowSet = new Set(overrides.allow || []);
  const candidates = [];
  const rescuePool = [];
  const stats = { total: docs.length, lowVotes: 0, lowScore: 0, lowRating: 0, guide: 0, kids: 0, saga: 0, poetry: 0, comic: 0, technical: 0, self: 0 };
  const MINV = Number(process.env.MIN_VOTES || 3);
  for (const d of docs) {
    const v = d.ratings_count || 0, R = d.ratings_average || 0;
    if (v < MINV) { stats.lowVotes++; continue; }
    if (R < 3.0) { stats.lowRating++; continue; }
    const score = weightedScore(d);
    if (score < 6.0) { stats.lowScore++; continue; }
    const title = d.title || '';
    const author = (d.author_name || []).join(' ');
    if (!title || !author) continue;
    if (GUIDE_RE.test(title) || BAD_AUTHOR_RE.test(author)) { stats.guide++; continue; }
    if (isKidsOrPictureBook(d)) { stats.kids++; continue; }
    const olid = d.key.replace('/works/', '');
    if (isSagaByMeta(d) && !allowSet.has(olid)) { stats.saga++; continue; }
    // Excluimos poesía e historietas/cómics/manga por regla del usuario.
    const genreInfo = classifyGenre(d);
    if (genreInfo.genre === 'Poesía') { stats.poetry++; continue; }
    if (isComicOrGraphic(d)) { stats.comic++; continue; }
    // Fuera libros técnicos, manuales y de texto de cualquier carrera.
    if (genreInfo.genre === 'Tecnología' || genreInfo.genre === 'Medicina y salud' || isTechnicalOrTextbook(d)) { stats.technical++; continue; }
    const rec = {
      key: d.key, olid: d.key.replace('/works/', ''), title: d.title, authors: (d.author_name || []).slice(0, 3),
      ratingsAverage: R, ratingsCount: v, score, year: d.first_publish_year || null,
      pagesMedian: d.number_of_pages_median || null, coverI: d.cover_i || null,
      subjects: d.subject || [], languages: d.language || [],
      genre: genreInfo,
    };
    const self = isSelfHelpOrBusiness(d);
    if (self) {
      stats.self++;
      rec.blocked = 'autoayuda/negocios';
      rescuePool.push(rec);
      continue;
    }
    candidates.push(rec);
  }
  candidates.sort((a, b) => b.score - a.score || b.ratingsCount - a.ratingsCount);
  // Rescatables: los mejores libros de autoayuda/negocios para que el usuario pueda exceptuarlos.
  rescuePool.sort((a, b) => b.ratingsCount - a.ratingsCount);
  const rescues = rescuePool.slice(0, 14);
  await writeJSON(path.join(CACHE, 'candidates.json'), { stats, candidates, rescues });
  console.log('Filtrado:', stats, '→ candidatos:', candidates.length, '| rescatables:', rescues.length);
}

// ---------- 2. ENRIQUECIMIENTO --------------------------------------------

const SPA_LANG = /\/languages\/spa$/i;
const BAD_EDITION_RE = /(bilingual|bilingüe|bilingue|to learn spanish|synchronised|line-by-line|parallel text|study guide|summary|workbook|activity book|coloring|graphic novel|novela gráfica|historia gráfica|historia grafica|adaptación al cómic|adaptacion al comic|adaptación gráfica|\bmanga\b|guía de lectura|guia de lectura|resumen y análisis|sparknotes|cliffsnotes|large print|letra grande|edición anotada|annotated edition|edición comentada|edición ilustrada|edicion ilustrada|illustrated edition|edition illustrée|édition bilingue|pour apprendre|affichage ligne)/i;
const LOW_QUALITY_PUBLISHER_RE = /(createspace|independently published|amazon|book on demand|bubok|lulu)/i;

// Detección aproximada del idioma de un título (para no elegir ediciones en inglés etiquetadas
// por error como españolas en Open Library).
const EN_TITLE_WORDS = new Set(['the', 'of', 'and', 'to', 'in', 'for', 'with', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'is', 'are', 'on', 'at', 'by', 'from', 'this', 'that', 'it', 'not', 'you', 'we', 'they', 'she', 'he', 'how', 'what', 'why', 'when', 'where', 'who', 'will', 'can', 'do', 'does', 'did', 'be', 'been', 'was', 'were', 'one', 'two', 'three', 'all', 'some', 'more', 'most', 'other', 'into', 'than', 'then', 'over', 'under', 'after', 'before', 'about', 'again', 'once', 'here', 'there', 'very', 'ready', 'player', 'good', 'bad', 'best', 'last', 'first', 'new', 'old', 'little', 'big', 'great', 'dark', 'black', 'white', 'red', 'blue', 'dead', 'man', 'men', 'woman', 'women', 'boy', 'girl', 'life', 'death', 'love', 'night', 'day', 'world', 'time', 'war', 'peace', 'book', 'story', 'stories', 'house', 'home', 'city', 'road', 'way', 'secret', 'shadow', 'light', 'king', 'queen', 'god', 'gods', 'sons', 'daughter', 'wife', 'husband', 'friend', 'friends', 'name', 'rose', 'wind', 'fire', 'ice', 'game', 'thrones', 'hunger', 'mockingbird', 'watchman', 'handmaid', 'tale', 'cider', 'spirits', 'forest', 'river', 'sea', 'ocean', 'mountain', 'tree', 'trees', 'heart', 'mind', 'power', 'people', 'things', 'everything', 'nothing', 'something', 'never', 'always', 'because', 'though', 'although', 'while', 'during', 'without', 'within', 'against', 'between', 'among', 'through', 'across', 'along', 'around', 'behind', 'below', 'beside', 'beyond', 'above', 'upon', 'off', 'out', 'up', 'down', 'away', 'back', 'still', 'just', 'only', 'even', 'ever', 'much', 'many', 'few', 'less', 'least', 'own', 'same', 'such', 'both', 'each', 'every', 'either', 'neither', 'another', 'any', 'nor', 'too', 'as', 'if', 'or', 'but', 'yet']);
const ES_TITLE_WORDS = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'al', 'en', 'y', 'e', 'o', 'u', 'que', 'por', 'para', 'con', 'sin', 'sobre', 'entre', 'su', 'sus', 'se', 'lo', 'le', 'les', 'como', 'más', 'pero', 'cuando', 'donde', 'quien', 'quienes', 'este', 'esta', 'esto', 'estos', 'estas', 'ese', 'esa', 'eso', 'esos', 'esas', 'mi', 'mis', 'tu', 'tus', 'te', 'ti', 'nos', 'nuestro', 'nuestra', 'nuestros', 'nuestras', 'es', 'era', 'eran', 'fue', 'fueron', 'ser', 'estar', 'hay', 'muy', 'ya', 'todo', 'toda', 'todos', 'todas', 'otro', 'otra', 'otros', 'otras', 'desde', 'hasta', 'hacia', 'según', 'durante', 'mientras', 'porque', 'aunque', 'si', 'ni', 'también', 'solo', 'sólo', 'aquí', 'allí', 'así', 'qué', 'quién', 'cuál', 'dónde', 'cuándo', 'cuanto', 'cien', 'ciento', 'mil', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'años', 'año', 'días', 'día', 'noches', 'noche', 'vida', 'muerte', 'amor', 'casa', 'ciudad', 'mundo', 'historia', 'tiempo', 'agua', 'fuego', 'sangre', 'guerra', 'paz', 'libro', 'camino', 'viaje', 'secreto', 'sombra', 'luz', 'oscuridad', 'fin', 'principio', 'última', 'último', 'primera', 'primer', 'segundo', 'segunda', 'hijos', 'hijo', 'hija', 'padre', 'madre', 'hermano', 'hermana', 'hombre', 'mujer', 'niño', 'niña', 'rey', 'reina', 'dios', 'dioses', 'señor', 'señora', 'pequeña', 'pequeño', 'grande', 'nuevo', 'nueva', 'viejo', 'vieja', 'mejor', 'peor', 'tan', 'bien', 'mal', 'cada', 'algo', 'nada', 'alguien', 'nadie', 'mismo', 'misma']);

function titleLang(title) {
  const tokens = normalize(title).split(' ').filter((t) => t.length > 1);
  if (!tokens.length) return 0;
  const en = tokens.filter((t) => EN_TITLE_WORDS.has(t)).length;
  const es = tokens.filter((t) => ES_TITLE_WORDS.has(t)).length;
  if (es > en && es > 0) return 1;
  if (en > es && en > 0) return -1;
  return 0;
}

function cleanEditionTitle(raw) {
  let t = String(raw || '').replace(/\s+/g, ' ').trim();
  // "Carrie / Carrie" o "Hamlet / William Shakespeare" → nos quedamos con la primera parte.
  const slashParts = t.split(/\s*\/\s+/);
  if (slashParts.length > 1 && slashParts[0].length >= 3) t = slashParts[0];
  // Etiquetas comerciales de edición: "[Paperback]", "[Kindle Edition]", "(Spanish Edition)"…
  t = t.replace(/\s*\[(paperback|hardcover|kindle( edition)?|ebook|e-book|audio ?cd|audible( audiobook)?|mass market paperback|trade paperback|large print|spanish edition|edición en español|poche|broché)\]\s*/gi, ' ');
  t = t.replace(/\s*\((spanish edition|spanish language edition|edición en español|edicion en espanol|spanish-language edition|illustrated edition|edición ilustrada|edicion ilustrada|edición bilingüe|edicion bilingue)\)\s*$/i, ' ');
  t = t.replace(/\s*[-–—]\s*\d+\.?\s*(edicion|edición|ed\.?|edition)\s*$/i, ' ');
  t = t.replace(/\s*\((nueva|nueva edición|nueva edicion|new edition|edición especial|edicion especial|premi[oa] nobel[^)]*|premio[^)]*)\)\s*$/i, ' ');
  t = t.replace(/\bu\s+ltimo\b/gi, 'último').replace(/\s+/g, ' ').replace(/\s*[\/:]\s*$/, '').trim();
  return t;
}

function pickSpanishEdition(editions, work) {
  const spa = (editions || []).filter((e) =>
    (e.languages || []).some((l) => SPA_LANG.test(l.key || '')) && !BAD_EDITION_RE.test(String(e.title || '') + ' ' + String((e.publishers || []).join(' '))));
  if (!spa.length) return null;
  const workTitleNorm = normalize(work.title);
  const scored = spa.map((e) => {
    const covers = (e.covers || []).filter((c) => typeof c === 'number' && c > 0);
    const cover = covers[0] || null;
    const pages = e.number_of_pages || 0;
    const year = (String(e.publish_date || '').match(/\b(1[5-9]\d{2}|20\d{2})\b/) || [])[1];
    const title = cleanEditionTitle(e.title || work.title);
    const titleDiffers = title && normalize(title) !== workTitleNorm ? 1 : 0;
    const publisher = (e.publishers || [])[0] || null;
    const lang = titleLang(title);
    const workLang = titleLang(work.title);
    let sc = 0;
    if (cover) sc += 6;
    if (pages >= 60 && pages <= 2500) sc += 3;
    if (year) sc += 1.5;
    if (titleDiffers) sc += 0.5;
    if (publisher) sc += 1;
    if (e.isbn_13 || e.isbn_10) sc += 0.25;
    // Fuerte preferencia por títulos en español; penalización si el título parece inglés.
    sc += lang * 3.5;
    if (lang === -1) sc -= 1.5;
    if (lang === 1 && workLang === 1 && normalize(title) === workTitleNorm) sc += 2.5;
    if (pages > 1200 && work.pagesMedian && pages > work.pagesMedian * 2.2) sc -= 4;
    if (publisher && LOW_QUALITY_PUBLISHER_RE.test(publisher)) sc -= 2.5;
    if (title.length > 75) sc -= 3;
    if (/[[\]()]/.test(String(e.title || ''))) sc -= 1.5;
    if (/[{}]|paperback|kindle|audible/i.test(String(e.title || ''))) sc -= 2;
    return { e, cover, pages, year, title, publisher, sc };
  }).sort((a, b) => b.sc - a.sc);
  const best = scored[0];
  const title = best.title || cleanEditionTitle(work.title);
  let pages = best.pages;
  if ((!pages || pages < 60) && work.pagesMedian) pages = work.pagesMedian;
  if (pages && pages > 3000) pages = work.pagesMedian || 0;
  return {
    title, pages: pages || work.pagesMedian || null, year: best.year ? Number(best.year) : work.year,
    coverI: best.cover || work.coverI || null, publisher: best.publisher || null,
    isbn: best.e.isbn_13?.[0] || best.e.isbn_10?.[0] || null,
    olEditionKey: best.e.key || null, spanishEditions: spa.length,
  };
}

function nameTokens(name) {
  return normalize(name).split(' ').filter((t) => t.length >= 3 && !['del', 'los', 'las', 'van', 'von', 'der', 'jr'].includes(t));
}
function shortAuthor(authors) {
  const toks = nameTokens(authors[0] || '');
  return toks.slice(-2).join(' ');
}

// Cola global y educada para la API REST de Wikipedia (respeta 429 / Retry-After).
let wikiChain = Promise.resolve();
let lastWikiAt = 0;
const WIKI_GAP_MS = 950;
async function wikiRequest(url) {
  const run = async () => {
    for (let attempt = 0; attempt < 8; attempt++) {
      const wait = Math.max(0, lastWikiAt + WIKI_GAP_MS - Date.now());
      if (wait > 0) await sleep(wait);
      lastWikiAt = Date.now();
      let res;
      try {
        res = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA, Accept: 'application/json' } });
      } catch {
        await sleep(2500);
        continue;
      }
      if (res.status === 429) {
        const ra = parseFloat(res.headers.get('retry-after') || '0');
        const waitMs = Math.min(90000, Math.max(2500, (Number.isFinite(ra) && ra > 0 ? ra * 1000 : 5000) + 500));
        if (attempt === 0) console.log(`[wiki] 429: esperando ${(waitMs / 1000).toFixed(1)}s…`);
        await sleep(waitMs);
        continue;
      }
      if (res.status === 404 || res.status === 410) return { __status: res.status };
      if (!res.ok) { await sleep(2000); continue; }
      try { return await res.json(); } catch { return null; }
    }
    return null;
  };
  const p = wikiChain.then(run, run);
  wikiChain = p.then(() => undefined, () => undefined);
  return p;
}

function cleanExtract(raw) {
  let extract = (raw || '').replace(/\s+/g, ' ').replace(/\u200b/g, '').trim();
  if (extract.length > 720) {
    const cut = extract.slice(0, 720);
    const lastDot = cut.lastIndexOf('. ');
    extract = lastDot > 300 ? cut.slice(0, lastDot + 1) : cut.trimEnd() + '…';
  }
  return extract;
}

/** Busca el artículo de Wikipedia en español probando directamente variantes del título. */
async function findWiki(work, spanishTitle) {
  const titleVariants = [];
  for (const base of [spanishTitle, work.title]) {
    if (!base) continue;
    titleVariants.push(base, `${base} (novela)`, `${base} (libro)`, `${base} (ensayo)`);
  }
  const unique = [...new Set(titleVariants.map((t) => t.trim()).filter(Boolean))];
  const authorsToks = work.authors.slice(0, 2).flatMap((a) => nameTokens(a)).filter((t) => t.length >= 4);
  for (const variant of unique) {
    const url = 'https://es.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(variant.replace(/ /g, '_'));
    const j = await wikiRequest(url);
    if (!j || j.__status || j.type !== 'standard' || !j.extract) continue;
    if (/desambiguaci[oó]n/i.test(j.title || '') || (j.description || '').toLowerCase().includes('desambiguación')) continue;
    const extract = cleanExtract(j.extract);
    if (extract.length < 110) continue;
    const pt = normalize(j.title || '');
    const bt = normalize(spanishTitle || work.title);
    let titleOk = pt === bt || pt.startsWith(bt) || bt.startsWith(pt);
    if (!titleOk) {
      const a = new Set(bt.split(' ').filter((t) => t.length > 2));
      const b = new Set(pt.split(' ').filter((t) => t.length > 2));
      let inter = 0; for (const t of a) if (b.has(t)) inter++;
      titleOk = inter / Math.max(1, Math.min(a.size, b.size)) >= 0.62;
    }
    if (!titleOk) continue;
    const exNorm = normalize(extract + ' ' + (j.description || ''));
    const authorHit = authorsToks.some((t) => exNorm.includes(t));
    const looksLikeBook = /novela|libro|ensayo|obra|escritor|escritora|autor|autora|poemario|biografía|memorias|cómic|historieta|cuentos|relatos|filosof|publicad/i.test(extract + ' ' + (j.description || ''));
    if (!authorHit && !looksLikeBook) continue;
    if (/pel[ií]cula|serie de televisi[oó]n|telenovela|[aá]lbum|videojuego|personaje/i.test(pt) && !looksLikeBook) continue;
    return {
      pageTitle: j.title,
      url: j.content_urls?.desktop?.page || ('https://es.wikipedia.org/wiki/' + encodeURIComponent(String(j.title).replace(/ /g, '_'))),
      extract,
      flags: sagaFlags(extract),
    };
  }
  return null;
}

// --- Sinopsis: descripción de Open Library, traducida al español si hace falta ---
// Palabras funcionales que delatan inglés, neerlandés, alemán, francés o portugués.
const OTHER_STOP = /\b(the|and|of|to|in|is|was|that|with|for|as|his|her|on|by|this|it|an|are|from|at|be|has|have|not|but|or|which|their|they|you|one|all|would|there|who|more|when|what|so|if|can|into|than|then|its|about|after|been|were|also|would|could|should|het|een|van|voor|niet|zijn|werd|geboren|boek|titel|dagboek|schreef|over|naar|maar|ook|als|bij|uit|tot|und|der|die|das|mit|von|für|nicht|ein|eine|einer|ist|sind|wurde|buch|roman|auch|auf|dem|den|des|les|des|une|dans|pour|avec|sur|qui|pas|est|sont|aux|par|plus|mais|não|nao|uma|com|das|em|foi|seu|sua|são|sao)\b/gi;
// Palabras claramente españolas (evitamos "de", "en", "in", "la"… que existen en varios idiomas).
const ES_STOP = /\b(el|los|las|una|que|por|para|con|del|al|es|fue|sus|como|más|pero|entre|este|esta|son|han|desde|hasta|sobre|también|muy|sin|nos|les|lo|ya|todo|todos|porque|donde|quien|obra|libro|novela|historia|escritor|escritora|publicad|autor|autora|nació|nacido|considerad|conocid|relata|cuenta|narra)\b/gi;

function looksSpanish(text) {
  const t = normalize(text.slice(0, 1800));
  const other = (t.match(OTHER_STOP) || []).length;
  const es = (t.match(ES_STOP) || []).length;
  return es >= 2 && es >= other * 0.9;
}

function cleanText(raw) {
  return String(raw || '')
    .replace(/^\s*(de|from)\s*\[?wikipedia\]?\s*:?\s*/i, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h\d)>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/\[\d+\]/g, '')
    .replace(/[*_#`]+/g, '')
    .replace(/\(http[^)]+\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function trimSynopsis(text, max = 760) {
  let t = (text || '').replace(/\s+/g, ' ').replace(/\u200b/g, '').trim();
  if (t.length > max) {
    const cut = t.slice(0, max);
    const lastEnd = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
    t = lastEnd > 320 ? cut.slice(0, lastEnd + 1) : cut.trimEnd() + '…';
  }
  t = t.replace(/^["“”']+|["“”']+$/g, '').trim();
  // Comilla de apertura huérfana: «"It" es una novela...» → «It es una novela...»
  if (/^["“”']/.test(t) && !/["“”']/.test(t.slice(1, 60))) t = t.slice(1).trim();
  t = t.replace(/\s*\((?:fuente|source)[^)]*\)?\.?$/i, '').trim();
  return t;
}

const GTX_LANES = 2;
const gtxChains = Array.from({ length: GTX_LANES }, () => Promise.resolve());
const lastGtxAt = Array.from({ length: GTX_LANES }, () => 0);
async function gtxTranslate(text) {
  let laneHash = 0;
  for (let i = 0; i < Math.min(text.length, 200); i++) laneHash = (laneHash * 31 + text.charCodeAt(i)) >>> 0;
  const lane = laneHash % GTX_LANES;
  const run = async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const wait = Math.max(0, lastGtxAt[lane] + 260 - Date.now());
      if (wait > 0) await sleep(wait);
      lastGtxAt[lane] = Date.now();
      // Endpoint ligero de Google Translate (clients5) con respaldo en gtx y MyMemory.
      try {
        const url = 'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=es&q=' + encodeURIComponent(text);
        const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
        if (res.ok) {
          const j = await res.json();
          let out = '';
          if (Array.isArray(j)) {
            out = typeof j[0] === 'string'
              ? j[0]
              : Array.isArray(j[0]) ? j[0].map((s) => (Array.isArray(s) ? s[0] : s)).join('') : '';
          }
          if (out && out.length > 20) return out;
        }
      } catch { /* siguiente intento */ }
      await sleep(700 * (attempt + 1));
    }
    // Último recurso: MyMemory (trocea si hace falta)
    try {
      const chunks = [];
      for (let i = 0; i < text.length; i += 450) chunks.push(text.slice(i, i + 450));
      const parts = [];
      for (const c of chunks) {
        const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(c) + '&langpair=en|es', { signal: AbortSignal.timeout(20000) });
        if (!r.ok) return null;
        const j = await r.json();
        const t = j?.responseData?.translatedText;
        if (!t) return null;
        parts.push(t);
        await sleep(400);
      }
      return parts.join(' ');
    } catch {
      return null;
    }
  };
  const p = gtxChains[lane].then(run, run);
  gtxChains[lane] = p.then(() => undefined, () => undefined);
  return p;
}

async function getSynopsis(rec) {
  const wFile = path.join(CACHE, 'works', `${rec.olid}.json`);
  let w;
  if (existsSync(wFile)) w = await readJSON(wFile);
  else {
    w = await fetchJSON(olUrl(`/works/${rec.olid}.json`));
    await writeJSON(wFile, w);
    await sleep(30);
  }
  const raw = typeof w?.description === 'string' ? w.description : w?.description?.value || '';
  const cleaned = cleanText(raw);
  if (cleaned.length < 90) return null;
  const base = cleaned.slice(0, 1400);
  let synopsis;
  let translated = false;
  if (looksSpanish(base)) synopsis = trimSynopsis(base);
  else {
    const key = crypto.createHash('md5').update(base).digest('hex');
    const tFile = path.join(CACHE, 'translations', `${key}.json`);
    let t = existsSync(tFile) ? await readJSON(tFile) : null;
    if (!t) {
      const out = await gtxTranslate(base);
      t = { text: out || '' };
      if (out) await writeJSON(tFile, t);
    }
    // Si el resultado guardado no está en español (p. ej. se tradujo desde otro idioma sin detectar),
    // reintentamos con detección automática de idioma.
    if (t && t.text && !looksSpanish(t.text)) {
      const out = await gtxTranslate(base);
      if (out && looksSpanish(out)) {
        t = { text: out };
        await writeJSON(tFile, t);
      }
    }
    if (!t.text || t.text.length < 60) return null;
    synopsis = trimSynopsis(t.text);
    translated = true;
  }
  if (synopsis.length < 80) return null;
  return { synopsis, translated, flags: sagaFlags(synopsis) };
}

const FALLBACK_SYNOPSIS = 'Sinopsis no disponible por ahora. Este libro cuenta con una edición en español; puedes consultar más detalles en su ficha de Open Library.';

async function enrichOne(rec) {
  const edFile = path.join(CACHE, 'editions', `${rec.olid}.json`);
  let editions;
  if (existsSync(edFile)) editions = await readJSON(edFile);
  else {
    const j = await fetchJSON(olUrl(`/works/${rec.olid}/editions.json?limit=100`));
    editions = j?.entries || [];
    await writeJSON(edFile, editions);
    await sleep(35);
  }
  const ed = pickSpanishEdition(editions, rec);
  if (!ed) return null;

  const synFile = path.join(CACHE, 'synopsis', `${rec.olid}.json`);
  let syn = existsSync(synFile) ? await readJSON(synFile) : null;
  if (!syn || !syn.synopsis || !looksSpanish(syn.synopsis)) {
    syn = await getSynopsis(rec);
    if (syn) await writeJSON(synFile, syn);
  }
  if (!syn || !syn.synopsis) {
    // Sin sinopsis en Open Library: incluimos el libro igualmente (lo importante es que tenga edición en español).
    syn = { synopsis: FALLBACK_SYNOPSIS, translated: false, flags: [] };
  }
  if (ed.pages && ed.pages < 50) return null;
  const wiki = { synopsis: syn.synopsis, extracted: syn.translated, flags: syn.flags || [] };
  let genre = rec.genre.genre;
  let family = rec.genre.family;
  // Si la sinopsis deja claro que es una novela pero las materias de Open Library no lo reflejaban.
  const synopsisHead = syn.synopsis.slice(0, 320);
  if (family === 'no_ficcion' && /\b(es una novela|es la novela|novela (satírica|polic|negra|de terror|de ciencia|de fantas|histórica|historica|juvenil|romántica|romantica|de suspense|de aventuras|contemporánea|contemporanea|corta|gráfica)|novel by|is a novel)\b/i.test(synopsisHead)) {
    genre = 'Narrativa contemporánea';
    family = 'ficcion';
  }

  return {
    olid: rec.olid,
    title: ed.title,
    originalTitle: normalize(rec.title) !== normalize(ed.title) ? rec.title : null,
    authors: rec.authors,
    synopsis: wiki.synopsis,
    synopsisTranslated: !!syn.translated,
    sourceUrl: `https://openlibrary.org/works/${rec.olid}`,
    genre,
    family,
    score: rec.score,
    ratingsAverage: rec.ratingsAverage,
    ratingsCount: rec.ratingsCount,
    year: ed.year || rec.year,
    pages: ed.pages || null,
    coverId: ed.coverI || null,
    publisher: ed.publisher || null,
    isbn: ed.isbn || null,
    subjects: rec.subjects,
    wikiFlags: wiki.flags || [],
    blocked: rec.blocked || null,
    _rawTitle: rec.title,
  };
}

async function stageEnrich() {
  const { candidates, rescues } = await readJSON(path.join(CACHE, 'candidates.json'));
  // Priorizamos los libros más conocidos (más votos) para que el catálogo tenga títulos contrastados.
  const WIKI_LIMIT = Number(process.env.WIKI_LIMIT || 99999);
  const ENRICH_CONCURRENCY = Number(process.env.ENRICH_CONCURRENCY || 6);
  const overrides = await loadOverrides();
  const duos = existsSync(path.resolve('scripts/duologies.json')) ? await readJSON(path.resolve('scripts/duologies.json')) : [];
  const special = new Set([...(overrides.allow || []), ...duos.flatMap((g) => g.olids)]);
  const sorted = [...candidates].sort((a, b) => b.ratingsCount - a.ratingsCount);
  const top = sorted.slice(0, WIKI_LIMIT);
  const topIds = new Set(top.map((c) => c.olid));
  const extras = sorted.filter((c) => special.has(c.olid) && !topIds.has(c.olid));
  const all = [...top, ...extras, ...rescues];
  const outFile = path.join(CACHE, 'enriched.json');
  const results = existsSync(outFile) ? await readJSON(outFile) : [];
  const doneSet = new Set(results.map((r) => r.olid));
  const pending = all.filter((r) => !doneSet.has(r.olid));
  console.log(`Enriqueciendo ${pending.length} pendientes (ya hay ${results.length}) con concurrencia ${ENRICH_CONCURRENCY}…`);
  let completed = 0;
  await mapPool(pending, ENRICH_CONCURRENCY, async (rec) => {
    const r = await enrichOne(rec);
    if (r) results.push(r);
    completed++;
    if (completed % 50 === 0 || completed === pending.length) await writeJSON(outFile, results);
  }, 'enrich');
  // ordenar y guardar
  results.sort((a, b) => b.ratingsCount - a.ratingsCount);
  await writeJSON(outFile, results);
  const ok = results.filter((r) => !r.blocked);
  const noWiki = all.length - results.length;
  console.log(`Enriquecidos con edición en español + sinopsis: ${results.length}/${all.length} (descartados sin edición/sinopsis: ${noWiki})`);
}

// ---------- 3. INFORME -----------------------------------------------------

async function stageReport() {
  const enriched = await readJSON(path.join(CACHE, 'enriched.json'));
  const lines = [];
  const byGenre = {};
  const pass = enriched.filter((r) => !r.blocked && r.wikiFlags.length === 0);
  for (const r of pass) byGenre[r.genre] = (byGenre[r.genre] || 0) + 1;
  lines.push(`TOTAL enriquecidos: ${enriched.length} | sin flags: ${pass.length}`);
  lines.push('Por género: ' + JSON.stringify(byGenre, null, 0));
  lines.push('');
  lines.push('=== SIN FLAGS (candidatos limpios) ===');
  for (const r of pass) {
    lines.push(`${r.score} | ${r.ratingsCount}v | ${r.olid} | ${r.title} — ${r.authors.slice(0, 2).join(', ')} | ${r.year} | ${r.pages}p | ${r.genre}/${r.family} | RAW: ${r._rawTitle}`);
  }
  lines.push('');
  lines.push('=== CON FLAGS DE SAGA (revisar) ===');
  for (const r of enriched.filter((r) => !r.blocked && r.wikiFlags.length)) {
    lines.push(`${r.score} | ${r.ratingsCount}v | ${r.olid} | ${r.title} — ${r.authors.slice(0, 2).join(', ')} | ${r.pages}p | ${r.genre} | FLAGS: ${r.wikiFlags.join(', ')} | ${r.synopsis.slice(0, 140)}`);
  }
  lines.push('');
  lines.push('=== RESCATABLES (bloqueados) ===');
  for (const r of enriched.filter((r) => r.blocked)) {
    lines.push(`${r.score} | ${r.ratingsCount}v | ${r.olid} | ${r.title} — ${r.authors[0]} | ${r.pages}p | ${r.genre} | FLAGS: ${r.wikiFlags.join(', ') || '—'} | ${r.synopsis.slice(0, 120)}`);
  }
  await fs.writeFile(path.join(CACHE, 'review.txt'), lines.join('\n'));
  console.log(`Informe: ${lines.length} líneas. Sin flags: ${pass.length}. Revisa scripts/.cache/review.txt`);
}

// ---------- 4. FINALIZACIÓN ------------------------------------------------

async function downloadCover(coverId, slug) {
  await fs.mkdir(COVERS_DIR, { recursive: true });
  const dest = path.join(COVERS_DIR, `${slug}.jpg`);
  if (existsSync(dest)) {
    const st = await fs.stat(dest);
    if (st.size > 2000) return true;
  }
  if (!coverId) return false;
  for (const size of ['M', 'L']) {
    try {
      const res = await fetch(`https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg?default=false`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(7000) });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 2500 && buf[0] === 0xff && buf[1] === 0xd8) {
        await fs.writeFile(dest, buf);
        return true;
      }
    } catch { /* ignorar */ }
  }
  return false;
}

function slugify(s) {
  return normalize(s).replace(/[^a-z0-9]+/g, '-').slice(0, 48).replace(/^-+|-+$/g, '');
}

// Pistas en la sinopsis para descartar cómics/manga y poemarios que se cuelen por materias ambiguas.
const COMIC_SYNOPSIS_RE = /(es un c[oó]mic|es una historieta|es un manga|es una novela gr[aá]fica|serie de manga|manga japon[eé]s|guionista de c[oó]mics?|dibujante de c[oó]mics?|tomo recopilatorio|recopilaci[oó]n de (tiras c[oó]micas|historietas)|colecci[oó]n de historietas|tiras c[oó]micas de|c[oó]mic autobiogr[aá]fico|memoria gr[aá]fica)/i;
const POETRY_SYNOPSIS_RE = /(poemario|libro de poemas|colecci[oó]n de poemas|antolog[ií]a po[eé]tica|escrito en verso|poes[ií]a (contempor[aá]nea|l[ií]rica|espa[nñ]ola|hispanoamericana)|es un poema [eé]pico|poema [eé]pico|poes[ií]a completa|obras po[eé]ticas)/i;

async function stageFinalize() {
  const enriched = await readJSON(path.join(CACHE, 'enriched.json'));
  // Los más populares primero: si una obra aparece duplicada, se queda la edición con más valoraciones.
  enriched.sort((a, b) => b.ratingsCount - a.ratingsCount || b.score - a.score);
  const overrides = await loadOverrides();
  const blockSet = new Set(overrides.block || []);
  const allowSet = new Set(overrides.allow || []);
  const duos = existsSync(path.resolve('scripts/duologies.json')) ? await readJSON(path.resolve('scripts/duologies.json')) : [];
  const duoInfo = new Map();
  const duoTitle = new Map();
  for (const g of duos) {
    g.olids.forEach((olid, idx) => {
      duoInfo.set(olid, { name: g.name, position: idx + 1, total: g.olids.length });
      if (Array.isArray(g.titles) && g.titles[idx]) duoTitle.set(olid, g.titles[idx]);
    });
  }

  const seen = new Set();
  const picked = [];
  for (const r of enriched) {
    if (blockSet.has(r.olid)) continue;
    if (r.blocked) {
      // Los rescatables se incluyen siempre, marcados como vetados, para listarlos en Ajustes.
    } else {
      // Poesía e historietas/cómics/manga quedan fuera siempre (también si se colaron por una
      // clasificación o una edición en español distinta).
      if (r.genre === 'Poesía') continue;
      if (isComicOrGraphic({ title: r.title, authors: r.authors, subject: r.subjects })) continue;
      if (r.synopsis && r.synopsis !== FALLBACK_SYNOPSIS) {
        if (COMIC_SYNOPSIS_RE.test(r.synopsis)) continue;
        if (POETRY_SYNOPSIS_RE.test(r.synopsis)) continue;
      }
      // Fuera libros técnicos, manuales y de texto de cualquier carrera.
      if (r.genre === 'Tecnología' || r.genre === 'Medicina y salud') continue;
      if (isTechnicalOrTextbook({ title: `${r.title || ''} ${r._rawTitle || ''}`, authors: r.authors, subject: r.subjects }, r.synopsis)) continue;
      const flagged = (r.wikiFlags || []).length > 0;
      if (flagged && !allowSet.has(r.olid)) continue;
      // El título de la edición española también puede delatar sagas, autoayuda o ediciones no deseadas
      // (p. ej. "Estuche…", "Trilogía…", "Hábitos atómicos").
      if (!allowSet.has(r.olid)) {
        const nt = normalize(r.title);
        if (SAGA_TITLE_PATTERNS.some((re) => re.test(nt))) continue;
        if (SELF_TITLE_PATTERNS.some((re) => re.test(nt))) continue;
        if (SELF_AUTHOR_RE.test((r.authors || []).join(' | '))) continue;
        if (BAD_EDITION_RE.test(r.title) || GUIDE_RE.test(r.title)) continue;
      }
    }
    // claves y títulos duplicados
    const dedupe = normalize(r.title) + '|' + normalize((r.authors[0] || '').split(' ').slice(-1)[0]);
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    picked.push(r);
  }
  console.log('Seleccionados antes de portadas:', picked.length);

  await fs.mkdir(COVERS_DIR, { recursive: true });
  const COVER_CONCURRENCY = Number(process.env.COVER_CONCURRENCY || 10);
  const catalog = new Array(picked.length);
  let coverOk = 0;
  let coverDone = 0;
  const coverStart = Date.now();
  await mapPool(picked, COVER_CONCURRENCY, async (r, idx) => {
    const finalTitle = duoTitle.get(r.olid) || r.title;
    const slug = slugify(finalTitle + '-' + (r.authors[0] || '').split(' ').slice(-1)[0]) + '-' + r.olid.slice(-4).toLowerCase();
    const hasCover = await downloadCover(r.coverId, slug);
    if (hasCover) coverOk++;
    coverDone++;
    if (coverDone % 200 === 0) console.log(`[covers] ${coverDone}/${picked.length} · con portada ${coverOk} · ${((Date.now() - coverStart) / 1000).toFixed(0)}s`);
    const cleanSyn = r.synopsis.replace(/^\s*(de|from)\s*\[?wikipedia\]?\s*:?\s*/i, '').trim();
    // Si la sinopsis no está en español (p. ej. quedó en otro idioma o en pinyin), usamos el texto de respaldo.
    const finalSyn = cleanSyn === FALLBACK_SYNOPSIS || looksSpanish(cleanSyn) ? cleanSyn : FALLBACK_SYNOPSIS;
    // "No ficción" genérico suele ser en realidad una novela sin materias de ficción en Open Library.
    let finalGenre = r.genre;
    let finalFamily = r.family;
    if (finalGenre === 'No ficción' && !/^(todo lo que se sobre el amor|con luz propia|hagakure|subliminar|el diario de ana frank)/.test(normalize(finalTitle))) {
      finalGenre = 'Narrativa contemporánea';
      finalFamily = 'ficcion';
    }
    catalog[idx] = {
      id: slug,
      title: finalTitle,
      originalTitle: r.originalTitle,
      authors: r.authors,
      synopsis: finalSyn,
      genre: finalGenre,
      family: finalFamily,
      score: r.score,
      ratingsCount: r.ratingsCount,
      ratingsAverage: Math.round(r.ratingsAverage * 100) / 100,
      year: r.year,
      pages: r.pages,
      cover: hasCover ? `covers/${slug}.jpg` : null,
      publisher: r.publisher,
      isbn: r.isbn,
      sourceUrl: r.sourceUrl,
      olid: r.olid,
      blocked: r.blocked || null,
      series: duoInfo.get(r.olid) || null,
    };
  }, 'covers');
  // Ordenar por popularidad para que el catálogo sea estable y legible (y luego por nota)
  catalog.sort((a, b) => b.ratingsCount - a.ratingsCount || b.score - a.score);
  await writeJSON(OUT_DATA, catalog);
  console.log(`Catálogo final: ${catalog.length} libros, con portada: ${coverOk}, sin portada: ${catalog.length - coverOk}. Bloqueados rescatables incluidos: ${catalog.filter((c) => c.blocked).length}`);
}

async function main() {
  await fs.mkdir(CACHE, { recursive: true });
  if (STAGE === 'all' || STAGE === 'filter') await stageFilter();
  if (STAGE === 'all' || STAGE === 'enrich') await stageEnrich();
  if (STAGE === 'all' || STAGE === 'report') await stageReport();
  if (STAGE === 'all' || STAGE === 'finalize') await stageFinalize();
}
main().catch((e) => { console.error(e); process.exit(1); });
