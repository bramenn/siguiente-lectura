import type { CSSProperties } from 'react';
import type { AppState, Book, Mode } from '../types';
import { formatDuration, formatScore, minutesForPages } from '../engine';
import { BookCover } from './BookCover';
import { IconCheck, IconRefresh, IconSliders, IconSparkles, IconStar, IconTrash } from './Icons';

interface Props {
  state: AppState;
  catalog: Book[];
  onModeChange: (m: Mode) => void;
  onMinutesChange: (m: number) => void;
  onToggleRescue: (id: string) => void;
  onReset: () => void;
}

export function SettingsView({ state, catalog, onModeChange, onMinutesChange, onToggleRescue, onReset }: Props) {
  const blocked = catalog.filter((b) => !!b.blocked).sort((a, b) => b.ratingsCount - a.ratingsCount);
  const genres = new Set(catalog.map((b) => b.genre)).size;
  const mpp = state.minutesPerPage;
  const clampMpp = (v: number) => Math.min(4, Math.max(0.8, Math.round(v * 10) / 10));
  const mppPct = Math.min(100, Math.max(0, ((mpp - 0.8) / (4 - 0.8)) * 100));

  return (
    <div className="view">
      <section className="section">
        <div className="section__head">
          <div className="section__label">
            <h2>Ajustes</h2>
          </div>
          <span className="section__hint">a tu medida</span>
        </div>

        <div className="settings-card">
          <div className="settings-card__head">
            <span className="settings-card__icon" aria-hidden="true"><IconSparkles size={17} /></span>
            <div>
              <h3>Modo de recomendación</h3>
              <p>Se aplica la próxima vez que se elija un libro.</p>
            </div>
          </div>
          <div className="segmented segmented--stack" role="radiogroup" aria-label="Modo de recomendación">
            <button
              type="button"
              role="radio"
              aria-checked={state.mode === 'patron'}
              className={`segmented__option ${state.mode === 'patron' ? 'is-active' : ''}`}
              onClick={() => onModeChange('patron')}
            >
              <span className="segmented__icon" aria-hidden="true"><IconRefresh size={17} /></span>
              <span className="segmented__copy">
                <strong>Con patrón</strong>
                <small>Alterna ficción y no ficción; evita repetir género, autor y extensión.</small>
              </span>
              <span className="segmented__radio" aria-hidden="true">
                {state.mode === 'patron' && <IconCheck size={12} />}
              </span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={state.mode === 'sorpresa'}
              className={`segmented__option ${state.mode === 'sorpresa' ? 'is-active' : ''}`}
              onClick={() => onModeChange('sorpresa')}
            >
              <span className="segmented__icon" aria-hidden="true"><IconSparkles size={17} /></span>
              <span className="segmented__copy">
                <strong>Sorpresa</strong>
                <small>Aleatorio ponderado por nota y número de valoraciones, con variedad suave.</small>
              </span>
              <span className="segmented__radio" aria-hidden="true">
                {state.mode === 'sorpresa' && <IconCheck size={12} />}
              </span>
            </button>
          </div>
        </div>

        <div className="settings-card">
          <div className="settings-card__head">
            <span className="settings-card__icon" aria-hidden="true"><IconSliders size={17} /></span>
            <div>
              <h3>Tu ritmo de lectura</h3>
              <p>Sirve para estimar el tiempo que te falta en cada libro.</p>
            </div>
          </div>
          <div className="speed-row">
            <button className="round-btn" onClick={() => onMinutesChange(clampMpp(mpp - 0.1))} aria-label="Más rápido">−</button>
            <div className="speed-value">
              <strong>{String(mpp).replace('.', ',')}</strong>
              <span>min por página</span>
            </div>
            <button className="round-btn" onClick={() => onMinutesChange(clampMpp(mpp + 0.1))} aria-label="Más lento">+</button>
          </div>
          <div className="scrubber scrubber--speed" style={{ '--pct': `${mppPct}%` } as CSSProperties}>
            <div className="scrubber__track" aria-hidden="true">
              <span className="scrubber__fill" />
            </div>
            <input
              className="scrubber__input"
              type="range"
              min={0.8}
              max={4}
              step={0.1}
              value={mpp}
              aria-label="Minutos por página"
              onChange={(e) => onMinutesChange(clampMpp(Number(e.target.value)))}
            />
          </div>
          <p className="tiny-note tiny-note--center">
            100 páginas ≈ <strong>{formatDuration(minutesForPages(100, mpp))}</strong>. Un lector pausado va a 2 min/página.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <div className="section__label">
            <h2>Excepciones</h2>
          </div>
          <span className="section__hint">rescata libros vetados</span>
        </div>
        <p className="section__desc">
          Estos títulos quedaron fuera por ser de autoayuda, motivación o negocios. Si crees que alguno vale la pena, rescátalo y volverá a entrar en el sorteo.
        </p>
        <div className="rescue-panel">
          <ul className="rescue-list">
            {blocked.map((b) => {
              const active = state.rescuedIds.includes(b.id);
              return (
                <li key={b.id} className={`rescue-item ${active ? 'is-active' : ''}`}>
                  <BookCover cover={b.cover} title={b.title} authors={b.authors} size="sm" />
                  <div className="rescue-item__body">
                    <p className="rescue-item__title">{b.title}</p>
                    <p className="rescue-item__author">{b.authors[0]}</p>
                    <span className="rescue-item__score"><IconStar size={11} /> {formatScore(b.score)}/10 · {b.genre}</span>
                  </div>
                  <button
                    className={`btn btn--small ${active ? 'btn--primary' : 'btn--outline'}`}
                    onClick={() => onToggleRescue(b.id)}
                  >
                    {active ? <><IconCheck size={14} /> Rescatado</> : 'Rescatar'}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <div className="section__label">
            <h2>Datos y acerca de</h2>
          </div>
        </div>
        <div className="settings-card settings-card--colophon">
          <p className="about-line"><strong>{catalog.length}</strong> libros en el catálogo · <strong>{genres}</strong> géneros · funciona sin conexión.</p>
          <p className="about-text">
            Catálogo curado a partir de Open Library: ediciones en español, valoraciones y sinopsis (algunas traducidas automáticamente del inglés). La nota 1–10 es una media ponderada que penaliza los libros con pocos votos.
          </p>
          <p className="about-text">
            Reglas fijas: siempre dos libros, autoconclusivos o bilogía, nota ≥ 6, edición en español, de cualquier país o región, sin sagas, trilogías, poesía, historietas (cómics o manga) ni libros técnicos o de texto universitario. La app no recopila datos: todo se guarda solo en tu teléfono.
          </p>
          <p className="about-version">Siguiente Lectura · versión 1.1</p>
        </div>
        <button className="btn btn--danger-ghost btn--block" onClick={onReset}>
          <IconTrash size={16} /> Borrar todos mis datos y empezar de nuevo
        </button>
      </section>
    </div>
  );
}
