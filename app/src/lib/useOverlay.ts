import { useCallback, useEffect, useRef, useState } from 'react';

/** Panel que se cierra con el botón "atrás" del teléfono, sin salir de la pantalla. */
export function useOverlay() {
  const [open, setOpen] = useState(false);
  const isOpen = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      isOpen.current = false;
      setOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const show = useCallback(() => {
    if (isOpen.current) return;
    isOpen.current = true;
    window.history.pushState(window.history.state, '');
    setOpen(true);
  }, []);
  const hide = useCallback(() => {
    if (!isOpen.current) return;
    isOpen.current = false;
    setOpen(false);
    window.history.back();
  }, []);

  return { open, show, hide };
}
