// Paleta pensada para fondo claro. Colores apagados, como tinta de mapa,
// no neón. El orden importa: las primeras rutas reciben los tonos más distintos.
const PALETTE = [
  '#16645c',
  '#c94427',
  '#2f527d',
  '#7a5a1d',
  '#6b4a78',
  '#3f5a2c',
  '#8a3a3a',
  '#2d6b86',
  '#9a5b2e',
  '#4f4a7a',
  '#5c6b2a',
  '#8c4a62',
];

export function routeColor(route: { id: string; color: string | null }): string {
  if (route.color && /^#[0-9a-f]{6}$/i.test(route.color)) return route.color;
  let hash = 0;
  for (let index = 0; index < route.id.length; index += 1) {
    hash = (hash * 31 + route.id.charCodeAt(index)) | 0;
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export function tint(hex: string, alpha: number): string {
  const value = hex.replace('#', '');
  if (value.length !== 6) return `rgba(22, 100, 92, ${alpha})`;
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}
