import { describe, expect, it } from 'vitest';
import catalogData from './data/catalog.json';
import type { AppState, Book } from './types';
import { drawInitialPair, eligibleStarters, findSequel } from './engine';
import { DEFAULT_STATE } from './storage';

const catalog = catalogData as unknown as Book[];
const active = catalog.filter((b) => !b.blocked);

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('catálogo real', () => {
  it('contiene suficientes libros activos para recomendar durante mucho tiempo', () => {
    expect(catalog.length).toBeGreaterThan(250);
    expect(active.length).toBeGreaterThan(200);
  });

  it('todos los libros activos cumplen las reglas fijas', () => {
    const ids = new Set<string>();
    for (const b of catalog) {
      expect(ids.has(b.id), `id duplicado ${b.id}`).toBe(false);
      ids.add(b.id);
      expect(b.title.length).toBeGreaterThan(1);
      expect(b.authors.length).toBeGreaterThan(0);
      expect(b.synopsis.length).toBeGreaterThan(60);
      expect(['ficcion', 'no_ficcion']).toContain(b.family);
      expect(b.genre.length).toBeGreaterThan(1);
      if (b.blocked) {
        expect(b.blocked).toBe('autoayuda/negocios');
        continue;
      }
      // Nota mínima 6/10
      expect(b.score, b.title).toBeGreaterThanOrEqual(6);
      // No sagas/trilogías: como mucho bilogía (2 partes)
      if (b.series) {
        expect(b.series.total).toBeLessThanOrEqual(2);
        expect([1, 2]).toContain(b.series.position);
      }
      // Nada de ediciones bilingües, resúmenes o guías
      expect(b.title, b.title).not.toMatch(/bilingual|bilingüe|to learn spanish|study guide|summary|estuche|trilogía/i);
      expect(b.pages === null || b.pages >= 50, `${b.title} páginas=${b.pages}`).toBe(true);
      // Tampoco poesía, historietas/cómics/manga ni libros técnicos o de texto
      expect(b.genre, b.title).not.toBe('Poesía');
      expect(b.genre, b.title).not.toBe('Cómic y novela gráfica');
      expect(b.genre, b.title).not.toBe('Tecnología');
      expect(b.genre, b.title).not.toBe('Medicina y salud');
      expect(b.title, b.title).not.toMatch(/^(watchmen|maus|persépolis|fun home|blankets|scott pilgrim|calvin y hobbes|super calvin|portadora de la piedra|la casa de muñecas|sobre patines|agallas|my hero academia|guardianes de la noche|uzumaki)\b/i);
      expect(b.title, b.title).not.toMatch(/lenguaje de programaci[oó]n|programming in c|the c programming language|fundamentos de programaci[oó]n|c[aá]lculo (diferencial|integral)|[aá]lgebra lineal|derecho (civil|penal|mercantil)|contabilidad (general|de costos)|anatom[ií]a humana/i);
    }
  });

  it('no queda poesía ni historietas en el catálogo activo', () => {
    const titles = active.map((b) => b.title.toLowerCase());
    expect(active.some((b) => b.genre === 'Poesía')).toBe(false);
    for (const forbidden of ['watchmen', 'maus', 'persépolis', 'calvin y hobbes', 'scott pilgrim', 'fun home', 'blankets', 'sobre patines', 'agallas', 'my hero academia', 'guardianes de la noche', 'la casa de muñecas', 'uzumaki']) {
      expect(titles.some((t) => t === forbidden || t.startsWith(forbidden)), `sigue apareciendo ${forbidden}`).toBe(false);
    }
    expect(titles.some((t) => t.includes('lenguaje de programación c') || t.includes('lenguaje de programacion c'))).toBe(false);
    expect(active.some((b) => b.genre === 'Tecnología' || b.genre === 'Medicina y salud')).toBe(false);
  });

  it('las bilogías están completas y ordenadas', () => {
    for (const part1 of active.filter((b) => b.series?.position === 1)) {
      const part2 = active.find((b) => b.series && b.series.name === part1.series!.name && b.series.position === 2);
      expect(part2, `falta la 2.ª parte de ${part1.series!.name}`).toBeTruthy();
      expect(part1.blocked).toBeNull();
      expect(part2!.blocked).toBeNull();
      // La 2.ª parte nunca puede ser un punto de partida
      expect(eligibleStarters(catalog, { ...DEFAULT_STATE, started: true }).map((b) => b.id)).not.toContain(part2!.id);
      // Si la 1.ª parte está en curso, la siguiente recomendación es la 2.ª parte
      const base: AppState = { ...DEFAULT_STATE, started: true, current: { bookId: part1.id, page: 10, startedAt: '' } };
      expect(findSequel(catalog, part1, base)?.id).toBe(part2!.id);
    }
  });

  it('siempre entrega dos libros válidos y distintos (300 sorteos en ambos modos)', () => {
    for (const mode of ['patron', 'sorpresa'] as const) {
      for (let seed = 1; seed <= 150; seed++) {
        const state: AppState = { ...DEFAULT_STATE, started: true, mode };
        const pair = drawInitialPair(catalog, state, mode, seeded(seed * (mode === 'patron' ? 7 : 13)));
        expect(pair, `sin pareja en modo ${mode} semilla ${seed}`).not.toBeNull();
        const { current, next } = pair!;
        expect(current.id).not.toBe(next.id);
        expect(current.blocked).toBeNull();
        expect(next.blocked).toBeNull();
        expect(current.score).toBeGreaterThanOrEqual(6);
        expect(next.score).toBeGreaterThanOrEqual(6);
        expect(current.series?.position ?? 1).toBe(1);
        if (current.series?.position === 1) {
          expect(next.series?.name).toBe(current.series.name);
          expect(next.series?.position).toBe(2);
        } else {
          expect(next.series?.position ?? 1).toBe(1);
        }
      }
    }
  });
});
