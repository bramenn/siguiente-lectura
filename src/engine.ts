import type { AppState, Book, Mode } from './types';

// ---------------------------------------------------------------------------
// Elegibilidad
// ---------------------------------------------------------------------------

/** Un libro está vetado si es de autoayuda/negocios y el usuario no lo rescató. */
export function isBlocked(book: Book, state: Pick<AppState, 'rescuedIds'>): boolean {
  return !!book.blocked && !state.rescuedIds.includes(book.id);
}

/** IDs que ya no pueden volver a recomendarse (leídos, abandonados, actual o siguiente). */
export function usedIds(state: Pick<AppState, 'history' | 'current' | 'next'>): Set<string> {
  const ids = new Set<string>(state.history.map((h) => h.bookId));
  if (state.current) ids.add(state.current.bookId);
  if (state.next) ids.add(state.next.bookId);
  return ids;
}

/** Libros que pueden iniciar una recomendación (nunca la 2.ª parte de una bilogía). */
export function eligibleStarters(catalog: Book[], state: AppState): Book[] {
  const used = usedIds(state);
  return catalog.filter((b) => {
    if (isBlocked(b, state)) return false;
    if (b.score < 6) return false;
    if (used.has(b.id)) return false;
    if (b.series && b.series.position > 1) return false;
    return true;
  });
}

/** Segunda parte de una bilogía si el libro actual es su primera parte. */
export function findSequel(catalog: Book[], book: Book | null | undefined, state: AppState): Book | null {
  if (!book || !book.series || book.series.position !== 1 || book.series.total !== 2) return null;
  const used = usedIds(state);
  return (
    catalog.find(
      (b) =>
        b.series &&
        b.series.name === book.series!.name &&
        b.series.position === 2 &&
        !used.has(b.id) &&
        !isBlocked(b, state) &&
        !state.history.some((h) => h.bookId === b.id && h.outcome === 'abandoned'),
    ) || null
  );
}

// ---------------------------------------------------------------------------
// Pesos y selección aleatoria ponderada
// ---------------------------------------------------------------------------

/** Peso por calidad: favorece notas altas y con suficientes votos, sin eliminar las de 6. */
export function qualityWeight(book: Book): number {
  const q = Math.max(0.5, book.score - 5.5);
  const confidence = Math.min(1, Math.log10(1 + Math.max(0, book.ratingsCount)) / 2.3);
  return q * q * (0.65 + 0.35 * confidence);
}

export interface PickContext {
  authors?: string[];
  genre?: string;
  family?: string;
  pages?: number | null;
}

const lengthBucket = (pages: number | null | undefined): 'corto' | 'medio' | 'largo' | null => {
  if (!pages) return null;
  if (pages < 300) return 'corto';
  if (pages <= 520) return 'medio';
  return 'largo';
};

/** Multiplicador de diversidad: evita repetir autor, género, familia y extensión. */
export function diversityMultiplier(book: Book, ctx: PickContext, mode: Mode): number {
  const strict = mode === 'patron';
  let m = 1;
  const sameAuthor = !!ctx.authors?.some((a) => book.authors.some((x) => x.toLowerCase() === a.toLowerCase()));
  if (sameAuthor) m *= 0.1;
  if (ctx.genre && book.genre === ctx.genre) m *= strict ? 0.22 : 0.55;
  if (ctx.family && book.family === ctx.family) m *= strict ? 0.45 : 0.82;
  if (strict) {
    const a = lengthBucket(ctx.pages);
    const b = lengthBucket(book.pages);
    if (a && b && a === b) m *= 0.72;
  }
  return m;
}

/** Muestreo aleatorio ponderado usando un RNG inyectable (para pruebas). */
export function weightedPick<T>(items: T[], weightOf: (item: T) => number, rng: () => number = Math.random): T | null {
  if (!items.length) return null;
  const weights = items.map((it) => Math.max(0, weightOf(it)));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return items[Math.floor(rng() * items.length) % items.length];
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    const w = weights[i];
    if (w <= 0) continue;
    if (r < w) return items[i];
    r -= w;
  }
  for (let i = items.length - 1; i >= 0; i--) {
    if (weights[i] > 0) return items[i];
  }
  return items[items.length - 1];
}

