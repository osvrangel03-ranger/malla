import { useCallback, useEffect, useState } from 'react';
import {
  banAccount,
  decidePhoto,
  deleteComment,
  deleteGroup,
  deleteListing,
  deletePost,
  deleteStory,
  dismissReports,
  getHeldPhotos,
  getReports,
} from '../lib/api';
import type { HeldPhoto, Report } from '../lib/api';
import { resetPosts } from '../lib/posts';
import { refreshMe } from '../lib/session';
import { explain, photoUrl } from '../lib/supabase';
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

const HELD: Record<HeldPhoto['kind'], string> = {
  posts: 'Publicación',
  stories: 'Historia',
  listings: 'Artículo',
  profiles: 'Foto de perfil',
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
  const [held, setHeld] = useState<HeldPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState<Report | null>(null);
  const sheet = useOverlay();

  const load = useCallback(async () => {
    setError('');
    try {
      const [waiting, open] = await Promise.all([getHeldPhotos(), getReports()]);
      setHeld(waiting);
      setReports(open);
    } catch (cause) {
      setError(explain(cause));
    }
  }, []);
  useEffect(() => void load(), [load]);

  const decide = async (photo: HeldPhoto, approve: boolean) => {
    setBusy(true);
    try {
      await decidePhoto(photo.id, approve);
      resetPosts();
      await Promise.all([load(), refreshMe()]);
    } catch (cause) {
      setError(explain(cause));
    }
    setBusy(false);
  };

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
      {held.length > 0 ? (
        <div className="news-list">
          {held.map((item) => (
            <article className="news-item" key={item.id}>
              <span className="news-date">{HELD[item.kind]} · foto en espera</span>
              <h3>@{item.handle}</h3>
              {item.text ? <p>{item.text}</p> : null}
              <details className="held-photos">
                <summary>Ver {item.images.length === 1 ? 'la foto' : 'las fotos'}</summary>
                {item.images.map((image) => (
                  <img key={image} src={photoUrl(image)} alt="Foto por revisar" loading="lazy" />
                ))}
              </details>
              <div className="action-row">
                <button type="button" className="button button-outline" disabled={busy} onClick={() => void decide(item, false)}>
                  Rechazar
                </button>
                <button type="button" className="button button-primary" disabled={busy} onClick={() => void decide(item, true)}>
                  Aprobar
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : null}
      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : !reports ? (
        <LoadingBlock lines={3} />
      ) : reports.length === 0 ? (
        held.length > 0 ? null : (
          <EmptyState
            title="Nada por revisar"
            text="Aquí llegan los reportes de la gente y las fotos en espera."
          />
        )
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
