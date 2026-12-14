import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from './Icons';

interface Toast {
  id: number;
  message: string;
  tone: 'ok' | 'error';
}

interface UiValue {
  cartOpen: boolean;
  accountOpen: boolean;
  searchOpen: boolean;
  menuOpen: boolean;
  quickViewId: string | null;
  setCartOpen: (v: boolean) => void;
  setAccountOpen: (v: boolean) => void;
  setSearchOpen: (v: boolean) => void;
  setMenuOpen: (v: boolean) => void;
  openMaterial: (id: string) => void;
  closeMaterial: () => void;
  toast: (message: string, tone?: 'ok' | 'error') => void;
  closeAll: () => void;
}

const UiContext = createContext<UiValue | null>(null);

export function UiProvider({ children }: { children: ReactNode }) {
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickViewId, setQuickViewId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const openMaterial = useCallback((id: string) => {
    setQuickViewId(id);
    setSearchOpen(false);
    setMenuOpen(false);
  }, []);

  const closeMaterial = useCallback(() => setQuickViewId(null), []);

  const closeAll = useCallback(() => {
    setCartOpen(false);
    setAccountOpen(false);
    setSearchOpen(false);
    setMenuOpen(false);
    setQuickViewId(null);
  }, []);

  useEffect(() => {
    const anyOpen = cartOpen || accountOpen || searchOpen || menuOpen || Boolean(quickViewId);
    if (!anyOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (quickViewId) setQuickViewId(null);
        else {
          setCartOpen(false);
          setAccountOpen(false);
          setSearchOpen(false);
          setMenuOpen(false);
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [cartOpen, accountOpen, searchOpen, menuOpen, quickViewId]);

  const value: UiValue = {
    cartOpen,
    accountOpen,
    searchOpen,
    menuOpen,
    quickViewId,
    setCartOpen,
    setAccountOpen,
    setSearchOpen,
    setMenuOpen,
    openMaterial,
    closeMaterial,
    toast,
    closeAll,
  };

  return (
    <UiContext.Provider value={value}>
      {children}
      {createPortal(
        <div className="fixed inset-x-0 bottom-5 z-[120] flex flex-col items-center gap-2 px-4 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              role="status"
              className="glass pointer-events-auto flex items-center gap-3 rounded-full px-5 py-3 text-[13px] font-medium text-white/90"
              style={{ animation: 'rise 0.45s cubic-bezier(0.22,1,0.36,1) both' }}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${t.tone === 'ok' ? 'bg-white' : 'bg-red-400'}`}
                aria-hidden="true"
              />
              {t.message}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </UiContext.Provider>
  );
}

export function useUi(): UiValue {
  const context = useContext(UiContext);
  if (!context) throw new Error('useUi must be used inside UiProvider');
  return context;
}

interface SheetProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  label: string;
  variant?: 'center' | 'drawer' | 'top';
  className?: string;
}

export function Sheet({ open, onClose, children, label, variant = 'center', className = '' }: SheetProps) {
  if (!open) return null;
  const position =
    variant === 'drawer'
      ? 'items-stretch justify-end'
      : variant === 'top'
        ? 'items-start justify-center pt-20 sm:pt-28'
        : 'items-end sm:items-center justify-center';
  return createPortal(
    <div className={`fixed inset-0 z-[80] flex ${position}`}>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`relative z-[81] glass-solid ${
          variant === 'drawer'
            ? 'drawer h-full w-full max-w-[460px] rounded-[28px_0_0_28px]'
            : variant === 'top'
              ? 'sheet w-full max-w-3xl rounded-[28px]'
              : 'sheet w-full max-w-[1040px] rounded-t-[28px] sm:rounded-[28px] max-h-[92vh] sm:max-h-[88vh]'
        } ${className}`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function SheetClose({ onClose, light = false }: { onClose: () => void; light?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close"
      className={`grid h-10 w-10 place-items-center rounded-full border border-white/15 transition-colors duration-300 ${
        light ? 'bg-black/30 text-white hover:bg-white hover:text-black' : 'bg-white/5 text-white/70 hover:bg-white hover:text-black'
      }`}
    >
      <CloseIcon className="h-4 w-4" />
    </button>
  );
}
