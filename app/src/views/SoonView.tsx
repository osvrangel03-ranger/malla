import type { ReactNode } from 'react';
import type { RouteIndex } from '../types';
import { hrefFor } from '../lib/router';
import { FEED_POSTS } from '../lib/feed';
import { FeedArt } from '../components/FeedArt';
import { ArrowRightIcon } from '../components/Icons';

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

export function FeedView({ index }: { index: RouteIndex | null }) {
  const routeCount = index?.routes.length ?? null;

  return (
    <div className="view feed-view">
      <header className="feed-head">
        <h1>Feed</h1>
        <p>Lo de tu ciudad, en orden y sin algoritmo.</p>
      </header>

      <p className="feed-intro">
        Vista previa del feed. Por ahora solo publica Malla; las cuentas y la moderación
        vienen después.
      </p>

      <div className="feed-list">
        {FEED_POSTS.map((post) => (
          <article className="feed-post" key={post.id}>
            <FeedArt variant={post.variant} index={index} />

            <div className="feed-post-meta">
              <span className="feed-avatar" aria-hidden="true">
                m
              </span>
              <div className="feed-byline">
                <span className="feed-author">malla</span>
                <span className="feed-role">Equipo</span>
                <span className="feed-date">{post.date}</span>
              </div>
            </div>

            <p className="feed-caption">{post.caption}</p>

            <a className="feed-action" href={post.actionHref}>
              {post.actionLabel}
              <ArrowRightIcon size={14} />
            </a>
          </article>
        ))}
      </div>

      <section className="feed-tool">
        <p className="soon-label">La herramienta</p>
        <a className="soon-tool" href={hrefFor({ name: 'routes' })}>
          <span className="soon-tool-text">
            <span className="soon-tool-name">Rutas de la zona</span>
            <span className="soon-tool-desc">
              {routeCount ? `${routeCount} rutas · ` : ''}
              Tampico, Ciudad Madero y Altamira. Mapa y modo sin conexión.
            </span>
          </span>
          <ArrowRightIcon size={18} />
        </a>
      </section>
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
