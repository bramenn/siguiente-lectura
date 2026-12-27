import { describe, expect, it } from 'vitest';
import type { AppState, Book } from './types';
import {
  clampPage, countFinishedInPeriods, drawInitialPair, eligibleStarters, estimateRemaining, estimateTotal, findSequel,
  formatDuration, formatDurationDays, formatScore, fromLocalDateInput, pickNextFor, promoteAndDraw, qualityWeight,
  readingDays, replaceNext, setCurrentBook, toLocalDateInput, weightedPick,
} from './engine';
import { DEFAULT_STATE } from './storage';

function book(id: string, over: Partial<Book> = {}): Book {
  return {
    id,
    title: `Libro ${id}`,
    originalTitle: null,
    authors: [`Autor ${id}`],
    synopsis: 'Sinopsis de prueba.',
    genre: 'Narrativa contemporánea',
    family: 'ficcion',
    score: 8,
    ratingsCount: 100,
    ratingsAverage: 4,
    year: 2000,
    pages: 300,
    cover: null,
    publisher: null,
    isbn: null,
    sourceUrl: null,
    olid: `OL${id}W`,
    blocked: null,
    series: null,
    ...over,
  };
}

const catalog: Book[] = [
  book('a', { authors: ['Autora A'], genre: 'Fantasía', score: 8.5, family: 'ficcion' }),
  book('b', { authors: ['Autor B'], genre: 'Historia', family: 'no_ficcion', score: 8.2, pages: 420 }),
  book('c', { authors: ['Autor C'], genre: 'Ciencia ficción', score: 7.8, pages: 280 }),
  book('d', { authors: ['Autor D'], genre: 'Filosofía', family: 'no_ficcion', score: 7.5, pages: 190 }),
  book('e', { authors: ['Autor E'], genre: 'Terror', score: 7.1, pages: 560 }),
  book('f', { authors: ['Autor F'], genre: 'Romance', score: 8.0, pages: 320 }),
  book('g', { authors: ['Autor G'], genre: 'Divulgación científica', family: 'no_ficcion', score: 8.8, pages: 480, ratingsCount: 500 }),
  book('h', { authors: ['Autor H'], genre: 'Clásico', score: 6.4, pages: 250 }),
  book('i', { authors: ['Autor I'], genre: 'Aventura', score: 9.0, pages: 300 }),
  book('d1', {
    authors: ['Autora Bilogía'], genre: 'Fantasía', score: 8.6, pages: 380,
    series: { name: 'Bilogía X', position: 1, total: 2 },
  }),
  book('d2', {
    authors: ['Autora Bilogía'], genre: 'Fantasía', score: 8.4, pages: 410,
    series: { name: 'Bilogía X', position: 2, total: 2 },
  }),
  book('z', { authors: ['Autor Z'], genre: 'Autoayuda', family: 'no_ficcion', score: 9.2, blocked: 'autoayuda/negocios' }),
  book('low', { authors: ['Autor Low'], genre: 'Poesía', score: 5.9 }),
];

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function baseState(over: Partial<AppState> = {}): AppState {
  return { ...DEFAULT_STATE, started: true, ...over };
}

describe('elegibilidad', () => {
  it('excluye vetados, bilogías empezadas por la 2.ª parte, notas < 6 y libros ya usados', () => {
    const state = baseState({
      current: { bookId: 'a', page: 10, startedAt: '2026-01-01T00:00:00.000Z' },
      next: { bookId: 'b', status: 'buscando', addedAt: '2026-01-01T00:00:00.000Z' },
      history: [{
        bookId: 'c', title: 'Libro c', authors: ['Autor C'], cover: null, genre: 'Ciencia ficción',
        score: 7.8, pages: 280, outcome: 'finished', finishedAt: '2025-12-01T00:00:00.000Z',
        rating: 9, startedAt: null,
      }],
    });
    const ids = eligibleStarters(catalog, state).map((b) => b.id);
    expect(ids).not.toContain('a');
    expect(ids).not.toContain('b');
    expect(ids).not.toContain('c');
    expect(ids).not.toContain('d2');
    expect(ids).not.toContain('z');
    expect(ids).not.toContain('low');
    expect(ids).toContain('d1');
    expect(ids).toContain('d');
    expect(ids).toContain('g');
  });

  it('permite rescatar un libro vetado', () => {
    const state = baseState({ rescuedIds: ['z'] });
    const ids = eligibleStarters(catalog, state).map((b) => b.id);
    expect(ids).toContain('z');
  });
});

