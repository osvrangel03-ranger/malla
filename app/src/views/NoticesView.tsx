import { useCallback, useEffect, useState } from 'react';
import { getNotices, seeNotices } from '../lib/api';
import type { Me, Notice } from '../lib/api';
import { formatAgo, formatNumber } from '../lib/format';
import { phoneNotices, startPhoneNotices, stopPhoneNotices } from '../lib/notices';
import { hrefFor } from '../lib/router';
import { refreshMe } from '../lib/session';
import { explain, photoUrl } from '../lib/supabase';
import { Avatar, Verified } from '../components/Avatar';
import { HeartIcon } from '../components/Icons';
import { EmptyState, ErrorState, LoadingBlock } from '../components/ui';

export function NoticesView({ me }: { me: Me }) {
  const [list, setList] = useState<Notice[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setList(await getNotices());
      await seeNotices();
      window.MallaAndroid?.clearNotices?.();
      await refreshMe();
    } catch (cause) {
      setError(explain(cause));
    }
  }, []);
  // Si llega algo mientras está abierta, la cuenta cambia y se vuelve a pedir.
  const waiting = me.notices > 0;
  useEffect(() => {
    if (waiting || !list) void load();
  }, [waiting, load]);

  return (
    <div className="view">
      <h1 className="sr-only">Avisos</h1>
      <PhoneCard />
      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : !list ? (
        <LoadingBlock lines={4} />
      ) : list.length === 0 ? (
        <EmptyState
          title="Sin avisos por ahora"
          text="Aquí verás quién te sigue, los comentarios y los me gusta."
        />
      ) : (
        <ul className="row-list notice-list">
          {list.map((notice) => (
            <Row key={`${notice.kind}${notice.post_id}${notice.last_at}${notice.handle}`} notice={notice} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Row({ notice }: { notice: Notice }) {
  const { kind, total, handle } = notice;
  const href = hrefFor(
    kind === 'follow'
      ? { name: 'profile', id: handle ?? '' }
      : notice.listing_id
        ? { name: 'listing', id: notice.listing_id }
        : { name: 'post', id: notice.post_id ?? '' },
  );
  const what = notice.listing_id ? 'tu artículo' : 'tu publicación';
  const others = total - 1;
  return (
    <li className={notice.unread ? 'is-new' : ''}>
      <a href={href}>
        {handle ? (
          <Avatar
            account={{ handle, kind: notice.actor_kind ?? 'person', avatar: notice.avatar }}
            size={42}
          />
        ) : (
          <span className="row-icon notice-heart">
            <HeartIcon size={22} filled />
          </span>
        )}
        <span className="row-text">
          <span className="notice-text">
            {handle ? (
              <>
                <strong>{notice.name}</strong> <Verified account={{ verified: Boolean(notice.verified) }} size={15} />{' '}
              </>
            ) : null}
            {kind === 'follow'
              ? 'te sigue'
              : kind === 'comment'
                ? others
                  ? `y ${formatNumber(others)} ${others === 1 ? 'comentario más' : 'comentarios más'} en ${what}`
                  : `comentó ${what}`
                : total === 1
                  ? `A alguien le gustó ${what}`
                  : `A ${formatNumber(total)} personas les gustó ${what}`}
          </span>
          {notice.text ? <small>{notice.text}</small> : null}
          <small>
            {notice.is_page ? `${notice.account_name} · ` : ''}
            {formatAgo(notice.last_at)}
          </small>
        </span>
        {notice.image ? (
          <img
            className="notice-photo"
            src={photoUrl(notice.image)}
            crossOrigin="anonymous"
            alt=""
            width={44}
            height={44}
            loading="lazy"
          />
        ) : null}
        {notice.unread ? <span className="sr-only">Nuevo</span> : null}
      </a>
    </li>
  );
}

/** Encender o apagar los avisos del teléfono. En la versión web no aparece. */
function PhoneCard() {
  const [state, setState] = useState(phoneNotices);
  const [error, setError] = useState('');
  useEffect(() => {
    const check = () => setState(phoneNotices());
    window.addEventListener('malla-avisos', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('malla-avisos', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  if (state === 'none') return null;

  const act = async () => {
    setError('');
    try {
      if (state === 'on') stopPhoneNotices(true);
      else if (state === 'off') await startPhoneNotices();
      else window.MallaAndroid?.openNoticeSettings?.();
    } catch (cause) {
      setError(explain(cause));
    }
    setState(phoneNotices());
  };
  return (
    <section className="notice-phone">
      <p>
        <strong>Avisos en tu teléfono</strong>
        <span>
          {error ||
            {
              on: 'Encendidos. Llegan cada rato, juntos si son muchos.',
              off: 'Apagados.',
              blocked: 'Android los tiene bloqueados.',
            }[state]}
        </span>
      </p>
      <button type="button" className="button button-outline" onClick={() => void act()}>
        {{ on: 'Apagar', off: 'Encender', blocked: 'Permitir' }[state]}
      </button>
    </section>
  );
}
