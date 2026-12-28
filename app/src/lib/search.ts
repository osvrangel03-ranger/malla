import { normalizeText } from './format';

// Buscador que perdona errores. Compara cómo suenan las palabras ("vodega aurera" es
// "Bodega Aurrera"), acepta sinónimos y hasta una o dos letras mal. El servidor usa las mismas
// reglas en private.sound y private.score.

/** Palabras que la gente usa para lo mismo. */
const SAME = [
  'camion micro microbus combi autobus bus ruta transporte colectivo pesero',
  'carro coche auto automovil vehiculo camioneta',
  'moto motocicleta motoneta',
  'bici bicicleta',
  'casa vivienda hogar',
  'renta rento alquiler',
  'departamento depa depto',
  'terreno lote',
  'celular cel telefono smartphone movil',
  'computadora compu laptop pc',
  'tele television pantalla tv',
  'refrigerador refri',
  'aire clima minisplit',
  'comida alimentos antojitos restaurante cocina fonda',
  'taco taqueria',
  'torta lonche loncheria',
  'marisco mariscos cocteleria jaiba camaron ceviche',
  'cafe cafeteria',
  'pan panaderia pasteleria pastel',
  'pizza pizzeria',
  'hamburguesa burger',
  'cerveza chela deposito',
  'super supermercado autoservicio',
  'tienda abarrotes tiendita miscelanea',
  'farmacia botica medicinas',
  'doctor medico consultorio clinica',
  'hospital clinica sanatorio',
  'dentista dental odontologia',
  'escuela colegio primaria secundaria prepa',
  'prepa preparatoria bachillerato cbtis cetis cobat conalep',
  'universidad uni uat facultad tecnologico',
  'kinder jardin preescolar',
  'iglesia templo parroquia capilla catedral',
  'plaza centro comercial mall',
  'cine cinepolis cinemex',
  'gasolinera gasolina pemex',
  'banco cajero',
  'gimnasio gym',
  'parque jardin area',
  'playa miramar',
  'mecanico taller',
  'estetica peluqueria barberia salon',
  'perro mascota cachorro veterinaria',
  'futbol fut cancha',
  'fiesta evento salon',
  'trabajo empleo vacante chamba',
  'ropa vestido playera blusa',
  'zapato tenis calzado',
  'mueble sala comedor',
  'nino bebe infantil',
  'avenida av ave',
  'boulevard blvd bulevar',
  'carretera carr',
  'colonia col fraccionamiento fracc',
  'calle c',
  'hotel motel hospedaje',
  'aeropuerto avion',
  'central terminal',
].map((line) => line.split(' '));

/** Nombres de varias palabras que se dicen de otra forma. */
const PHRASES: [RegExp, string][] = [
  [/\bseguro social\b/g, 'imss'],
  [/\bcentral de (autobuses|camiones)\b/g, 'central autobuses'],
  [/\bcodigo postal\b|\bc\.? ?p\.? ?(?=\d{5}\b)/g, ''],
  [/\btec de monterrey\b/g, 'tecnologico monterrey'],
];

const FILLER = new Set(
  'a al de del el la los las un una unos unas y o en por para con que mi donde esta hay busco quiero necesito cerca'.split(' '),
);

/** Cómo suena un texto. Si cambia aquí, cambia también private.sound. */
export function sound(text: string): string {
  return normalizeText(text)
    .replace(/[^a-z0-9|]+/g, ' ')
    .replace(/x/g, 'j')
    .replace(/ch/g, 'x')
    .replace(/h/g, '')
    .replace(/qu/g, 'k')
    .replace(/c(?=[ei])/g, 's')
    .replace(/c/g, 'k')
    .replace(/z/g, 's')
    .replace(/v/g, 'b')
    .replace(/ll/g, 'y')
    .replace(/g(?=[ei])/g, 'j')
    .replace(/gu(?=[ei])/g, 'g')
    .replace(/([a-z])\1+/g, '$1')
    .trim();
}

const singular = (word: string) => (word.length > 3 ? word.replace(/s$/, '') : word);
const synonyms = new Map<string, Set<string>>();
for (const group of SAME) {
  for (const word of group) {
    const key = singular(sound(word));
    const known = synonyms.get(key) ?? new Set<string>();
    for (const other of group) if (other !== word) known.add(other);
    synonyms.set(key, known);
  }
}

/** "tacos en el centro" -> "tacos|taqueria centro|...": lo que entienden matcher y el servidor. */
export function expand(query: string): string {
  let text = normalizeText(query);
  for (const [phrase, other] of PHRASES) text = text.replace(phrase, other);
  const words = text.split(/[^a-z0-9]+/).filter(Boolean);
  const useful = words.filter((word) => !FILLER.has(word));
  return (useful.length ? useful : words)
    .slice(0, 8)
    .map((word) => [word, ...(synonyms.get(singular(sound(word))) ?? [])].slice(0, 12).join('|'))
    .join(' ');
}

export type Doc = { heard: string; words: string[]; glued: string };
export function toDoc(text: string): Doc {
  const heard = sound(text);
  return { heard: ` ${heard} `, words: heard.split(' '), glued: heard.replace(/ /g, '') };
}

/** Cuántas letras hay que cambiar para ir de una palabra a otra. */
function steps(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length]!;
}
const sorted = (word: string) => [...word].sort().join('');

function wordScore(word: string, { heard, words, glued }: Doc, fuzzy: boolean): number {
  const size = word.length;
  if (heard.includes(` ${word} `)) return 1;
  if (size >= 2 && heard.includes(` ${word}`)) return 0.9;
  if (size >= 4 && heard.includes(word)) return 0.6;
  if (size >= 6 && glued.includes(word)) return 0.6;
  if (!fuzzy || size < 4 || size > 30 || /\d/.test(word)) return 0;
  const slack = size >= 8 ? 2 : 1;
  for (const full of words) {
    const item = size >= 5 && full.length > size + slack ? full.slice(0, size) : full;
    if (Math.abs(item.length - size) > slack) continue;
    const errors = steps(item, word);
    // Dos letras cambiadas de lugar cuentan como un solo error.
    if (errors <= slack || (errors === 2 && item.length === size && sorted(item) === sorted(word))) {
      return 0.5;
    }
  }
  return 0;
}

/** Prepara una búsqueda ya pasada por `expand`. Lo que regresa califica de 0 a 1. */
export function matcher(expanded: string): (doc: Doc) => number {
  const asked = expanded
    .split(' ')
    .filter(Boolean)
    .map((word) => word.split('|').map(sound).filter(Boolean));
  const allowed = asked.length >= 3 ? 1 : 0;
  return (doc) => {
    let total = 0;
    let missing = 0;
    for (const options of asked) {
      let best = 0;
      for (let index = 0; index < options.length && best < 1; index += 1) {
        const value = wordScore(options[index]!, doc, index === 0) * (index === 0 ? 1 : 0.8);
        if (value > best) best = value;
      }
      if (best === 0 && (missing += 1) > allowed) return 0;
      total += best;
    }
    return asked.length ? total / asked.length : 0;
  };
}
