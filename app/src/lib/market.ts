import { formatNumber } from './format';

/** Las mismas claves que acepta la base. */
export const CATEGORIES: Record<string, string> = {
  vehiculos: 'Vehículos',
  inmuebles: 'Casas y rentas',
  electronica: 'Electrónica',
  hogar: 'Hogar',
  ropa: 'Ropa',
  herramientas: 'Herramientas',
  infantil: 'Niños y bebés',
  deportes: 'Deportes',
  comida: 'Comida',
  servicios: 'Servicios',
  otros: 'Otros',
};
export const CONDITIONS: Record<string, string> = {
  nuevo: 'Nuevo',
  como_nuevo: 'Usado, como nuevo',
  usado: 'Usado',
};
export const formatPrice = (price: number) => (price ? `$${formatNumber(price)}` : 'Gratis');
export const MAX_PHOTOS = 4;
