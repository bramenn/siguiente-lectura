import { useMemo, useState, type FormEvent } from 'react';
import type { Book, Family } from '../types';
import { formatScore } from '../engine';
import { BookCover } from './BookCover';
import { IconBook, IconCheck, IconSearch, IconStar } from './Icons';

interface Props {
  catalog: Book[];
  currentBookId: string | null;
  historyIds: Set<string>;
  started: boolean;
  onPick: (book: Book) => void;
}

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export function BookPicker({ catalog, currentBookId, historyIds, started, onPick }: Props) {
  const [query, setQuery] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [pages, setPages] = useState('');
  const [family, setFamily] = useState<Family>('ficcion');

  const indexed = useMemo(
    () =>
      catalog.map((book) => ({
        book,
        titleNorm: normalize(book.title),
        origNorm: book.originalTitle ? normalize(book.originalTitle) : '',
        authorsNorm: normalize(book.authors.join(' ')),
        fullNorm: normalize(`${book.title} ${book.originalTitle ?? ''} ${book.authors.join(' ')} ${book.genre}`),
      })),
    [catalog],
  );

  const results = useMemo(() => {
    const q = normalize(query);
    if (!q) {
      return [...catalog]
        .filter((b) => !b.blocked && b.id !== currentBookId)
        .sort((a, b) => b.ratingsCount - a.ratingsCount)
        .slice(0, 12);
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    const scored: { book: Book; rank: number }[] = [];

    for (const item of indexed) {
      if (!tokens.every((t) => item.fullNorm.includes(t))) continue;
      let rank = 10;
      if (item.titleNorm === q) rank = 100;
      else if (item.titleNorm.startsWith(q)) rank = 80;
      else if (item.titleNorm.includes(q)) rank = 60;
      else if (item.origNorm && item.origNorm.includes(q)) rank = 45;
      else if (item.authorsNorm.includes(q)) rank = 35;
      scored.push({ book: item.book, rank });
    }

    scored.sort((a, b) => b.rank - a.rank || b.book.ratingsCount - a.book.ratingsCount);
    return scored.slice(0, 30).map((s) => s.book);
  }, [catalog, currentBookId, indexed, query]);

  const openManual = () => {
    if (!title && query.trim()) setTitle(query.trim());
    setManualOpen(true);
  };

  const submitManual = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const cleanAuthor = author.trim() || 'Autor por definir';
    const parsedPages = Number(pages);
    const validPages = Number.isFinite(parsedPages) && parsedPages > 0 ? Math.round(parsedPages) : null;
    const slug = normalize(cleanTitle).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'libro';

    const customBook: Book = {
      id: `custom-${slug}-${Date.now().toString(36)}`,
      title: cleanTitle,
      originalTitle: null,
      authors: [cleanAuthor],
      synopsis: 'Libro añadido manualmente por ti como lectura actual. Cuando lo termines o abandones, la app continuará automáticamente con el libro siguiente del catálogo.',
      genre: family === 'ficcion' ? 'Lectura personal' : 'No ficción personal',
      family,
      score: 8,
      ratingsCount: 0,
      ratingsAverage: 0,
      year: null,
      pages: validPages,
      cover: null,
      publisher: null,
      isbn: null,
      sourceUrl: null,
      olid: '',
      blocked: null,
      series: null,
    };

    onPick(customBook);
  };

  return (
    <div className="picker">
      <p className="picker__lead">
        {started
          ? 'Elige el libro que estás leyendo ahora para ponerlo como libro 1. El anterior no se marcará como abandonado.'
          : 'Busca el libro que ya estás leyendo para empezar desde ahí; yo me encargo de elegir el libro 2 para después.'}
      </p>

      {!manualOpen ? (
        <>
          <div className="picker__search">
            <IconSearch size={17} className="picker__search-icon" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar título o autor (ej. Estudio en escarlata)…"
              aria-label="Buscar libro por título o autor"
              autoComplete="off"
              autoFocus
            />
            {query && (
              <button
                type="button"
                className="picker__clear"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
              >
                ×
              </button>
            )}
          </div>

          <div className="picker__subhead">
            <span>
              {query.trim()
                ? `${results.length}${results.length === 30 ? '+' : ''} ${results.length === 1 ? 'coincidencia' : 'coincidencias'} en el catálogo`
                : 'Populares en el catálogo'}
            </span>
            <button type="button" className="picker__manual-link" onClick={openManual}>
              ¿No aparece? Añadirlo manual
            </button>
          </div>

          {results.length === 0 ? (
            <div className="picker__empty">
              <p>No encontré «{query.trim()}» en los {catalog.length} libros del catálogo.</p>
              <button type="button" className="btn btn--soft btn--small" onClick={openManual}>
                <IconBook size={15} /> Añadir «{query.trim()}» manualmente
              </button>
            </div>
          ) : (
            <ul className="picker__list">
              {results.map((b) => {
                const isCurrent = b.id === currentBookId;
                const wasRead = historyIds.has(b.id);
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      className={`picker__item ${isCurrent ? 'is-current' : ''}`}
                      disabled={isCurrent}
                      onClick={() => onPick(b)}
                    >
                      <BookCover cover={b.cover} title={b.title} authors={b.authors} size="sm" />
                      <div className="picker__item-body">
                        <p className="picker__item-title">{b.title}</p>
                        <p className="picker__item-author">{b.authors.slice(0, 2).join(', ')}</p>
                        <div className="picker__item-meta">
                          <span className="pill pill--genre">{b.genre}</span>
                          <span className="picker__item-score">
                            <IconStar size={11} /> {formatScore(b.score)}
                          </span>
                          {b.pages && <span className="picker__item-pages">{b.pages} págs.</span>}
                          {wasRead && <span className="pill">En historial</span>}
                        </div>
                      </div>
                      <span className="picker__item-action">
                        {isCurrent ? (
                          <span className="picker__badge"><IconCheck size={12} /> Actual</span>
                        ) : (
                          'Elegir'
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : (
        <form className="picker__form" onSubmit={submitManual}>
          <div className="picker__form-head">
            <h3>Añadir libro manualmente</h3>
            <button type="button" className="picker__manual-link" onClick={() => setManualOpen(false)}>
              Volver al buscador
            </button>
          </div>

          <label className="field">
            <span className="field__label">Título del libro *</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Estudio en escarlata"
              required
              autoFocus
            />
          </label>

          <label className="field">
            <span className="field__label">Autor o autora <span>(opcional)</span></span>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Ej. Arthur Conan Doyle"
            />
          </label>

          <div className="field-row">
            <label className="field">
              <span className="field__label">Páginas <span>(opcional)</span></span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={5000}
                value={pages}
                onChange={(e) => setPages(e.target.value)}
                placeholder="Ej. 162"
              />
            </label>

            <div className="field">
              <span className="field__label">Tipo</span>
              <div className="pill-toggle" role="radiogroup" aria-label="Tipo de libro">
                <button
                  type="button"
                  role="radio"
                  aria-checked={family === 'ficcion'}
                  className={family === 'ficcion' ? 'is-active' : ''}
                  onClick={() => setFamily('ficcion')}
                >
                  Ficción
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={family === 'no_ficcion'}
                  className={family === 'no_ficcion' ? 'is-active' : ''}
                  onClick={() => setFamily('no_ficcion')}
                >
                  No ficción
                </button>
              </div>
            </div>
          </div>

          <button type="submit" className="btn btn--primary btn--block" disabled={!title.trim()}>
            <IconCheck size={17} /> Empezar con este libro
          </button>
        </form>
      )}
    </div>
  );
}
