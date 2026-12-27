import type { AppState } from '../types';
import { formatDate, formatScore } from '../engine';
import { BookCover } from './BookCover';
import { IconCheck, IconClock, IconStar, IconTrophy } from './Icons';

interface Props {
  state: AppState;
}

export function HistoryView({ state }: Props) {
  const items = [...state.history].reverse();
  const finished = state.history.filter((h) => h.outcome === 'finished');
  const abandoned = state.history.filter((h) => h.outcome === 'abandoned');
  const rated = finished.filter((h) => typeof h.rating === 'number' && h.rating! > 0);
  const avg = rated.length ? rated.reduce((a, h) => a + (h.rating || 0), 0) / rated.length : null;

  return (
    <div className="view">
      <section className="section">
        <div className="section__head">
          <div className="section__label">
            <h2>Tu historial</h2>
          </div>
          <span className="section__hint">libros que ya pasaron</span>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-card__icon stat-card__icon--emerald" aria-hidden="true">
              <IconTrophy size={16} />
            </span>
            <strong>{finished.length}</strong>
            <span>terminados</span>
          </div>
          <div className="stat-card">
            <span className="stat-card__icon stat-card__icon--terra" aria-hidden="true">
              <IconClock size={16} />
            </span>
            <strong>{abandoned.length}</strong>
            <span>abandonados</span>
          </div>
          <div className="stat-card">
            <span className="stat-card__icon stat-card__icon--gold" aria-hidden="true">
              <IconStar size={16} />
            </span>
            <strong>{avg !== null ? formatScore(Math.round(avg * 10) / 10) : '—'}</strong>
            <span>nota media</span>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__icon" aria-hidden="true">
              <IconTrophy size={28} />
            </div>
            <h3>Aún no hay libros cerrados</h3>
            <p>Cuando termines o abandones un libro, quedará aquí con su nota y la fecha. Lo que estás leyendo ahora sigue en la pestaña «Hoy».</p>
          </div>
        ) : (
          <ul className="history-list">
            {items.map((h, i) => (
              <li key={`${h.bookId}-${h.finishedAt}-${i}`} className="history-item">
                <BookCover cover={h.cover} title={h.title} authors={h.authors} size="sm" />
                <div className="history-item__body">
                  <p className="history-item__title">{h.title}</p>
                  <p className="history-item__author">{h.authors.slice(0, 2).join(', ')}</p>
                  <div className="history-item__meta">
                    <span className={`outcome-chip ${h.outcome === 'finished' ? 'outcome-chip--done' : 'outcome-chip--drop'}`}>
                      {h.outcome === 'finished' ? <><IconCheck size={11} /> Terminado</> : 'Abandonado'}
                    </span>
                    <span className="history-item__date">{formatDate(h.finishedAt)}</span>
                  </div>
                </div>
                <div className="history-item__side">
                  {h.outcome === 'finished' && h.rating ? (
                    <span className="rating-badge"><IconStar size={11} /> {h.rating}/10</span>
                  ) : (
                    <span className="history-item__score">{formatScore(h.score)}</span>
                  )}
                  {h.pages ? <span className="history-item__pages">{h.pages} págs.</span> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
