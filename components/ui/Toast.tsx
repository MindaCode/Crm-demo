'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';

/**
 * Sistema de notificaciones Toast.
 * Uso: envolver la app con <ToastProvider> y llamar
 * const { toast } = useToast(); toast('Guardado', 'success');
 * Los toasts se auto-descartan a los 4 segundos.
 */

type ToastTipo = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  mensaje: string;
  tipo: ToastTipo;
}

interface ToastContextValue {
  /** Muestra una notificación efímera. */
  toast: (mensaje: string, tipo?: ToastTipo) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const ESTILOS: Record<ToastTipo, string> = {
  success: 'border-emerald-500 text-emerald-700 dark:text-emerald-400',
  error: 'border-red-500 text-red-700 dark:text-red-400',
  info: 'border-brand-primary text-content-primary',
};

const ICONOS: Record<ToastTipo, string> = {
  success: '✓',
  error: '✕',
  info: 'ℹ',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [mounted, setMounted] = useState(false);
  const siguienteId = useRef(1);

  useEffect(() => {
    setMounted(true);
  }, []);

  const toast = useCallback((mensaje: string, tipo: ToastTipo = 'info') => {
    const id = siguienteId.current++;
    setToasts((prev) => [...prev, { id, mensaje, tipo }]);
    // Auto-descarte a los 4 segundos
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {mounted &&
        createPortal(
          <div
            aria-live="polite"
            className="fixed bottom-4 right-4 z-[60] flex w-80 flex-col gap-2"
          >
            {toasts.map((t) => (
              <div
                key={t.id}
                role="status"
                className={clsx(
                  'flex items-start gap-2 rounded-lg border-l-4 bg-surface p-3 shadow-lg animate-fade-in-up',
                  ESTILOS[t.tipo]
                )}
              >
                <span aria-hidden="true" className="font-bold">{ICONOS[t.tipo]}</span>
                <p className="flex-1 text-sm text-content-primary">{t.mensaje}</p>
                <button
                  type="button"
                  aria-label="Descartar"
                  onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                  className="text-content-secondary hover:text-content-primary"
                >
                  ×
                </button>
              </div>
            ))}
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  );
}

/**
 * Hook de acceso al sistema de toasts.
 * @throws Error si se usa fuera del ToastProvider.
 */
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>');
  return ctx;
}
