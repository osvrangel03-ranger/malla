import type { ReactNode } from 'react';
import { hrefFor } from '../lib/router';

export function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-header">
      <h2>{title}</h2>
      {action}
    </div>
  );
}

export function LoadingBlock({ lines = 3 }: { lines?: number }) {
  return (
    <div className="loading-block" aria-label="Cargando" role="status">
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} className="skeleton-line" style={{ width: `${86 - index * 14}%` }} />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state-box" role="alert">
      <h2>No cargó</h2>
      <p>{message}</p>
      {onRetry ? (
        <button type="button" className="button button-primary" onClick={onRetry}>
          Reintentar
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="state-box">
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function Missing() {
  return (
    <div className="view boot-view">
      <h1>Esto ya no está.</h1>
      <p className="muted">Puede que el enlace esté viejo.</p>
      <a className="button button-primary" href={hrefFor({ name: 'explore' })}>
        Ir a Explorar
      </a>
    </div>
  );
}
