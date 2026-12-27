import type { AppState } from '../types';
import {
  countFinishedInPeriods, formatDate, formatDurationDays, formatScore, formatShortDate, readingDays,
} from '../engine';
import { BookCover } from './BookCover';
import { IconCalendar, IconCheck, IconClock, IconStar, IconTrophy } from './Icons';

interface Props {
  state: AppState;
}

export function HistoryView({ state }: Props) {
  const now = new Date();
  const items = [...state.history].reverse();
  const finished = state.history.filter((h) => h.outcome === 'finished');
  const abandoned = state.history.filter((h) => h.outcome === 'abandoned');
  const rated = finished.filter((h) => typeof h.rating === 'number' && h.rating! > 0);
  const avg = rated.length ? rated.reduce((a, h) => a + (h.rating || 0), 0) / rated.length : null;
  const periods = countFinishedInPeriods(state.history, now);
  const monthLabel = now.toLocaleDateString('es-ES', { month: 'long' });
  const yearLabel = String(now.getFullYear());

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

        <div className="periods-card" aria-label="Libros terminados por período">
          <div className="periods-card__head">
            <IconCalendar size={14} />
            <span>Libros leídos</span>
          </div>
          <div className="periods-grid">
            <div className="period-cell">
              <strong>{periods.week}</strong>
              <span className="period-cell__label">Esta semana</span>
              <small>lun – dom</small>
            </div>
            <div className="period-cell">
              <strong>{periods.month}</strong>
              <span className="period-cell__label">Este mes</span>
              <small>{monthLabel}</small>
            </div>
            <div className="period-cell">
              <strong>{periods.year}</strong>
              <span className="period-cell__label">Este año</span>
              <small>{yearLabel}</small>
            </div>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__icon" aria-hidden="true">
              <IconTrophy size={28} />
            </div>
            <h3>Aún no hay libros cerrados</h3>
            <p>Cuando termines o abandones un libro, quedará aquí con sus fechas de inicio y fin, su nota y tu ritmo por semana, mes y año.</p>
          </div>
        ) : (
          <ul className="history-list">
            {items.map((h, i) => {
              const days = readingDays(h.startedAt, h.finishedAt);
              const durationText = formatDurationDays(days);
              const sameYear = h.startedAt
                ? new Date(h.startedAt).getFullYear() === new Date(h.finishedAt).getFullYear()
                : false;
              const startText = h.startedAt
                ? (sameYear ? formatShortDate(h.startedAt) : formatDate(h.startedAt))
                : null;
              const endText = formatDate(h.finishedAt);

              return (
                <li key={`${h.bookId}-${h.finishedAt}-${i}`} className="history-item">
                  <BookCover cover={h.cover} title={h.title} authors={h.authors} size="sm" />
                  <div className="history-item__body">
                    <p className="history-item__title">{h.title}</p>
                    <p className="history-item__author">{h.authors.slice(0, 2).join(', ')}</p>
                    <div className="history-item__meta">
                      <span className={`outcome-chip ${h.outcome === 'finished' ? 'outcome-chip--done' : 'outcome-chip--drop'}`}>
                        {h.outcome === 'finished' ? <><IconCheck size={11} /> Terminado</> : 'Abandonado'}
                      </span>
                      {durationText && <span className="history-item__dur">{durationText}</span>}
                    </div>
                    <p className="history-item__dates">
                      <IconCalendar size={11} />
                      {startText ? (
                        <span>Inicio {startText} → Fin {endText}</span>
                      ) : (
                        <span>Fin {endText}</span>
                      )}
                    </p>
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
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
