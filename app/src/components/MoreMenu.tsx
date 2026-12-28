import { useEffect, useRef, useState } from 'react';
import { REPORT_REASONS, sendReport } from '../lib/api';
import type { ReportTarget } from '../lib/api';
import { requireMe } from '../lib/session';
import { useOverlay } from '../lib/useOverlay';
import { ActionSheet } from './ActionSheet';
import { MoreIcon } from './Icons';

export type MenuAction = {
  label: string;
  /** Si está, pide confirmar antes de hacerlo. */
  confirm?: { title: string; note: string };
  run: () => Promise<void> | void;
};

type MoreMenuProps = {
  /** "publicación", "artículo"... para lectores de pantalla y para el reporte. */
  what: string;
  actions?: (MenuAction | false | null | undefined)[];
  /** Si está, aparece "Reportar". */
  report?: ReportTarget | null;
  size?: number;
  /** Avisa cuando el panel se cierra, por el botón que sea. */
  onClose?: () => void;
};

type Step = 'menu' | 'report' | 'thanks' | MenuAction;

/** Los tres puntos: lo que se puede hacer con algo, incluido reportarlo. */
export function MoreMenu({ what, actions = [], report, size = 22, onClose }: MoreMenuProps) {
  const sheet = useOverlay();
  const [step, setStep] = useState<Step>('menu');
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !sheet.open) onClose?.();
    wasOpen.current = sheet.open;
  }, [sheet.open]);
  const list = actions.filter((action): action is MenuAction => Boolean(action));
  const reportLabel = `Reportar ${what}`;
  if (!list.length && !report) return null;

  // Cerrar el panel regresa una entrada del historial: lo demás va después.
  const finish = (after?: () => Promise<void> | void) => {
    sheet.hide();
    if (after) window.setTimeout(() => void after(), 60);
  };

  return (
    <>
      <button
        type="button"
        className="more-button"
        aria-label={`Más opciones de ${what}`.replace(' de el ', ' del ')}
        aria-haspopup="dialog"
        onClick={() => {
          setStep('menu');
          sheet.show();
        }}
      >
        <MoreIcon size={size} />
      </button>
      {!sheet.open ? null : step === 'menu' ? (
        <ActionSheet
          title="Opciones"
          options={[...list.map((action) => action.label), ...(report ? [reportLabel] : [])]}
          onPick={async (label) => {
            if (label === reportLabel) {
              if (requireMe()) setStep('report');
              return;
            }
            const action = list.find((item) => item.label === label)!;
            if (action.confirm) setStep(action);
            else finish(action.run);
          }}
          onClose={sheet.hide}
        />
      ) : step === 'report' ? (
        <ActionSheet
          key="report"
          title="¿Qué pasa con esto?"
          note="Lo revisa una persona. No se le avisa a quien lo publicó."
          options={REPORT_REASONS}
          onPick={async (reason) => {
            await sendReport(report!, reason);
            setStep('thanks');
          }}
          onClose={sheet.hide}
        />
      ) : step === 'thanks' ? (
        <ActionSheet
          key="thanks"
          title="Gracias, lo vamos a revisar"
          options={[]}
          onPick={async () => {}}
          onClose={sheet.hide}
          closeLabel="Listo"
        />
      ) : (
        <ActionSheet
          key="confirm"
          title={step.confirm!.title}
          note={step.confirm!.note}
          options={[step.label]}
          onPick={async () => {
            await step.run();
            sheet.hide();
          }}
          onClose={sheet.hide}
        />
      )}
    </>
  );
}
