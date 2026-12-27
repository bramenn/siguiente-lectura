import type { AppState } from './types';

const KEY = 'siguiente-lectura-v1';

export const DEFAULT_STATE: AppState = {
  version: 1,
  started: false,
  mode: 'patron',
  minutesPerPage: 1.5,
  current: null,
  next: null,
  history: [],
  rescuedIds: [],
  customBooks: [],
  updatedAt: new Date(0).toISOString(),
};

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || parsed.version !== 1) return { ...DEFAULT_STATE };
    return {
      ...DEFAULT_STATE,
      ...parsed,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      rescuedIds: Array.isArray(parsed.rescuedIds) ? parsed.rescuedIds : [],
      customBooks: Array.isArray(parsed.customBooks) ? parsed.customBooks : [],
      mode: parsed.mode === 'sorpresa' ? 'sorpresa' : 'patron',
      minutesPerPage: typeof parsed.minutesPerPage === 'number' && parsed.minutesPerPage > 0 ? parsed.minutesPerPage : 1.5,
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* almacenamiento lleno o no disponible: la app sigue funcionando en memoria */
  }
}

export function clearState(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignorar */
  }
}
