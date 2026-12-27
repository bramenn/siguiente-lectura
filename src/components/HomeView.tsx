import { useEffect, useState } from 'react';
import type { AppState, Book } from '../types';
import {
  clampPage, estimateRemaining, estimateTotal, formatDuration, formatScore, progressRatio,
} from '../engine';
import { BookCover } from './BookCover';
import {
  IconArrowRight, IconCheck, IconClock, IconInfo, IconRefresh, IconSearch, IconStar,
} from './Icons';

interface Props {
  state: AppState;
  current: Book;
  next: Book;
  onUpdatePage: (page: number) => void;
  onOpenDetail: (bookId: string) => void;
  onToggleNextStatus: () => void;
  onFinish: () => void;
  onAbandon: () => void;
  onReplaceNext: () => void;
}

export function HomeView({
  state, current, next, onUpdatePage, onOpenDetail, onToggleNextStatus, onFinish, onAbandon, onReplaceNext,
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
  const totalMin = estimateTotal(current, state.minutesPerPage);
  const remainingMin = estimateRemaining(current, page, state.minutesPerPage);
  const canFinish = total ? page >= total : page > 0;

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

        <article className="book-card book-card--current">
          <button className="book-card__cover-btn" onClick={() => onOpenDetail(current.id)} aria-label={`Ver ficha de ${current.title}`}>
            <BookCover cover={current.cover} title={current.title} authors={current.authors} size="lg" />
          </button>
          <div className="book-card__info">
            <button className="book-card__title" onClick={() => onOpenDetail(current.id)}>
              {current.title}
            </button>
            <p className="book-card__author">{current.authors.slice(0, 2).join(', ')}</p>
            <div className="meta-row">
              <span className="pill pill--genre">{current.genre}</span>
              <span className="score-chip" title={`${current.ratingsCount} valoraciones`}>
                <IconStar size={13} /> {formatScore(current.score)}
              </span>
              {current.series?.total === 2 && <span className="pill pill--series">Bilogía · {current.series.position}/2</span>}
            </div>
            <p className="book-card__meta">
              {current.pages ? `${current.pages} págs.` : 'Páginas s/d'}
              {totalMin ? ` · ≈ ${formatDuration(totalMin)}` : ''}
              {current.year ? ` · ${current.year}` : ''}
            </p>
            <button className="link-btn" onClick={() => onOpenDetail(current.id)}>
              Ver sinopsis y ficha <IconArrowRight size={14} />
            </button>
          </div>
        </article>

        <div className="progress-card">
          <div className="progress-card__top">
            <span className="progress-card__label">Tu avance</span>
            <strong className="progress-card__pct">{total ? `${pct}%` : `${page} págs.`}</strong>
          </div>
          <div className="progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total ?? Math.max(page, 1)} aria-valuenow={page}>
            <span style={{ width: `${total ? Math.max(ratio * 100, page > 0 ? 2 : 0) : 0}%` }} />
          </div>

          {total && total > 1 && (
            <input
              className="progress-range"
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
          )}

          <div className="page-row">
            <button className="round-btn" onClick={() => step(-1)} disabled={page <= 0} aria-label="Retroceder una página">−</button>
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
            <button className="round-btn" onClick={() => step(1)} disabled={!!total && page >= total} aria-label="Avanzar una página">+</button>
          </div>

          {remainingMin !== null && (
            <p className="remaining-line">
              <IconClock size={15} />
              {page >= (total ?? Infinity)
                ? '¡Última página! Ya puedes terminarlo.'
                : <>Te quedan aproximadamente <strong>{formatDuration(remainingMin)}</strong> de lectura.</>}
            </p>
          )}
        </div>

        <div className="actions-row">
          <button className="btn btn--primary btn--grow" onClick={onFinish}>
            <IconCheck size={19} />
            {canFinish ? 'Terminé este libro' : 'Marcar como terminado'}
          </button>
        </div>
        <button className="text-btn text-btn--danger" onClick={onAbandon}>
          Abandonar este libro
        </button>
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

        <article className="book-card book-card--next">
          <button className="book-card__cover-btn" onClick={() => onOpenDetail(next.id)} aria-label={`Ver ficha de ${next.title}`}>
            <BookCover cover={next.cover} title={next.title} authors={next.authors} size="md" />
          </button>
          <div className="book-card__info">
            <div className="next-status-row">
              <span className={`status-chip ${state.next?.status === 'conseguido' ? 'status-chip--ok' : ''}`}>
                {state.next?.status === 'conseguido' ? <IconCheck size={13} /> : <IconSearch size={13} />}
                {state.next?.status === 'conseguido' ? 'Ya lo tengo' : 'Por conseguir'}
              </span>
            </div>
            <button className="book-card__title" onClick={() => onOpenDetail(next.id)}>
              {next.title}
            </button>
            <p className="book-card__author">{next.authors.slice(0, 2).join(', ')}</p>
            <div className="meta-row">
              <span className="pill pill--genre">{next.genre}</span>
              <span className="score-chip" title={`${next.ratingsCount} valoraciones`}>
                <IconStar size={13} /> {formatScore(next.score)}
              </span>
              {next.series?.total === 2 && <span className="pill pill--series">Bilogía · {next.series.position}/2</span>}
            </div>
            <p className="book-card__meta">
              {next.pages ? `${next.pages} págs.` : 'Páginas s/d'}
              {next.pages ? ` · ≈ ${formatDuration(estimateTotal(next, state.minutesPerPage) ?? 0)}` : ''}
            </p>
            <div className="next-actions">
              <button className={`btn btn--small ${state.next?.status === 'conseguido' ? 'btn--soft' : 'btn--outline'}`} onClick={onToggleNextStatus}>
                {state.next?.status === 'conseguido' ? 'Marcar como por conseguir' : 'Ya lo tengo'}
              </button>
              <button className="link-btn" onClick={() => onOpenDetail(next.id)}>
                Ver ficha <IconArrowRight size={14} />
              </button>
            </div>
          </div>
        </article>

        <p className="hint-box">
          <IconInfo size={16} />
          <span>
            {state.next?.status === 'conseguido'
              ? 'Ya lo tienes en casa o en el lector. Cuando termines el libro actual, este pasará a ser el nº 1 y se elegirá otro para después.'
              : 'Búscalo con calma mientras lees el actual. Cuando termines (o si abandonas), pasará al primer lugar y se elegirá otro nuevo para después.'}
          </span>
        </p>

        <button className="text-btn" onClick={onReplaceNext}>
          <IconRefresh size={15} /> Cambiar el libro siguiente por otro
        </button>
      </section>

      <p className="home-foot">
        {state.history.filter((h) => h.outcome === 'finished').length} terminados · {state.history.filter((h) => h.outcome === 'abandoned').length} abandonados
      </p>
    </div>
  );
}
