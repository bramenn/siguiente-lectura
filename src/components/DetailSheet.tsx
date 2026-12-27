import type { Book } from '../types';
import { estimateTotal, formatDuration, formatScore } from '../engine';
import { BookCover } from './BookCover';
import { IconCheck, IconClock, IconExternal, IconInfo, IconStar } from './Icons';

interface Props {
  book: Book;
  minutesPerPage: number;
}

export function DetailSheet({ book, minutesPerPage }: Props) {
  const totalMin = estimateTotal(book, minutesPerPage);
  const openSource = () => {
    if (!book.sourceUrl) return;
    window.open(book.sourceUrl, '_system');
  };
  const seriesText = book.series
    ? `${book.series.name} · ${book.series.position} de ${book.series.total} (bilogía)`
    : 'Autoconclusivo';

  return (
    <div className="detail">
      <div className="detail__hero">
        <BookCover cover={book.cover} title={book.title} authors={book.authors} size="xl" />
        <div className="detail__hero-info">
          <h3 className="detail__title">{book.title}</h3>
          <p className="detail__author">{book.authors.join(', ')}</p>
          {book.originalTitle && (
            <p className="detail__original">Título original: <em>{book.originalTitle}</em></p>
          )}
          <div className="meta-row">
            <span className="pill pill--genre">{book.genre}</span>
            <span className="pill">{book.family === 'ficcion' ? 'Ficción' : 'No ficción'}</span>
          </div>
          <div className="detail__score">
            <div className="detail__score-num">
              <IconStar size={18} />
              <strong>{formatScore(book.score)}</strong>
              <span>/ 10</span>
            </div>
            <small>
              Nota ponderada · {book.ratingsCount} valoraciones en Open Library
              {' '}(media {String(book.ratingsAverage).replace('.', ',')}/5)
            </small>
          </div>
        </div>
      </div>

      <div className="detail__facts">
        <div className="fact">
          <span className="fact__label">Páginas</span>
          <span className="fact__value">{book.pages ?? 's/d'}</span>
        </div>
        <div className="fact">
          <span className="fact__label">Tiempo estimado</span>
          <span className="fact__value">{totalMin ? `≈ ${formatDuration(totalMin)}` : 's/d'}</span>
        </div>
        <div className="fact">
          <span className="fact__label">Publicación</span>
          <span className="fact__value">{book.year ?? 's/d'}</span>
        </div>
        <div className="fact">
          <span className="fact__label">Estructura</span>
          <span className="fact__value">{seriesText}</span>
        </div>
        <div className="fact">
          <span className="fact__label">Clasificación</span>
          <span className="fact__value">{book.family === 'ficcion' ? 'Ficción' : 'No ficción'} · {book.genre}</span>
        </div>
        <div className="fact">
          <span className="fact__label">Editorial</span>
          <span className="fact__value">{book.publisher ?? 's/d'}</span>
        </div>
      </div>
      {totalMin && (
        <p className="detail__time-note">
          <IconClock size={14} /> Calculado a {String(minutesPerPage).replace('.', ',')} min por página (puedes ajustarlo en Ajustes).
        </p>
      )}

      <div className="detail__block">
        <h4>Sinopsis</h4>
        <p className="detail__synopsis">{book.synopsis}</p>
      </div>

      <div className="detail__why">
        <IconInfo size={16} />
        <div>
          {book.blocked ? (
            <p>
              <strong>Libro rescatado.</strong> Originalmente estaba fuera por ser de autoayuda o negocios. Tú decidiste incluirlo como excepción, así que puede volver a salir en las recomendaciones.
            </p>
          ) : (
            <p>
              <strong>¿Por qué está aquí?</strong> Tiene edición en español, es autoconclusivo o bilogía, su nota supera el 6/10 y no pertenece a autoayuda ni negocios. La selección es aleatoria pero pondera mejor las notas altas y con más valoraciones.
            </p>
          )}
        </div>
      </div>

      {book.isbn && <p className="detail__isbn">ISBN de la edición en español: {book.isbn}</p>}

      {book.sourceUrl && (
        <button className="btn btn--outline btn--block" onClick={openSource}>
          <IconExternal size={16} /> Ver ficha en Open Library
        </button>
      )}
      <p className="detail__source">
        Sinopsis y datos: Open Library (algunas sinopsis están traducidas automáticamente del inglés). La nota es una media ponderada propia.
      </p>
    </div>
  );
}

/** Sello de calidad reutilizable en la ficha. */
export function RuleCheck() {
  return <IconCheck size={14} />;
}
