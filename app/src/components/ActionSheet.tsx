import { useEffect, useRef, useState } from 'react';
import { explain } from '../lib/supabase';

type ActionSheetProps = {
  title: string;
  note?: string;
  options: string[];
  onPick: (option: string) => Promise<void>;
  onClose: () => void;
  closeLabel?: string;
};

/** Panel de abajo para confirmar algo que no se puede deshacer o elegir un motivo. */
export function ActionSheet({
  title,
  note,
  options,
  onPick,
  onClose,
  closeLabel = 'Cancelar',
}: ActionSheetProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const pick = async (option: string) => {
    setBusy(true);
    setError('');
    try {
      await onPick(option);
      setBusy(false);
    } catch (cause) {
      setError(explain(cause));
      setBusy(false);
    }
  };

  return (
    <div className="sheet-layer">
      <button type="button" className="drawer-scrim" aria-label="Cancelar" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <h2 id="sheet-title">{title}</h2>
        {note ? <p>{note}</p> : null}
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        {options.map((option) => (
          <button
            key={option}
            type="button"
            className="sheet-option"
            disabled={busy}
            onClick={() => void pick(option)}
          >
            {option}
          </button>
        ))}
        <button ref={cancelRef} type="button" className="button button-outline" onClick={onClose}>
          {closeLabel}
        </button>
      </div>
    </div>
  );
}
