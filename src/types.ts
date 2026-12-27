export type Family = 'ficcion' | 'no_ficcion';

export interface BookSeries {
  name: string;
  position: number;
  total: number;
}

export interface Book {
  id: string;
  title: string;
  originalTitle: string | null;
  authors: string[];
  synopsis: string;
  genre: string;
  family: Family;
  /** Nota ponderada 1–10 */
  score: number;
  ratingsCount: number;
  ratingsAverage: number;
  year: number | null;
  pages: number | null;
  cover: string | null;
  publisher: string | null;
  isbn: string | null;
  sourceUrl: string | null;
  olid: string;
  blocked: 'autoayuda/negocios' | null;
  series: BookSeries | null;
}

export type Mode = 'sorpresa' | 'patron';

export interface HistoryItem {
  bookId: string;
  title: string;
  authors: string[];
  cover: string | null;
  genre: string;
  score: number;
  pages: number | null;
  outcome: 'finished' | 'abandoned';
  finishedAt: string;
  rating: number | null;
  startedAt: string | null;
}

export interface AppState {
  version: 1;
  started: boolean;
  mode: Mode;
  /** Minutos por página (ritmo de lectura) */
  minutesPerPage: number;
  current: {
    bookId: string;
    page: number;
    startedAt: string;
  } | null;
  next: {
    bookId: string;
    status: 'buscando' | 'conseguido';
    addedAt: string;
  } | null;
  history: HistoryItem[];
  /** Libros del bloqueo de autoayuda/negocios que el usuario decidió rescatar */
  rescuedIds: string[];
  /** Libros añadidos manualmente por el usuario como lectura actual */
  customBooks?: Book[];
  updatedAt: string;
}

export type Tab = 'hoy' | 'historial' | 'ajustes';
