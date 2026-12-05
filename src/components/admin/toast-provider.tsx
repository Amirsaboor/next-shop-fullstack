'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import AppIcon from '@/components/ui/AppIcon';

export type ToastKind = 'success' | 'error' | 'warning' | 'info';
type ToastItem = { id: number; kind: ToastKind; title: string; message: string };
type ToastContextValue = { showToast: (kind: ToastKind, title: string, message?: string) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context.showToast;
}

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const showToast = useCallback((kind: ToastKind, title: string, message = '') => {
    const id = ++nextId.current;
    setItems((current) => [...current, { id, kind, title, message }].slice(-4));
    const timer = setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id));
      timers.current.delete(id);
    }, kind === 'error' || kind === 'warning' ? 6500 : 4000);
    timers.current.set(id, timer);
  }, []);

  useEffect(() => () => {
    timers.current.forEach((timer) => clearTimeout(timer));
    timers.current.clear();
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div dir="rtl" className="pointer-events-none fixed left-4 top-4 z-[10000] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite" aria-atomic="false">
        {items.map((item) => (
          <div key={item.id} role={item.kind === 'error' || item.kind === 'warning' ? 'alert' : 'status'} className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-[#e7e2d9] bg-white p-4 text-[#202326] shadow-[0_12px_40px_rgba(20,24,28,.16)] dark:border-white/10 dark:bg-[#202526] dark:text-white">
            <span className={'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ' + (item.kind === 'success' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10' : item.kind === 'error' ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10' : item.kind === 'warning' ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10' : 'bg-[#fff0e9] text-[#ff5a1f]')}>
              <AppIcon name={item.kind === 'success' ? 'check-circle' : item.kind === 'error' ? 'close' : item.kind === 'warning' ? 'minus-circle' : 'activity'} size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold">{item.title}</p>
              {item.message && <p className="mt-1 text-[10px] leading-5 text-[#777a78] dark:text-white/60">{item.message}</p>}
            </div>
            <button type="button" aria-label="بستن پیام" onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))} className="rounded-lg p-1 text-[#92938b] hover:bg-black/5 dark:hover:bg-white/10">
              <AppIcon name="close" size={13} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
