import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import catalogData from './data/catalog.json';
import type { AppState, Book, HistoryItem, Mode, Tab } from './types';
import {
  clampPage, drawInitialPair, formatDate, formatDurationDays, promoteAndDraw, readingDays, replaceNext, setCurrentBook,
} from './engine';
import { DEFAULT_STATE, clearState, loadState, saveState } from './storage';
import { Onboarding } from './components/Onboarding';
import { HomeView } from './components/HomeView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { DetailSheet } from './components/DetailSheet';
import { BookPicker } from './components/BookPicker';
import { Modal } from './components/Modal';
import {
  IconBook, IconCalendar, IconChevronRight, IconClock, IconSliders, IconSparkles, IconStar, IconTrash,
} from './components/Icons';

const catalog = catalogData as unknown as Book[];
const byId = new Map(catalog.map((b) => [b.id, b]));

type ConfirmState = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  icon?: 'trash' | 'refresh';
  onConfirm: () => void;
};

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [tab, setTab] = useState<Tab>('hoy');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishRating, setFinishRating] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = useCallback((text: string) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text });
    toastTimer.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  const bookMap = useMemo(() => {
    const map = new Map(byId);
    for (const b of state.customBooks ?? []) map.set(b.id, b);
    return map;
  }, [state.customBooks]);

  const historyIds = useMemo(() => new Set(state.history.map((h) => h.bookId)), [state.history]);

  const currentBook = state.current ? bookMap.get(state.current.bookId) ?? null : null;
  const nextBook = state.next ? bookMap.get(state.next.bookId) ?? null : null;
  const detailBook = detailId ? bookMap.get(detailId) ?? null : null;

  // ---------------------------------------------------------------- acciones

  const start = () => {
    const pair = drawInitialPair(catalog, state, state.mode);
    if (!pair) {
      showToast('No encontré libros disponibles. Prueba a reiniciar los datos.');
      return;
    }
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      started: true,
      current: { bookId: pair.current.id, page: 0, startedAt: now },
      next: { bookId: pair.next.id, status: 'buscando', addedAt: now },
      updatedAt: now,
    }));
    setTab('hoy');
  };

  const updatePage = (page: number) => {
    setState((prev) => {
      if (!prev.current) return prev;
      const book = byId.get(prev.current.bookId) ?? prev.customBooks?.find((b) => b.id === prev.current!.bookId);
      const clamped = clampPage(page, book?.pages ?? null);
      if (clamped === prev.current.page) return prev;
      return { ...prev, current: { ...prev.current, page: clamped }, updatedAt: new Date().toISOString() };
    });
  };

  const updateStartedAt = (startedAt: string) => {
    setState((prev) => {
      if (!prev.current || prev.current.startedAt === startedAt) return prev;
      return {
        ...prev,
        current: { ...prev.current, startedAt },
        updatedAt: new Date().toISOString(),
      };
    });
    showToast(`Fecha de inicio actualizada al ${formatDate(startedAt)}.`);
  };

  const pickCurrentBook = (book: Book) => {
    const res = setCurrentBook(catalog, state, book);
    setPickerOpen(false);
    if (!res) {
      showToast('No encontré un libro siguiente disponible en el catálogo.');
      return;
    }
    setState(res.state);
    setTab('hoy');
    if (res.nextChanged) {
      showToast(`Lectura actual: «${res.current.title}». Para después: «${res.next.title}».`);
    } else {
      showToast(`Lectura actual cambiada a «${res.current.title}».`);
    }
  };

  const toggleNextStatus = () => {
    setState((prev) => {
      if (!prev.next) return prev;
      return {
        ...prev,
        next: { ...prev.next, status: prev.next.status === 'buscando' ? 'conseguido' : 'buscando' },
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const openFinish = () => {
    setFinishRating(null);
    setFinishOpen(true);
  };

  const confirmFinish = () => {
    const result = promoteAndDraw(catalog, state, { outcome: 'finished', rating: finishRating });
    setFinishOpen(false);
    if (!result) return;
    setState(result.state);
    setTab('hoy');
    if (result.newNext) {
      showToast(`«${result.promoted.title}» pasa a ser tu lectura actual. Nuevo siguiente: «${result.newNext.title}».`);
    } else {
      showToast(`«${result.promoted.title}» pasa a ser tu lectura actual. ¡No quedan más libros en el catálogo!`);
    }
  };

  const askAbandon = () => {
    if (!currentBook || !nextBook) return;
    setConfirm({
      title: '¿Abandonar este libro?',
      message: `«${currentBook.title}» se guardará en tu historial como abandonado. «${nextBook.title}» pasará a ser tu lectura actual y elegiré otro libro nuevo para después.`,
      confirmLabel: 'Sí, abandonar',
      cancelLabel: 'Seguir leyendo',
      danger: true,
      onConfirm: () => {
        const result = promoteAndDraw(catalog, state, { outcome: 'abandoned', rating: null });
        setConfirm(null);
        if (!result) return;
        setState(result.state);
        setTab('hoy');
        if (result.newNext) {
          showToast(`«${result.promoted.title}» pasa a ser tu lectura actual. Nuevo siguiente: «${result.newNext.title}».`);
        } else {
          showToast(`«${result.promoted.title}» pasa a ser tu lectura actual. ¡No quedan más libros en el catálogo!`);
        }
      },
    });
  };

  const askReplaceNext = () => {
    if (!nextBook) return;
    setConfirm({
      title: '¿Cambiar el libro siguiente?',
      message: `Se descartará «${nextBook.title}» y elegiré otro libro para después, manteniendo tu lectura actual.`,
      confirmLabel: 'Elegir otro',
      cancelLabel: 'Dejarlo como está',
      icon: 'refresh',
      onConfirm: () => {
        const res = replaceNext(catalog, state);
        setConfirm(null);
        if (!res) {
          showToast('No hay más libros disponibles para cambiar.');
          return;
        }
        setState(res.state);
        showToast(`Nuevo siguiente: «${res.next.title}».`);
      },
    });
  };

  const changeMode = (mode: Mode) => {
    setState((prev) => ({ ...prev, mode, updatedAt: new Date().toISOString() }));
  };

  const changeMinutes = (m: number) => {
    setState((prev) => ({ ...prev, minutesPerPage: m, updatedAt: new Date().toISOString() }));
  };

  const toggleRescue = (id: string) => {
    const book = byId.get(id);
    setState((prev) => {
      const already = prev.rescuedIds.includes(id);
      return {
        ...prev,
        rescuedIds: already ? prev.rescuedIds.filter((x) => x !== id) : [...prev.rescuedIds, id],
        updatedAt: new Date().toISOString(),
      };
    });
    if (book) {
      const wasRescued = state.rescuedIds.includes(id);
      showToast(wasRescued ? `«${book.title}» vuelve a estar vetado.` : `«${book.title}» rescatado: puede salir en las próximas elecciones.`);
    }
  };

  const askReset = () => {
    setConfirm({
      title: '¿Borrar todos tus datos?',
      message: 'Se borrarán tu lectura actual, el libro siguiente, el historial y tus ajustes. Esta acción no se puede deshacer.',
      confirmLabel: 'Borrar todo',
      cancelLabel: 'Cancelar',
      danger: true,
      icon: 'trash',
      onConfirm: () => {
        clearState();
        setState({ ...DEFAULT_STATE, mode: 'patron', minutesPerPage: 1.5, rescuedIds: [], customBooks: [], updatedAt: new Date().toISOString() });
        setConfirm(null);
        setFinishOpen(false);
        setPickerOpen(false);
        setDetailId(null);
        setTab('hoy');
      },
    });
  };

  // ---------------------------------------------------------------- render

  const startedButBroken = state.started && (!currentBook || !nextBook);
  const finishedCount = state.history.filter((h) => h.outcome === 'finished').length;

  return (
    <div className="app">
      {!state.started ? (
        <main className="app__main app__main--plain">
          <Onboarding
            mode={state.mode}
            catalogCount={catalog.length}
            onModeChange={changeMode}
            onStart={start}
            onChooseCurrent={() => setPickerOpen(true)}
          />
        </main>
      ) : startedButBroken ? (
        <main className="app__main app__main--plain">
          <div className="empty-state empty-state--page">
            <h2>El catálogo cambió</h2>
            <p>Tu libro actual o el siguiente ya no están disponibles en esta versión de la app. Reinicia tus datos para empezar de nuevo.</p>
            <button className="btn btn--primary" onClick={askReset}><IconTrash size={17} /> Reiniciar la app</button>
          </div>
        </main>
      ) : (
        <>
          <header className="topbar">
            <div className="brand">
              <span className="brand__mark" aria-hidden="true">2</span>
              <div className="brand__text">
                <span className="brand__name">Siguiente Lectura</span>
                <span className="brand__sub">Dos libros · cero sagas</span>
              </div>
            </div>
            <button className="mode-chip" onClick={() => { setTab('ajustes'); }} title="Cambiar modo en Ajustes">
              <IconSparkles size={13} />
              <span>{state.mode === 'patron' ? 'Con patrón' : 'Sorpresa'}</span>
              <IconChevronRight size={13} />
            </button>
          </header>

          <main className="app__main">
            {tab === 'hoy' && currentBook && nextBook && (
              <HomeView
                state={state}
                current={currentBook}
                next={nextBook}
                onUpdatePage={updatePage}
                onUpdateStartedAt={updateStartedAt}
                onOpenDetail={setDetailId}
                onToggleNextStatus={toggleNextStatus}
                onFinish={openFinish}
                onAbandon={askAbandon}
                onReplaceCurrent={() => setPickerOpen(true)}
                onReplaceNext={askReplaceNext}
              />
            )}
            {tab === 'historial' && <HistoryView state={state} />}
            {tab === 'ajustes' && (
              <SettingsView
                state={state}
                catalog={catalog}
                onModeChange={changeMode}
                onMinutesChange={changeMinutes}
                onToggleRescue={toggleRescue}
                onReset={askReset}
              />
            )}
          </main>

          <nav className="bottom-nav" aria-label="Navegación principal">
            <div className="bottom-nav__inner">
              <button className={`bottom-nav__item ${tab === 'hoy' ? 'is-active' : ''}`} onClick={() => setTab('hoy')} aria-current={tab === 'hoy' ? 'page' : undefined}>
                <span className="bottom-nav__icon"><IconBook size={21} /></span>
                <span>Hoy</span>
              </button>
              <button className={`bottom-nav__item ${tab === 'historial' ? 'is-active' : ''}`} onClick={() => setTab('historial')} aria-current={tab === 'historial' ? 'page' : undefined}>
                <span className="bottom-nav__icon">
                  <IconClock size={21} />
                  {finishedCount > 0 && <span className="bottom-nav__badge">{finishedCount > 99 ? '99+' : finishedCount}</span>}
                </span>
                <span>Historial</span>
              </button>
              <button className={`bottom-nav__item ${tab === 'ajustes' ? 'is-active' : ''}`} onClick={() => setTab('ajustes')} aria-current={tab === 'ajustes' ? 'page' : undefined}>
                <span className="bottom-nav__icon"><IconSliders size={21} /></span>
                <span>Ajustes</span>
              </button>
            </div>
          </nav>
        </>
      )}

      {/* Elegir libro actual (libro 1) */}
      <Modal
        open={pickerOpen}
        title={state.started ? 'Cambiar libro actual' : '¿Qué libro estás leyendo?'}
        onClose={() => setPickerOpen(false)}
        wide
      >
        <BookPicker
          catalog={catalog}
          currentBookId={state.current?.bookId ?? null}
          historyIds={historyIds}
          started={state.started}
          onPick={pickCurrentBook}
        />
      </Modal>

      {/* Ficha del libro */}
      <Modal open={!!detailBook} title="Ficha del libro" onClose={() => setDetailId(null)} wide>
        {detailBook && <DetailSheet book={detailBook} minutesPerPage={state.minutesPerPage} />}
      </Modal>

      {/* Terminar libro + nota opcional */}
      <Modal
        open={finishOpen}
        title="¿Terminaste el libro?"
        onClose={() => setFinishOpen(false)}
        footer={(
          <div className="modal__actions">
            <button className="btn btn--ghost" onClick={() => setFinishOpen(false)}>Cancelar</button>
            <button className="btn btn--primary" onClick={confirmFinish}>Sí, terminé</button>
          </div>
        )}
      >
        {currentBook && (
          <div className="finish-body">
            <p className="finish-body__lead">
              «{currentBook.title}» pasará a tu historial como terminado.
              {nextBook ? <> El siguiente, <strong>«{nextBook.title}»</strong>, se convierte en tu lectura actual y elegiré un libro nuevo para después.</> : null}
            </p>
            {state.current?.startedAt && (
              <div className="finish-dates">
                <IconCalendar size={14} />
                <span>
                  Inicio: <strong>{formatDate(state.current.startedAt)}</strong> · Fin: <strong>hoy</strong>
                  {(() => {
                    const dur = formatDurationDays(readingDays(state.current.startedAt, new Date().toISOString()));
                    return dur ? ` (${dur})` : '';
                  })()}
                </span>
              </div>
            )}
            <div className="finish-rating">
              <p className="finish-rating__title"><IconStar size={15} /> ¿Qué nota le das? <span>(opcional)</span></p>
              <div className="rating-grid" role="radiogroup" aria-label="Nota del 1 al 10">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={finishRating === n}
                    className={`rating-chip ${finishRating === n ? 'is-active' : ''}`}
                    onClick={() => setFinishRating(finishRating === n ? null : n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <p className="tiny-note">{finishRating ? `Le pondrás un ${finishRating}/10. Toca de nuevo para quitarla.` : 'Puedes terminarlo sin poner nota.'}</p>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirmaciones */}
      <Modal
        open={!!confirm}
        title={confirm?.title}
        onClose={() => setConfirm(null)}
        footer={confirm && (
          <div className="modal__actions">
            <button className="btn btn--ghost" onClick={() => setConfirm(null)}>{confirm.cancelLabel || 'Cancelar'}</button>
            <button className={`btn ${confirm.danger ? 'btn--danger' : 'btn--primary'}`} onClick={confirm.onConfirm}>
              {confirm.icon === 'trash' && <IconTrash size={16} />}
              {confirm.confirmLabel}
            </button>
          </div>
        )}
      >
        <p className="confirm-body">{confirm?.message}</p>
      </Modal>

      {/* Aviso flotante */}
      {toast && (
        <div className="toast" role="status" key={toast.id}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
