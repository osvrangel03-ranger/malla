import { useCallback, useEffect, useState } from 'react';
import {
  banAccount,
  deleteComment,
  deleteGroup,
  deleteListing,
  deletePost,
  deleteStory,
  dismissReports,
  getReports,
} from '../lib/api';
import type { Report } from '../lib/api';
import { resetPosts } from '../lib/posts';
import { explain } from '../lib/supabase';
import { useOverlay } from '../lib/useOverlay';
import { hrefFor } from '../lib/router';
import type { AppRoute } from '../lib/router';
import { ActionSheet } from '../components/ActionSheet';
import { EmptyState, ErrorState, LoadingBlock } from '../components/ui';

const DISMISS = 'Está bien, descartar el reporte';
const REMOVE = 'Borrar lo reportado';
const BAN = 'Suspender la cuenta';

const KINDS: Record<Report['target_type'], string> = {
  post: 'Publicación',
  comment: 'Comentario',
  listing: 'Artículo',
  story: 'Historia',
  profile: 'Cuenta',
  group: 'Grupo',
};

/** Dónde se ve lo reportado. */
function placeOf(report: Report): AppRoute {
  if (report.post_id) return { name: 'post', id: report.post_id };
  if (report.listing_id) return { name: 'listing', id: report.listing_id };
  if (report.group_id) return { name: 'group', id: report.group_id };
  return { name: report.target_type === 'story' ? 'story' : 'profile', id: report.handle ?? '' };
}

const removers: Partial<Record<Report['target_type'], (report: Report) => Promise<unknown>>> = {
  post: (report) => deletePost(report.target, report.images),
  comment: (report) => deleteComment(report.target),
  listing: (report) => deleteListing(report.target, report.images),
  story: (report) => deleteStory(report.target, report.images),
  group: (report) => deleteGroup(report.target),
};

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
    if (option === BAN) await banAccount(report.author_id!);
    else if (option === DISMISS) await dismissReports(report);
    else await removers[report.target_type]!(report);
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
                {KINDS[report.target_type]} · {report.total}{' '}
                {report.total === 1 ? 'reporte' : 'reportes'}
              </span>
              <h3>{report.handle ? `@${report.handle}` : 'Sin responsable'}</h3>
              <p>{report.text || 'Sin texto'}</p>
              <p className="muted">{[...new Set(report.reasons)].join('. ')}.</p>
              <div className="action-row">
                <a className="button button-outline" href={hrefFor(placeOf(report))}>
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
          title={picked.handle ? `¿Qué hacemos con lo de @${picked.handle}?` : '¿Qué hacemos?'}
          note="Suspender oculta todo lo de la cuenta y ya no la deja publicar."
          options={[
            DISMISS,
            ...(removers[picked.target_type] ? [REMOVE] : []),
            ...(picked.author_id ? [BAN] : []),
          ]}
          onPick={(option) => resolve(picked, option)}
          onClose={sheet.hide}
        />
      ) : null}
    </div>
  );
}
