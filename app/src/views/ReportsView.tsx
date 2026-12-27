import { useCallback, useEffect, useState } from 'react';
import { banAccount, deleteComment, deletePost, dismissReports, getReports } from '../lib/api';
import type { Report } from '../lib/api';
import { resetPosts } from '../lib/posts';
import { explain } from '../lib/supabase';
import { useOverlay } from '../lib/useOverlay';
import { hrefFor } from '../lib/router';
import { ActionSheet } from '../components/ActionSheet';
import { EmptyState, ErrorState, LoadingBlock } from '../components/ui';

const DISMISS = 'Está bien, descartar el reporte';
const REMOVE = 'Borrar lo reportado';
const BAN = 'Suspender la cuenta';

/** Solo la abre quien modera; la base no entrega nada a los demás. */
export function ReportsView() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState<Report | null>(null);
  const sheet = useOverlay();

  const load = useCallback(async () => {
    setError('');
    try {
      setReports(await getReports());
    } catch (cause) {
      setError(explain(cause));
    }
  }, []);
  useEffect(() => void load(), [load]);

  const resolve = async (report: Report, option: string) => {
    if (option === BAN) await banAccount(report.author_id);
    else if (option === DISMISS) await dismissReports(report);
    else if (report.target_type === 'comment') await deleteComment(report.target);
    else await deletePost(report.target, report.image);
    resetPosts();
    sheet.hide();
    await load();
  };

  return (
    <div className="view">
      <h1 className="sr-only">Reportes</h1>
      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : !reports ? (
        <LoadingBlock lines={3} />
      ) : reports.length === 0 ? (
        <EmptyState title="Nada por revisar" text="Aquí llegan los reportes de la gente." />
      ) : (
        <div className="news-list">
          {reports.map((report) => (
            <article className="news-item" key={report.target}>
              <span className="news-date">
                {report.target_type === 'post' ? 'Publicación' : 'Comentario'} · {report.total}{' '}
                {report.total === 1 ? 'reporte' : 'reportes'}
              </span>
              <h3>@{report.handle}</h3>
              <p>{report.text || 'Foto sin texto'}</p>
              <p className="muted">{[...new Set(report.reasons)].join('. ')}.</p>
              <div className="action-row">
                <a className="button button-outline" href={hrefFor({ name: 'post', id: report.post_id })}>
                  Ver
                </a>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    setPicked(report);
                    sheet.show();
                  }}
                >
                  Decidir
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {sheet.open && picked ? (
        <ActionSheet
          title={`¿Qué hacemos con lo de @${picked.handle}?`}
          note="Suspender oculta todo lo de la cuenta y ya no la deja publicar."
          options={[DISMISS, REMOVE, BAN]}
          onPick={(option) => resolve(picked, option)}
          onClose={sheet.hide}
        />
      ) : null}
    </div>
  );
}