describe('pesos', () => {
  it('premia mejor nota y más valoraciones', () => {
    expect(qualityWeight(book('x', { score: 9 }))).toBeGreaterThan(qualityWeight(book('x', { score: 7 })));
    expect(qualityWeight(book('x', { score: 8, ratingsCount: 500 }))).toBeGreaterThan(qualityWeight(book('x', { score: 8, ratingsCount: 25 })));
  });

  it('weightedPick usa el generador y respeta pesos cero', () => {
    expect(weightedPick([{ id: 'a', w: 0 }, { id: 'b', w: 5 }], (x) => x.w, () => 0)?.id).toBe('b');
    expect(weightedPick([], () => 1)).toBeNull();
  });
});

describe('siempre dos libros', () => {
  it('el par inicial tiene dos libros distintos y cumple las reglas (100 sorteos)', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const rng = seeded(seed);
      const pair = drawInitialPair(catalog, baseState(), 'patron', rng);
      expect(pair).not.toBeNull();
      const { current, next } = pair!;
      expect(current.id).not.toBe(next.id);
      expect(current.blocked).toBeNull();
      expect(next.blocked).toBeNull();
      expect(current.score).toBeGreaterThanOrEqual(6);
      expect(next.score).toBeGreaterThanOrEqual(6);
      expect(current.series?.position ?? 1).toBe(1);
      expect(next.series?.position ?? 1).toBe(1);
    }
  });

  it('si el primer libro es la 1.ª parte de una bilogía, el siguiente es su 2.ª parte', () => {
    const state = baseState({ next: null });
    const current = catalog.find((b) => b.id === 'd1')!;
    const next = pickNextFor(catalog, { ...state, current: { bookId: 'd1', page: 0, startedAt: '' } }, current, 'sorpresa', seeded(3));
    expect(next?.id).toBe('d2');
    expect(findSequel(catalog, current, state)?.id).toBe('d2');
  });

  it('al abandonar: el nº 2 pasa a actual (página 0), se registra y se elige otro siguiente', () => {
    const state = baseState({
      current: { bookId: 'a', page: 120, startedAt: '2026-01-01T00:00:00.000Z' },
      next: { bookId: 'd1', status: 'conseguido', addedAt: '2026-01-01T00:00:00.000Z' },
    });
    const res = promoteAndDraw(catalog, state, { outcome: 'abandoned', rating: null })!;
    expect(res).not.toBeNull();
    expect(res.promoted.id).toBe('d1');
    expect(res.state.current).toMatchObject({ bookId: 'd1', page: 0 });
    expect(res.state.history).toHaveLength(1);
    expect(res.state.history[0]).toMatchObject({ bookId: 'a', outcome: 'abandoned', rating: null });
    expect(res.newNext).not.toBeNull();
    expect(res.newNext!.id).not.toBe('a');
    expect(res.newNext!.id).not.toBe('d1');
    expect(res.state.next?.status).toBe('buscando');
    // El siguiente nunca es la 2.ª parte de una bilogía ajena.
    expect(res.newNext!.series?.position ?? 1).toBe(1);
  });

  it('al terminar: guarda la nota y pasa el siguiente a actual', () => {
    const state = baseState({
      current: { bookId: 'd1', page: 380, startedAt: '2026-01-01T00:00:00.000Z' },
      next: { bookId: 'd2', status: 'buscando', addedAt: '2026-01-01T00:00:00.000Z' },
    });
    const res = promoteAndDraw(catalog, state, { outcome: 'finished', rating: 9 })!;
    expect(res.promoted.id).toBe('d2');
    expect(res.state.history[0]).toMatchObject({ bookId: 'd1', outcome: 'finished', rating: 9 });
    expect(res.state.current?.bookId).toBe('d2');
    expect(res.newNext).not.toBeNull();
    expect(res.state.next?.bookId).toBe(res.newNext!.id);
    expect(res.newNext!.id).not.toBe('d1');
    expect(res.newNext!.id).not.toBe('d2');
    expect(res.newNext!.series?.position ?? 1).toBe(1);
  });

  it('si se abandona la 1.ª parte de una bilogía, no se elige su 2.ª parte como siguiente', () => {
    const state = baseState({
      current: { bookId: 'a', page: 0, startedAt: '' },
      next: { bookId: 'd1', status: 'buscando', addedAt: '' },
      history: [],
    });
    // Forzamos que la bilogía esté disponible: d2 no debe salir como siguiente de d1 si d1 acaba de abandonarse.
    const res = promoteAndDraw(catalog, state, { outcome: 'abandoned', rating: null })!;
    expect(res.newNext!.id).not.toBe('d2');
  });

  it('cambiar el siguiente mantiene el actual y no repite el descartado', () => {
    const state = baseState({
      current: { bookId: 'a', page: 42, startedAt: '' },
      next: { bookId: 'b', status: 'buscando', addedAt: '' },
    });
    const res = replaceNext(catalog, state)!;
    expect(res).not.toBeNull();
    expect(res.state.current).toEqual(state.current);
    expect(res.next.id).not.toBe('a');
    expect(res.next.id).not.toBe('b');
    expect(res.state.next?.bookId).toBe(res.next.id);
  });

  it('modo patrón alterna ficción y no ficción cuando hay disponibles', () => {
    const state = baseState({
      current: { bookId: 'a', page: 0, startedAt: '' },
      next: { bookId: 'b', status: 'buscando', addedAt: '' },
      history: [],
    });
    const current = catalog.find((b) => b.id === 'a')!;
    for (let seed = 1; seed <= 30; seed++) {
      const next = pickNextFor(catalog, state, current, 'patron', seeded(seed), { allowSequel: false });
      expect(next).not.toBeNull();
      expect(next!.family).toBe('no_ficcion');
    }
  });
});

