import { useEffect, useState, type CSSProperties } from 'react';
import type { AppState, Book } from '../types';
import {
  clampPage, estimateRemaining, estimateTotal, formatDate, formatDuration, formatScore,
  fromLocalDateInput, progressRatio, readingDays, toLocalDateInput,
} from '../engine';
import { BookCover } from './BookCover';
import {
  IconArrowRight, IconCalendar, IconCheck, IconClock, IconInfo, IconRefresh, IconSearch, IconStar,
} from './Icons';

interface Props {
  state: AppState;
  current: Book;
  next: Book;
  onUpdatePage: (page: number) => void;
  onUpdateStartedAt: (iso: string) => void;
  onOpenDetail: (bookId: string) => void;
  onToggleNextStatus: () => void;
  onFinish: () => void;
  onAbandon: () => void;
  onReplaceCurrent: () => void;
  onReplaceNext: () => void;
}

export function HomeView({
  state, current, next, onUpdatePage, onUpdateStartedAt, onOpenDetail, onToggleNextStatus, onFinish, onAbandon, onReplaceCurrent, onReplaceNext,
}: Props) {
  const page = state.current?.page ?? 0;
  const total = current.pages;
  const [draft, setDraft] = useState(String(page));
  const [sliding, setSliding] = useState(false);

  useEffect(() => {
    if (!sliding) setDraft(String(page));
  }, [current.id, page, sliding]);

  const ratio = progressRatio(current, page);
  const pct = Math.round(ratio * 100);
  const fillPct = total ? Math.max(ratio * 100, page > 0 ? 1.5 : 0) : 0;
  const totalMin = estimateTotal(current, state.minutesPerPage);
  const remainingMin = estimateRemaining(current, page, state.minutesPerPage);
  const canFinish = total ? page >= total : page > 0;
  const nextReady = state.next?.status === 'conseguido';

  const commitDraft = () => {
    const parsed = Number(draft.replace(',', '.'));
    const value = clampPage(Number.isFinite(parsed) && draft.trim() !== '' ? parsed : page, total);
    setDraft(String(value));
    if (value !== page) onUpdatePage(value);
  };

  const step = (delta: number) => {
    const value = clampPage(page + delta, total);
    if (value !== page) onUpdatePage(value);
    setDraft(String(value));
  };

  const finishedCount = state.history.filter((h) => h.outcome === 'finished').length;
  const abandonedCount = state.history.filter((h) => h.outcome === 'abandoned').length;
  const startedAt = state.current?.startedAt ?? null;
  const todayYmd = toLocalDateInput(new Date().toISOString());
  const startedYmd = toLocalDateInput(startedAt);
  const daysElapsed = readingDays(startedAt, new Date().toISOString());

  return (
    <div className="view">
      {/* ---------------- Libro actual ---------------- */}
      <section className="section">
        <div className="section__head">
          <div className="section__label">
            <span className="step-dot">1</span>
            <h2>Leyendo ahora</h2>
          </div>
          <span className="section__hint">tu lectura actual</span>
        </div>

        <article className="reading-sheet">
          {startedAt && (
            <div className="reading-sheet__bar">
              <span className="start-date-label">
                <IconCalendar size={13} />
                <span>
                  Empezado el <strong>{formatDate(startedAt)}</strong>
                  {daysElapsed !== null && daysElapsed > 0 ? ` · ${daysElapsed === 1 ? '1 día' : `${daysElapsed} días`}` : ''}
                </span>
              </span>
              <label className="date-edit-pill">
                <span>Cambiar fecha</span>
                <input
                  type="date"
                  value={startedYmd}
                  max={todayYmd}
                  aria-label="Cambiar fecha de inicio"
                  onChange={(e) => {
                    const iso = fromLocalDateInput(e.target.value);
                    if (iso) onUpdateStartedAt(iso);
                  }}
                />
              </label>
            </div>
          )}

          <div className="reading-sheet__book">
            <button
              className="book-card__cover-btn"
              onClick={() => onOpenDetail(current.id)}
              aria-label={`Ver ficha de ${current.title}`}
            >
              <BookCover cover={current.cover} title={current.title} authors={current.authors} size="lg" />
            </button>
            <div className="book-card__info">
              <div className="meta-row meta-row--top">
                <span className="pill pill--genre">{current.genre}</span>
                {current.ratingsCount > 0 && (
                  <span className="score-chip" title={`${current.ratingsCount} valoraciones`}>
                    <IconStar size={12} /> {formatScore(current.score)}
                  </span>
                )}
                {current.series?.total === 2 && (
                  <span className="pill pill--series">Bilogía · {current.series.position}/2</span>
                )}
              </div>
              <button className="book-card__title" onClick={() => onOpenDetail(current.id)}>
                {current.title}
              </button>
              <p className="book-card__author">{current.authors.slice(0, 2).join(', ')}</p>
              <p className="book-card__meta">
                {current.pages ? `${current.pages} págs.` : 'Páginas s/d'}
                {totalMin ? ` · ≈ ${formatDuration(totalMin)}` : ''}
                {current.year ? ` · ${current.year}` : ''}
              </p>
              <button className="link-btn" onClick={() => onOpenDetail(current.id)}>
                Ver sinopsis y ficha <IconArrowRight size={14} />
              </button>
            </div>
          </div>

          <div className="reading-sheet__progress">
            <div className="progress-head">
              <div className="progress-head__left">
                <span className="progress-card__label">Tu avance</span>
                {remainingMin !== null && (
                  <span className="remaining-pill">
                    <IconClock size={13} />
                    {page >= (total ?? Infinity)
                      ? '¡Última página!'
                      : <>Quedan <strong>{formatDuration(remainingMin)}</strong></>}
                  </span>
                )}
              </div>
              <strong className="progress-card__pct">{total ? `${pct}%` : `${page} págs.`}</strong>
            </div>

            {total && total > 1 ? (
              <div
                className="scrubber"
                style={{ '--pct': `${fillPct}%` } as CSSProperties}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={page}
              >
                <div className="scrubber__track" aria-hidden="true">
                  <span className="scrubber__fill" />
                </div>
                <input
                  className="scrubber__input"
                  type="range"
                  min={0}
                  max={total}
                  step={1}
                  value={Math.min(page, total)}
                  aria-label="Mover página leída"
                  onPointerDown={() => setSliding(true)}
                  onPointerUp={(e) => { setSliding(false); (e.target as HTMLInputElement).blur(); }}
                  onTouchEnd={() => setSliding(false)}
                  onChange={(e) => { onUpdatePage(Number(e.target.value)); setDraft(e.target.value); }}
                />
              </div>
            ) : (
              <div className="progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={Math.max(page, 1)} aria-valuenow={page}>
                <span style={{ width: `${fillPct}%` }} />
              </div>
            )}

            <div className="page-row">
              <button
                className="round-btn"
                onClick={() => step(-1)}
                disabled={page <= 0}
                aria-label="Retroceder una página"
              >
                −
              </button>
              <label className="page-input">
                <span className="page-input__caption">Voy en la página</span>
                <span className="page-input__field">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={total ?? undefined}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    onBlur={commitDraft}
                    onKeyDown={(e) => { if (e.key === 'Enter') { (e.target as HTMLInputElement).blur(); } }}
                    aria-label="Página actual"
                  />
                  {total && <span className="page-input__total">de {total}</span>}
                </span>
              </label>
              <button
                className="round-btn"
                onClick={() => step(1)}
                disabled={!!total && page >= total}
                aria-label="Avanzar una página"
              >
                +
              </button>
            </div>
          </div>

          <div className="reading-sheet__footer">
            <button className="btn btn--primary btn--block" onClick={onFinish}>
              <IconCheck size={18} />
              {canFinish ? 'Terminé este libro' : 'Marcar como terminado'}
            </button>
          </div>
        </article>

        <div className="current-secondary-actions">
          <button className="text-btn" onClick={onReplaceCurrent}>
            <IconSearch size={14} /> Cambiar libro actual
          </button>
          <span className="current-secondary-actions__sep" aria-hidden="true">·</span>
          <button className="text-btn text-btn--danger" onClick={onAbandon}>
            Abandonar este libro
          </button>
        </div>
      </section>

      {/* ---------------- Siguiente libro ---------------- */}
      <section className="section">
        <div className="section__head">
          <div className="section__label">
            <span className="step-dot step-dot--next">2</span>
            <h2>Para después</h2>
          </div>
          <span className="section__hint">mientras tanto, búscalo</span>
        </div>

        <article className={`next-sheet ${nextReady ? 'is-ready' : ''}`}>
          <div className="next-sheet__bar">
            <span className={`status-chip ${nextReady ? 'status-chip--ok' : ''}`}>
              {nextReady ? <IconCheck size={12} /> : <IconSearch size={12} />}
              {nextReady ? 'Ya lo tengo' : 'Por conseguir'}
            </span>
            <button
              className={`status-toggle ${nextReady ? 'is-ready' : ''}`}
              onClick={onToggleNextStatus}
            >
              {nextReady ? 'Marcar por conseguir' : 'Marcar ya lo tengo'}
            </button>
          </div>

          <div className="next-sheet__body">
            <button
              className="book-card__cover-btn"
              onClick={() => onOpenDetail(next.id)}
              aria-label={`Ver ficha de ${next.title}`}
            >
              <BookCover cover={next.cover} title={next.title} authors={next.authors} size="md" />
            </button>
            <div className="book-card__info">
              <div className="meta-row meta-row--top">
                <span className="pill pill--genre">{next.genre}</span>
                <span className="score-chip" title={`${next.ratingsCount} valoraciones`}>
                  <IconStar size={12} /> {formatScore(next.score)}
                </span>
                {next.series?.total === 2 && (
                  <span className="pill pill--series">Bilogía · {next.series.position}/2</span>
                )}
              </div>
              <button className="book-card__title book-card__title--next" onClick={() => onOpenDetail(next.id)}>
                {next.title}
              </button>
              <p className="book-card__author">{next.authors.slice(0, 2).join(', ')}</p>
              <p className="book-card__meta">
                {next.pages ? `${next.pages} págs.` : 'Páginas s/d'}
                {next.pages ? ` · ≈ ${formatDuration(estimateTotal(next, state.minutesPerPage) ?? 0)}` : ''}
              </p>
            </div>
          </div>

          <div className="next-sheet__actions">
            <button className="sheet-action" onClick={() => onOpenDetail(next.id)}>
              <span>Ver sinopsis y ficha</span>
              <IconArrowRight size={14} />
            </button>
            <span className="sheet-action__divider" aria-hidden="true" />
            <button className="sheet-action sheet-action--muted" onClick={onReplaceNext}>
              <IconRefresh size={14} />
              <span>Cambiar por otro</span>
            </button>
          </div>
        </article>

        <p className="hint-box">
          <IconInfo size={15} />
          <span>
            {nextReady
              ? 'Ya lo tienes en casa o en el lector. Cuando termines el libro actual, este pasará a ser el nº 1 y se elegirá otro para después.'
              : 'Búscalo con calma mientras lees el actual. Cuando termines (o si abandonas), pasará al primer lugar y se elegirá otro nuevo para después.'}
          </span>
        </p>
      </section>

      <p className="home-foot">
        <span>{finishedCount} terminados</span>
        <span className="home-foot__dot" aria-hidden="true">·</span>
        <span>{abandonedCount} abandonados</span>
      </p>
    </div>
  );
}
