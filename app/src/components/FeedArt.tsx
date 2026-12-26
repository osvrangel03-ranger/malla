import { useId, useMemo } from 'react';
import type { RouteIndex } from '../types';
import { createProjection, pathToD } from '../lib/geo';
import { BookmarkIcon } from './Icons';

export type FeedArtVariant = 'rutas' | 'bajada' | 'offline' | 'siguiente';

type FeedArtProps = {
  variant: FeedArtVariant;
  index: RouteIndex | null;
};

function Dots({ uid }: { uid: string }) {
  return (
    <defs>
      <pattern id={`feed-dots-${uid}`} width="20" height="20" patternUnits="userSpaceOnUse">
        <circle cx="1.2" cy="1.2" r="1" fill="currentColor" opacity="0.16" />
      </pattern>
    </defs>
  );
}

function RoutesLines({ index }: { index: RouteIndex | null }) {
  const entries = useMemo(
    () =>
      index
        ? index.routes
            .filter((route) => route.featured && (route.preview?.length ?? 0) > 1)
            .slice(0, 6)
        : [],
    [index],
  );
  const points = useMemo(() => entries.flatMap((route) => route.preview ?? []), [entries]);
  const projection = useMemo(() => createProjection(points, 400, 280, 24), [points]);
  const uid = useId().replace(/:/g, '');

  if (entries.length === 0) return null;

  return (
    <svg className="feed-art-svg" viewBox="0 0 400 280" aria-hidden="true" focusable="false">
      <Dots uid={uid} />
      <rect width="400" height="280" fill={`url(#feed-dots-${uid})`} />
      {entries.map((route, position) => (
        <path
          key={route.id}
          d={pathToD(route.preview ?? [], projection)}
          fill="none"
          stroke="currentColor"
          strokeOpacity={position === 0 ? 0.9 : 0.3}
          strokeWidth={position === 0 ? 6 : 3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {entries.map((route, position) => {
        const preview = route.preview ?? [];
        const [x, y] = projection.project(preview[preview.length - 1]);
        return (
          <circle
            key={`${route.id}-end`}
            cx={x}
            cy={y}
            r={position === 0 ? 4.5 : 3}
            fill="currentColor"
            opacity={position === 0 ? 1 : 0.5}
          />
        );
      })}
    </svg>
  );
}

function BajadaLines({ index }: { index: RouteIndex | null }) {
  const route = useMemo(() => {
    if (!index) return null;
    return (
      index.routes.find((item) => item.shortName === '7' && (item.preview?.length ?? 0) > 1) ??
      index.routes.find((item) => item.featured && (item.preview?.length ?? 0) > 1) ??
      null
    );
  }, [index]);
  const points = useMemo(() => route?.preview ?? [], [route]);
  const projection = useMemo(() => createProjection(points, 400, 280, 40), [points]);
  const uid = useId().replace(/:/g, '');

  if (!route || points.length < 2) return null;

  const d = pathToD(points, projection);
  const stop = points[Math.floor(points.length * 0.64)];
  const [x, y] = projection.project(stop);

  return (
    <svg className="feed-art-svg" viewBox="0 0 400 280" aria-hidden="true" focusable="false">
      <Dots uid={uid} />
      <rect width="400" height="280" fill={`url(#feed-dots-${uid})`} />
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.16}
        strokeWidth={14}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth={5.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={x} cy={y} r={44} fill="currentColor" opacity={0.12} />
      <circle cx={x} cy={y} r={26} fill="currentColor" opacity={0.18} />
      <circle cx={x} cy={y} r={9} fill="currentColor" stroke="#b23a1f" strokeWidth={4} />
      <circle cx={x} cy={y} r={2.4} fill="#b23a1f" />
    </svg>
  );
}

function OfflineStack() {
  return (
    <div className="feed-art-stack" aria-hidden="true">
      <span className="feed-art-stack-card feed-art-stack-card--back" />
      <span className="feed-art-stack-card feed-art-stack-card--mid" />
      <span className="feed-art-stack-card feed-art-stack-card--front">
        <span className="feed-art-stack-line" />
        <span className="feed-art-stack-line is-short" />
        <BookmarkIcon size={26} filled />
      </span>
    </div>
  );
}

const ROADMAP_ROWS = ['Grupos', 'Marketplace', 'Perfil'];

function RoadmapRows() {
  return (
    <ul className="feed-art-roadmap" aria-hidden="true">
      {ROADMAP_ROWS.map((item) => (
        <li key={item}>
          <span>{item}</span>
          <em>En proceso</em>
        </li>
      ))}
    </ul>
  );
}

export function FeedArt({ variant, index }: FeedArtProps) {
  const count = index?.stats.routes ?? 140;

  return (
    <div className={`feed-art feed-art--${variant}`} aria-hidden="true">
      <span className="feed-art-mark" aria-hidden="true">
        malla<span className="feed-art-mark-dot" />
      </span>

      {variant === 'rutas' ? (
        <>
          <RoutesLines index={index} />
          <div className="feed-art-copy feed-art-copy--top">
            <span className="feed-art-eyebrow">Malla Rutas</span>
            <strong className="feed-art-title">
              <span className="feed-art-number">{count}</span>
              <span className="feed-art-unit">rutas</span>
            </strong>
            <span className="feed-art-sub">Tampico · Ciudad Madero · Altamira</span>
          </div>
          <span className="feed-art-stamp">Ya funciona</span>
        </>
      ) : null}

      {variant === 'bajada' ? (
        <>
          <BajadaLines index={index} />
          <div className="feed-art-copy feed-art-copy--top">
            <span className="feed-art-eyebrow">En cada ruta</span>
            <strong className="feed-art-title">
              ¿Dónde
              <br />
              me bajo?
            </strong>
            <span className="feed-art-sub">El punto más cercano sobre el trazado.</span>
          </div>
        </>
      ) : null}

      {variant === 'offline' ? (
        <>
          <div className="feed-art-copy feed-art-copy--top">
            <span className="feed-art-eyebrow">Sin conexión</span>
            <strong className="feed-art-title">
              Sin señal.
              <br />
              Sin problema.
            </strong>
            <span className="feed-art-sub">Tus rutas y guardadas viven en el teléfono.</span>
          </div>
          <OfflineStack />
        </>
      ) : null}

      {variant === 'siguiente' ? (
        <>
          <div className="feed-art-copy feed-art-copy--top">
            <span className="feed-art-eyebrow">Lo que sigue</span>
            <strong className="feed-art-title">
              Esto apenas
              <br />
              empieza.
            </strong>
          </div>
          <RoadmapRows />
        </>
      ) : null}
    </div>
  );
}