describe('elegir libro actual manualmente (libro 1)', () => {
  it('permite empezar desde cero con un libro concreto del catálogo y elige el libro 2', () => {
    const chosen = catalog.find((b) => b.id === 'c')!;
    const res = setCurrentBook(catalog, { ...DEFAULT_STATE, started: false }, chosen, { rng: seeded(5) })!;
    expect(res).not.toBeNull();
    expect(res.state.started).toBe(true);
    expect(res.state.current?.bookId).toBe('c');
    expect(res.state.current?.page).toBe(0);
    expect(res.next.id).not.toBe('c');
    expect(res.state.next?.bookId).toBe(res.next.id);
    expect(res.nextChanged).toBe(true);
    expect(res.state.history).toHaveLength(0);
  });

  it('cambia el libro 1 sin registrar el anterior como abandonado y mantiene el libro 2 si es distinto', () => {
    const state = baseState({
      current: { bookId: 'a', page: 45, startedAt: '2026-01-01T00:00:00.000Z' },
      next: { bookId: 'b', status: 'conseguido', addedAt: '2026-01-01T00:00:00.000Z' },
    });
    const chosen = catalog.find((b) => b.id === 'c')!;
    const res = setCurrentBook(catalog, state, chosen, { initialPage: 30, rng: seeded(2) })!;
    expect(res.state.current).toMatchObject({ bookId: 'c', page: 30 });
    expect(res.state.next).toEqual(state.next);
    expect(res.nextChanged).toBe(false);
    expect(res.state.history).toHaveLength(0);
  });

  it('si se elige como libro 1 el mismo que estaba en libro 2, sortea un nuevo libro 2 distinto', () => {
    const state = baseState({
      current: { bookId: 'a', page: 10, startedAt: '' },
      next: { bookId: 'b', status: 'buscando', addedAt: '' },
    });
    const chosen = catalog.find((b) => b.id === 'b')!;
    const res = setCurrentBook(catalog, state, chosen, { rng: seeded(7) })!;
    expect(res.state.current?.bookId).toBe('b');
    expect(res.next.id).not.toBe('b');
    expect(res.state.next?.bookId).toBe(res.next.id);
    expect(res.nextChanged).toBe(true);
  });

  it('si se elige la 1.ª parte de una bilogía como libro 1, asigna la 2.ª parte como libro 2', () => {
    const state = baseState({
      current: { bookId: 'a', page: 0, startedAt: '' },
      next: { bookId: 'b', status: 'buscando', addedAt: '' },
    });
    const d1 = catalog.find((b) => b.id === 'd1')!;
    const res = setCurrentBook(catalog, state, d1, { rng: seeded(1) })!;
    expect(res.state.current?.bookId).toBe('d1');
    expect(res.next.id).toBe('d2');
    expect(res.nextChanged).toBe(true);
  });

  it('soporta añadir un libro manual fuera del catálogo y terminarlo después normalmente', () => {
    const custom = book('custom-estudio', { title: 'Mi libro manual', authors: ['Autora M'], pages: 210 });
    const setRes = setCurrentBook(catalog, { ...DEFAULT_STATE, started: false }, custom, { initialPage: 50, rng: seeded(9) })!;
    expect(setRes.state.current).toMatchObject({ bookId: 'custom-estudio', page: 50 });
    expect(setRes.state.customBooks).toHaveLength(1);
    expect(setRes.state.next?.bookId).toBe(setRes.next.id);

    const finRes = promoteAndDraw(catalog, setRes.state, { outcome: 'finished', rating: 8 })!;
    expect(finRes).not.toBeNull();
    expect(finRes.state.history[0]).toMatchObject({ bookId: 'custom-estudio', title: 'Mi libro manual', outcome: 'finished', rating: 8 });
    expect(finRes.state.current?.bookId).toBe(setRes.next.id);
    expect(finRes.newNext).not.toBeNull();
  });
});