/** Elige un libro nuevo del catálogo evitando el contexto (autor/género/familia). */
export function pickCandidate(
  catalog: Book[],
  state: AppState,
  ctx: PickContext = {},
  mode: Mode = state.mode,
  rng: () => number = Math.random,
): Book | null {
  const starters = eligibleStarters(catalog, state);
  if (!starters.length) return null;
  const firstTry = weightedPick(
    starters,
    (b) => qualityWeight(b) * diversityMultiplier(b, ctx, mode),
    rng,
  );
  return firstTry;
}

/**
 * Dado un libro "actual", decide cuál será el siguiente:
 * - Si el actual es la 1.ª parte de una bilogía y existe la 2.ª (y no se abandonó), la 2.ª es la siguiente.
 * - Si no, se elige un libro nuevo con diversidad respecto al actual.
 */
export function pickNextFor(
  catalog: Book[],
  state: AppState,
  currentBook: Book | null | undefined,
  mode: Mode = state.mode,
  rng: () => number = Math.random,
  opts: { allowSequel?: boolean; avoid?: Book | null } = {},
): Book | null {
  if (opts.allowSequel !== false && currentBook) {
    const sequel = findSequel(catalog, currentBook, state);
    if (sequel) return sequel;
  }
  const baseCtx: PickContext = currentBook
    ? { authors: currentBook.authors, genre: currentBook.genre, family: currentBook.family, pages: currentBook.pages }
    : {};
  // En modo patrón, si el actual es ficción intentamos que el siguiente sea no ficción (y viceversa).
  const candidates = eligibleStarters(catalog, state).filter((b) => !opts.avoid || b.id !== opts.avoid.id);
  if (!candidates.length) return null;

  if (mode === 'patron' && baseCtx.family) {
    const opposite = candidates.filter((b) => b.family !== baseCtx.family);
    if (opposite.length) {
      return weightedPick(
        opposite,
        (b) => qualityWeight(b) * diversityMultiplier(b, baseCtx, mode),
        rng,
      );
    }
  }
  return weightedPick(
    candidates,
    (b) => qualityWeight(b) * diversityMultiplier(b, baseCtx, mode),
    rng,
  );
}

export interface DrawResult {
  current: Book;
  next: Book;
}

/**
 * Empareja la primera recomendación: un libro para leer y otro para buscar.
 * Si el primero es la 1.ª parte de una bilogía, el segundo será su 2.ª parte.
 */
export function drawInitialPair(catalog: Book[], state: AppState, mode: Mode = state.mode, rng: () => number = Math.random): DrawResult | null {
  const emptyState: AppState = { ...state, current: null, next: null };
  const lastFinished = [...state.history].reverse().find((h) => h.outcome === 'finished');
  const lastBook = lastFinished ? catalog.find((b) => b.id === lastFinished.bookId) : null;
  const ctx: PickContext = lastBook
    ? { authors: lastBook.authors, genre: lastBook.genre, family: lastBook.family, pages: lastBook.pages }
    : {};
  const first = pickCandidate(catalog, emptyState, ctx, mode, rng);
  if (!first) return null;
  const stateWithCurrent: AppState = {
    ...emptyState,
    current: { bookId: first.id, page: 0, startedAt: new Date().toISOString() },
  };
  const second = pickNextFor(catalog, stateWithCurrent, first, mode, rng, { allowSequel: true });
  if (!second) return null;
  return { current: first, next: second };
}

function findBook(catalog: Book[], state: Pick<AppState, 'customBooks'>, id: string): Book | null {
  return catalog.find((b) => b.id === id) ?? state.customBooks?.find((b) => b.id === id) ?? null;
}

/**
 * Tras terminar o abandonar el libro actual:
 * el "siguiente" pasa a ser el actual (página 0) y se busca un nuevo siguiente.
 */
