import { useEffect } from 'react';

/**
 * Global keyboard shortcuts:
 *  N → open new subscription drawer
 *  / → focus search input
 *
 * Ignored when the user is typing in an input, textarea, select, or contentEditable.
 */
export function useKeyboardShortcuts(callbacks: {
  onNew: () => void;
  onFocusSearch: () => void;
}) {
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.target as HTMLElement).isContentEditable) return;

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        callbacks.onNew();
      }
      if (e.key === '/') {
        e.preventDefault();
        callbacks.onFocusSearch();
      }
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [callbacks]);
}

