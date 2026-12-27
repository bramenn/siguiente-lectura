import type { Mode } from '../types';
import { IconArrowRight, IconBook, IconCheck, IconNext, IconSparkles } from './Icons';

interface Props {
  mode: Mode;
  catalogCount: number;
  onModeChange: (m: Mode) => void;
  onStart: () => void;
}

const RULES = [
  'Siempre te doy dos: el que lees ahora y el siguiente para ir buscando.',
  'Autoconclusivos o bilogías. Nada de sagas, trilogías, poesía ni historietas.',
  'Nota mínima 6/10, calculada con valoraciones reales.',
  'Siempre hay una edición en español, original o traducida.',
  'Sin autoayuda, negocios ni libros técnicos o de texto. Los vetados puedes rescatarlos.',
];

export function Onboarding({ mode, catalogCount, onModeChange, onStart }: Props) {
  return (
    <div className="onboarding">
      <div className="onboarding__hero">
        <div className="hero-books" aria-hidden="true">
          <div className="hero-book hero-book--a"><span>1</span><small>LEE AHORA</small></div>
          <div className="hero-book hero-book--b"><span>2</span><small>PARA DESPUÉS</small></div>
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

      <div className="onboarding__card">
        <h2 className="card-kicker">Las reglas del juego</h2>
        <ul className="rules-list">
          {RULES.map((r) => (
            <li key={r}>
              <span className="rules-list__check"><IconCheck size={14} /></span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="onboarding__card">
        <h2 className="card-kicker">¿Cómo quieres que elija?</h2>
        <div className="segmented" role="radiogroup" aria-label="Modo de recomendación">
          <button
            type="button"
            role="radio"
            aria-checked={mode === 'patron'}
            className={`segmented__option ${mode === 'patron' ? 'is-active' : ''}`}
            onClick={() => onModeChange('patron')}
          >
            <IconSparkles size={18} />
            <span>
              <strong>Con patrón</strong>
              <small>Alterna ficción y no ficción, y varía género y extensión.</small>
            </span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={mode === 'sorpresa'}
            className={`segmented__option ${mode === 'sorpresa' ? 'is-active' : ''}`}
            onClick={() => onModeChange('sorpresa')}
          >
            <IconNext size={18} />
            <span>
              <strong>Sorpresa</strong>
              <small>Aleatorio ponderado por nota, con algo de variedad.</small>
            </span>
          </button>
        </div>
        <p className="tiny-note">Puedes cambiarlo cuando quieras en Ajustes.</p>
      </div>

      <button className="btn btn--primary btn--hero" onClick={onStart}>
        <IconBook size={20} />
        Elegir mis dos primeros libros
        <IconArrowRight size={18} />
      </button>
      <p className="onboarding__foot">
        {catalogCount} libros en español, curados y sin conexión. Datos y sinopsis: Open Library.
      </p>
    </div>
  );
}