export function promoteAndDraw(
  catalog: Book[],
  state: AppState,
  opts: { outcome: 'finished' | 'abandoned'; rating: number | null },
): { state: AppState; newNext: Book | null; promoted: Book } | null {
  if (!state.current || !state.next) return null;
  const currentBook = findBook(catalog, state, state.current.bookId);
  const promoted = findBook(catalog, state, state.next.bookId);
  if (!currentBook || !promoted) return null;
  const now = new Date().toISOString();
  const historyItem = {
    bookId: currentBook.id,
    title: currentBook.title,
    authors: currentBook.authors,
    cover: currentBook.cover,
    genre: currentBook.genre,
    score: currentBook.score,
    pages: currentBook.pages,
    outcome: opts.outcome,
    finishedAt: now,
    rating: opts.outcome === 'finished' ? opts.rating : null,
    startedAt: state.current.startedAt,
  };
  const nextState: AppState = {
    ...state,
    current: { bookId: promoted.id, page: 0, startedAt: now },
    next: null,
    history: [...state.history, historyItem],
    updatedAt: now,
  };
  const newNext = pickNextFor(catalog, nextState, promoted, state.mode, Math.random, {
    allowSequel: opts.outcome === 'finished',
  });
  if (!newNext) return { state: nextState, newNext: null, promoted };
  nextState.next = { bookId: newNext.id, status: 'buscando', addedAt: now };
  return { state: nextState, newNext, promoted };
}

/**
 * Cambia el libro "siguiente" por otro distinto (sin tocar el actual).
 * Devuelve el nuevo estado o null si no hay más candidatos.
 */
export function replaceNext(catalog: Book[], state: AppState): { state: AppState; next: Book } | null {
  if (!state.current || !state.next) return null;
  const currentBook = findBook(catalog, state, state.current.bookId);
  const oldNext = findBook(catalog, state, state.next.bookId);
  const tempState: AppState = { ...state, next: null };
  const candidate = pickNextFor(catalog, tempState, currentBook, state.mode, Math.random, {
    allowSequel: false,
    avoid: oldNext,
  });
  if (!candidate) return null;
  const now = new Date().toISOString();
  return {
    state: { ...state, next: { bookId: candidate.id, status: 'buscando', addedAt: now }, updatedAt: now },
    next: candidate,
  };
}

/**
 * Establece un libro elegido manualmente como lectura actual (libro 1),
 * ya sea al empezar desde cero o sustituyendo el libro 1 actual sin registrarlo como abandonado.
 * Mantiene el libro 2 existente si sigue siendo válido y distinto (salvo que el nuevo libro 1
 * sea la 1.ª parte de una bilogía con 2.ª parte disponible); si no, elige uno nuevo.
 */
export function setCurrentBook(
  catalog: Book[],
  state: AppState,
  book: Book,
  opts: { initialPage?: number; rng?: () => number } = {},
): { state: AppState; current: Book; next: Book; nextChanged: boolean } | null {
  const rng = opts.rng ?? Math.random;
  const now = new Date().toISOString();
  const inCatalog = catalog.some((b) => b.id === book.id);
  const existingCustom = state.customBooks ?? [];
  const customBooks = inCatalog
    ? existingCustom
    : [...existingCustom.filter((b) => b.id !== book.id), book];

  const baseNext: AppState = {
    ...state,
    started: true,
    customBooks,
    current: {
      bookId: book.id,
      page: clampPage(opts.initialPage ?? 0, book.pages),
      startedAt: now,
    },
    updatedAt: now,
  };

  // Si el libro elegido es la 1.ª parte de una bilogía con su 2.ª parte disponible, esa pasa a ser el libro 2.
  const sequel = findSequel(catalog, book, { ...baseNext, next: null });
  if (sequel) {
    const keepSame = state.next?.bookId === sequel.id;
    return {
      state: {
        ...baseNext,
        next: keepSame && state.next ? state.next : { bookId: sequel.id, status: 'buscando', addedAt: now },
      },
      current: book,
      next: sequel,
      nextChanged: !keepSame,
    };
  }

  // Conserva el libro 2 actual si ya existe en el catálogo y no coincide con el nuevo libro 1.
  const existingNext = state.next && state.next.bookId !== book.id
    ? catalog.find((b) => b.id === state.next!.bookId) ?? null
    : null;
  if (existingNext && state.next) {
    return {
      state: { ...baseNext, next: state.next },
      current: book,
      next: existingNext,
      nextChanged: false,
    };
  }

  const pickedNext = pickNextFor(catalog, { ...baseNext, next: null }, book, state.mode, rng, {
    allowSequel: true,
  });
  if (!pickedNext) return null;

  return {
    state: {
      ...baseNext,
      next: { bookId: pickedNext.id, status: 'buscando', addedAt: now },
    },
    current: book,
    next: pickedNext,
    nextChanged: true,
  };
}