describe('tiempo y formato', () => {
  it('estima duración total y restante', () => {
    expect(estimateTotal({ pages: 300 }, 1.5)).toBe(450);
    expect(estimateRemaining({ pages: 300 }, 100, 1.5)).toBe(300);
    expect(estimateTotal({ pages: null }, 1.5)).toBeNull();
  });

  it('formatea duraciones', () => {
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(60)).toBe('1 h');
    expect(formatDuration(95)).toBe('1 h 35 min');
    expect(formatDuration(60 * 26 + 30)).toBe('1 d 2 h');
  });

  it('limita la página al rango válido', () => {
    expect(clampPage(500, 300)).toBe(300);
    expect(clampPage(-5, 300)).toBe(0);
    expect(clampPage(NaN, 300)).toBe(0);
    expect(clampPage(120, null)).toBe(120);
  });

  it('formatea notas con coma decimal', () => {
    expect(formatScore(8.5)).toBe('8,5');
    expect(formatScore(9)).toBe('9,0');
  });

  it('cuenta libros terminados en esta semana, este mes y este año (excluye abandonados)', () => {
    // Domingo 27 de diciembre de 2026 (lunes de esa semana = 21 dic 2026)
    const now = new Date(2026, 11, 27, 15, 0, 0);
    const mk = (outcome: 'finished' | 'abandoned', y: number, m: number, d: number) => ({
      bookId: `${y}-${m}-${d}-${outcome}`,
      title: 'T',
      authors: ['A'],
      cover: null,
      genre: 'G',
      score: 8,
      pages: 200,
      outcome,
      finishedAt: new Date(y, m - 1, d, 12, 0, 0).toISOString(),
      rating: 8,
      startedAt: null,
    });
    const history = [
      mk('finished', 2026, 12, 27), // hoy (semana, mes, año)
      mk('finished', 2026, 12, 21), // lunes de esta semana (semana, mes, año)
      mk('abandoned', 2026, 12, 24), // abandonado esta semana (no cuenta)
      mk('finished', 2026, 12, 20), // domingo pasado (mes, año)
      mk('finished', 2026, 12, 3),  // principios de mes (mes, año)
      mk('finished', 2026, 5, 10),  // otro mes de este año (año)
      mk('finished', 2025, 12, 30), // año pasado (no cuenta)
    ];
    expect(countFinishedInPeriods(history, now)).toEqual({ week: 2, month: 4, year: 5 });
  });

  it('calcula días entre inicio y fin y convierte fechas locales YYYY-MM-DD', () => {
    const start = new Date(2026, 11, 20, 22, 0, 0).toISOString();
    const same = new Date(2026, 11, 20, 23, 30, 0).toISOString();
    const end = new Date(2026, 11, 27, 9, 0, 0).toISOString();
    expect(readingDays(start, same)).toBe(0);
    expect(readingDays(start, end)).toBe(7);
    expect(formatDurationDays(0)).toBe('en el día');
    expect(formatDurationDays(1)).toBe('1 día');
    expect(formatDurationDays(7)).toBe('7 días');
    const iso = fromLocalDateInput('2026-12-24');
    expect(iso).not.toBeNull();
    expect(toLocalDateInput(iso)).toBe('2026-12-24');
  });
});
