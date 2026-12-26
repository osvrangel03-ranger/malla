import type { StopKind, VerificationStatus } from '../types';

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const kmFormatter = new Intl.NumberFormat('es-MX', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

const numberFormatter = new Intl.NumberFormat('es-MX');

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatKm(meters: number): string {
  return `${kmFormatter.format(meters / 1000)} km`;
}

export function formatMeters(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return formatKm(meters);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Sin fecha';
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return dateFormatter.format(date);
}

export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  unverified: 'Sin verificar',
  partial: 'Parcial',
  verified: 'Verificada',
  outdated: 'Desactualizada',
};

export const KIND_LABEL: Record<StopKind, string> = {
  corner: 'Esquina',
  landmark: 'Referencia',
  formal: 'Parada',
  terminal: 'Base',
};