// ---------------------------------------------------------------------------
// Tiempo de lectura y formato
// ---------------------------------------------------------------------------

export function minutesForPages(pages: number, minutesPerPage: number): number {
  return Math.max(1, Math.round(pages * minutesPerPage));
}

export function formatDuration(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h >= 24) {
    const d = Math.floor(h / 24);
    return `${d} d ${h % 24} h`;
  }
  return rem >= 5 ? `${h} h ${rem} min` : `${h} h`;
}

export function estimateTotal(book: Pick<Book, 'pages'>, minutesPerPage: number): number | null {
  if (!book.pages) return null;
  return minutesForPages(book.pages, minutesPerPage);
}

export function estimateRemaining(book: Pick<Book, 'pages'>, currentPage: number, minutesPerPage: number): number | null {
  if (!book.pages) return null;
  return minutesForPages(Math.max(0, book.pages - currentPage), minutesPerPage);
}

export function clampPage(page: number, total: number | null | undefined): number {
  const t = total && total > 0 ? total : Number.MAX_SAFE_INTEGER;
  if (!Number.isFinite(page)) return 0;
  return Math.min(t, Math.max(0, Math.round(page)));
}

export function formatScore(score: number): string {
  return score.toFixed(1).replace('.', ',');
}

export function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
}

export function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}

/** Convierte un ISO timestamp a formato local YYYY-MM-DD para <input type="date">. */
export function toLocalDateInput(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const y = safe.getFullYear();
  const m = String(safe.getMonth() + 1).padStart(2, '0');
  const day = String(safe.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Convierte un YYYY-MM-DD local en ISO al mediodía local (evita desfases de zona horaria). */
export function fromLocalDateInput(ymd: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return null;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

/** Días de calendario transcurridos entre inicio y fin (0 = mismo día). */
export function readingDays(startedAt: string | null | undefined, finishedAt: string | null | undefined): number | null {
  if (!startedAt || !finishedAt) return null;
  const s = new Date(startedAt);
  const f = new Date(finishedAt);
  if (Number.isNaN(s.getTime()) || Number.isNaN(f.getTime())) return null;
  const sDay = new Date(s.getFullYear(), s.getMonth(), s.getDate()).getTime();
  const fDay = new Date(f.getFullYear(), f.getMonth(), f.getDate()).getTime();
  return Math.max(0, Math.round((fDay - sDay) / 86400000));
}

export function formatDurationDays(days: number | null): string | null {
  if (days === null) return null;
  if (days === 0) return 'en el día';
  if (days === 1) return '1 día';
  return `${days} días`;
}

/** Cuenta cuántos libros TERMINADOS se leyeron esta semana (lun–dom), este mes y este año. */
export function countFinishedInPeriods(
  history: Pick<AppState, 'history'>['history'],
  now: Date = new Date(),
): { week: number; month: number; year: number } {
  const year = now.getFullYear();
  const month = now.getMonth();
  const mondayOffset = (now.getDay() + 6) % 7; // lunes = 0 ... domingo = 6
  const weekStart = new Date(year, month, now.getDate() - mondayOffset, 0, 0, 0, 0);
  const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7, 0, 0, 0, 0);

  let weekCount = 0;
  let monthCount = 0;
  let yearCount = 0;

  for (const item of history) {
    if (item.outcome !== 'finished') continue;
    const d = new Date(item.finishedAt);
    if (Number.isNaN(d.getTime())) continue;
    if (d >= weekStart && d < weekEnd) weekCount++;
    if (d.getFullYear() === year && d.getMonth() === month) monthCount++;
    if (d.getFullYear() === year) yearCount++;
  }

  return { week: weekCount, month: monthCount, year: yearCount };
}

export function progressRatio(book: Pick<Book, 'pages'>, page: number): number {
  if (!book.pages || book.pages <= 0) return 0;
  return Math.min(1, Math.max(0, page / book.pages));
}
