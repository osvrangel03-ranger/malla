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

/** 8331234567 -> 833 123 4567 */
export const formatPhone = (phone: string) => phone.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3');

/** Se queda con los 10 dígitos, aunque lo peguen con lada, espacios o guiones. */
export const cleanPhone = (text: string) => text.replace(/\D/g, '').replace(/^52(?=\d{10})/, '').slice(0, 10);

/** "hace 5 min", "hace 3 h" y, después de una semana, la fecha. */
export function formatAgo(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'ahora';
  if (minutes < 60) return `hace ${minutes} min`;
  if (minutes < 1440) return `hace ${Math.floor(minutes / 60)} h`;
  if (minutes < 10_080) return `hace ${Math.floor(minutes / 1440)} d`;
  return dateFormatter.format(new Date(iso));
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
