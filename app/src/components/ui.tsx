import type { ReactNode } from 'react';
import type { VerificationStatus } from '../types';
import { VERIFICATION_LABEL } from '../lib/format';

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

export function StatusLine({ status }: { status: VerificationStatus }) {
  return (
    <span className={`status-line status-${status}`}>
      <span className="status-dot" aria-hidden="true" />
      {VERIFICATION_LABEL[status]}
    </span>
  );
}

export function InfoNote({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'warning' | 'success';
}) {
  return <p className={`info-note info-${tone}`}>{children}</p>;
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
