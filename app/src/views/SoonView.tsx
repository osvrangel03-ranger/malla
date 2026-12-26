import type { ReactNode } from 'react';
import { hrefFor } from '../lib/router';
import { FEED_POSTS } from '../lib/feed';
import { ArrowRightIcon, PinIcon, RouteIcon } from '../components/Icons';

type SoonViewProps = {
  title: string;
  lede: string;
  body: string;
  missing: string[];
  children?: ReactNode;
};

function SoonView({ title, lede, body, missing, children }: SoonViewProps) {
  return (
    <div className="view soon-view">
      <header className="page-head soon-head">
        <span className="status-chip">En proceso</span>
        <h1>{title}</h1>
        <p>{lede}</p>
      </header>

      <section className="soon-section">
        <p className="soon-body">{body}</p>
        <p className="soon-label">Qué falta</p>
        <ul className="soon-list">
          {missing.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      {children}

      <a className="soon-link" href={hrefFor({ name: 'news' })}>
        Ver qué sigue
        <ArrowRightIcon size={15} />
      </a>
    </div>
  );
}

export function FeedView() {
  return (
    <div className="feed-view">
      <h1 className="sr-only">Feed</h1>
      {FEED_POSTS.map((post, position) => (
        <article className="feed-post" key={post.id}>
          <a className="feed-photo" href={post.actionHref} tabIndex={-1} aria-hidden="true">
            <img
              src={post.image}
              alt={post.alt}
              width={860}
              height={860}
              loading={position === 0 ? 'eager' : 'lazy'}
            />
            <small>© OpenStreetMap</small>
          </a>
          <div className="feed-body">
            <div className="feed-byline">
              <span className="feed-avatar" aria-hidden="true">
                m
              </span>
              <strong>@malla</strong>
              <span className="feed-role">Equipo</span>
            </div>
            <p className="feed-caption">{post.caption}</p>
            <a className="feed-action" href={post.actionHref}>
              <RouteIcon size={20} />
              {post.actionLabel}
            </a>
            <p className="feed-place">
              <PinIcon size={18} />
              {post.place}
            </p>
          </div>
        </article>
      ))}
      <p className="feed-intro">
        Vista previa del feed: por ahora solo publica Malla. En orden y sin algoritmo; las cuentas
        y la moderación vienen después.
      </p>
    </div>
  );
}

export function GroupsView() {
  return (
    <SoonView
      title="Grupos"
      lede="Lo pequeño, cerca."
      body="Juntas de colonia, equipos y oficios. Los grupos se construyen sobre una comunidad que primero tiene que existir, no al revés."
      missing={['Una comunidad inicial', 'Reglas claras por grupo', 'Notificaciones sin ruido']}
    />
  );
}

export function MarketplaceView() {
  return (
    <SoonView
      title="Marketplace"
      lede="Comprar y vender sin perfiles fantasma."
      body="Comprar cerca de casa solo sirve si puedes confiar en quien vende. Primero identidad y reputación; después las publicaciones."
      missing={['Verificación de vendedores', 'Mensajes y reputación', 'Reglas de publicación']}
    />
  );
}

export function ProfileView() {
  return (
    <SoonView
      title="Perfil"
      lede="Identidad real, sin exhibirte."
      body="Tu perfil dirá de qué ciudad eres, no dónde estás. Sin métricas de popularidad, sin historias que caducan y sin pedirte la ubicación exacta."
      missing={['Alta con teléfono', 'La ciudad como identidad', 'Aviso de privacidad']}
    />
  );
}
