import type { Mode } from '../types';
import { IconArrowRight, IconBook, IconCheck, IconNext, IconSearch, IconSparkles } from './Icons';

interface Props {
  mode: Mode;
  catalogCount: number;
  onModeChange: (m: Mode) => void;
  onStart: () => void;
  onChooseCurrent: () => void;
}

const RULES = [
  'Siempre te doy dos: el que lees ahora y el siguiente para ir buscando.',
  'Autoconclusivos o bilogías. Nada de sagas, trilogías, poesía ni historietas.',
  'Nota mínima 6/10, calculada con valoraciones reales.',
  'Siempre hay una edición en español, original o traducida.',
  'Sin autoayuda, negocios ni libros técnicos o de texto. Los vetados puedes rescatarlos.',
];

export function Onboarding({ mode, catalogCount, onModeChange, onStart, onChooseCurrent }: Props) {
  return (
    <div className="onboarding">
      <div className="onboarding__hero">
        <div className="onboarding__frame" aria-hidden="true" />
        <div className="hero-books" aria-hidden="true">
          <div className="hero-book hero-book--a">
            <span className="hero-book__spine" />
            <span className="hero-book__num">1</span>
            <small>LEE AHORA</small>
          </div>
          <div className="hero-book hero-book--b">
            <span className="hero-book__spine" />
            <span className="hero-book__ribbon" />
            <span className="hero-book__num">2</span>
            <small>PARA DESPUÉS</small>
          </div>
        </div>
        <p className="eyebrow">Tu próxima lectura, sin vueltas</p>
        <h1 className="onboarding__title">
          Dos libros.<br />
          <em>Cero sagas.</em>
        </h1>
        <p className="onboarding__lead">
          Te ayudo a decidir qué leer y cuál buscar después. Tú solo pasas las páginas.
        </p>
      </div>

      <section className="onboarding__card">
        <div className="onboarding__card-head">
          <span className="kicker-tag">Principios</span>
          <h2 className="card-kicker">Las reglas del juego</h2>
        </div>
        <ul className="rules-list">
          {RULES.map((r) => (
            <li key={r}>
              <span className="rules-list__check" aria-hidden="true"><IconCheck size={13} /></span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="onboarding__card">
        <div className="onboarding__card-head">
          <span className="kicker-tag">Selección</span>
          <h2 className="card-kicker">¿Cómo quieres que elija?</h2>
        </div>
        <div className="segmented" role="radiogroup" aria-label="Modo de recomendación">
          <button
            type="button"
            role="radio"
            aria-checked={mode === 'patron'}
            className={`segmented__option ${mode === 'patron' ? 'is-active' : ''}`}
            onClick={() => onModeChange('patron')}
          >
            <span className="segmented__icon" aria-hidden="true"><IconSparkles size={18} /></span>
            <span className="segmented__copy">
              <strong>Con patrón</strong>
              <small>Alterna ficción y no ficción, y varía género y extensión.</small>
            </span>
            <span className="segmented__radio" aria-hidden="true">
              {mode === 'patron' && <IconCheck size={12} />}
            </span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={mode === 'sorpresa'}
            className={`segmented__option ${mode === 'sorpresa' ? 'is-active' : ''}`}
            onClick={() => onModeChange('sorpresa')}
          >
            <span className="segmented__icon" aria-hidden="true"><IconNext size={18} /></span>
            <span className="segmented__copy">
              <strong>Sorpresa</strong>
              <small>Aleatorio ponderado por nota, con algo de variedad.</small>
            </span>
            <span className="segmented__radio" aria-hidden="true">
              {mode === 'sorpresa' && <IconCheck size={12} />}
            </span>
          </button>
        </div>
        <p className="tiny-note">Puedes cambiarlo cuando quieras en Ajustes.</p>
      </section>

      <button className="btn btn--primary btn--hero" onClick={onStart}>
        <IconBook size={20} />
        <span>Elegir mis dos primeros libros</span>
        <IconArrowRight size={18} />
      </button>
      <button className="btn btn--outline btn--block onboarding__choose-btn" onClick={onChooseCurrent}>
        <IconSearch size={17} />
        <span>Ya estoy leyendo un libro</span>
      </button>
      <p className="onboarding__foot">
        {catalogCount} libros en español, curados y sin conexión. Datos y sinopsis: Open Library.
      </p>
    </div>
  );
}
