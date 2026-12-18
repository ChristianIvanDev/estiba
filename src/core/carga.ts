/** Lo que el usuario captura: un renglón por tipo de bulto. Medidas en cm, pesos en kg. */
export type TipoBulto = 'caja' | 'tarima';

export interface Renglon {
  id: string;
  nombre: string;
  tipo: TipoBulto;
  largo: number;
  ancho: number;
  alto: number;
  /** Peso de cada pieza. */
  peso: number;
  cantidad: number;
  /** Si se puede acostar o poner de lado. Girar sobre su base siempre se puede. */
  voltear: boolean;
  /** Si se le puede poner algo encima. */
  estibable: boolean;
  /** Cuánto aguanta encima cada pieza, en kg. 0 = sin límite (solo cuenta si es estibable). */
  maxEncima: number;
}

export const LIMITES = {
  medida: 1300, // cm: más largo que un 40' no tiene caso
  peso: 30000,
  cantidad: 2000,
  renglones: 60,
  nombre: 40,
};

/** Paleta para distinguir renglones en la vista 3D y en la hoja. */
export const COLORES = ['#d9733b', '#3f7cc4', '#4d9a62', '#c2a13a', '#8b5fbf', '#c2496b', '#3aa3a3', '#7a8794', '#a8693e', '#5b6fd6'];

export const colorDe = (i: number) => COLORES[i % COLORES.length];

let contador = 0;
export const nuevoId = () => `r${Date.now().toString(36)}${(contador++).toString(36)}`;

export function renglonVacio(tipo: TipoBulto = 'caja'): Renglon {
  return tipo === 'tarima'
    ? { id: nuevoId(), nombre: 'Tarima', tipo, largo: 120, ancho: 100, alto: 150, peso: 600, cantidad: 10, voltear: false, estibable: true, maxEncima: 800 }
    : { id: nuevoId(), nombre: 'Caja', tipo, largo: 60, ancho: 40, alto: 40, peso: 15, cantidad: 20, voltear: true, estibable: true, maxEncima: 0 };
}

const num = (v: unknown, min: number, max: number, def: number) => {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, Math.round(n * 10) / 10));
};

/** Deja un renglón dentro de rangos sensatos, venga de donde venga (URL, CSV, formulario). */
export function limpiarRenglon(r: Partial<Renglon>): Renglon {
  const tipo: TipoBulto = r.tipo === 'tarima' ? 'tarima' : 'caja';
  return {
    id: typeof r.id === 'string' && r.id ? r.id.slice(0, 24) : nuevoId(),
    nombre: (typeof r.nombre === 'string' ? r.nombre : '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, LIMITES.nombre) || (tipo === 'tarima' ? 'Tarima' : 'Caja'),
    tipo,
    largo: num(r.largo, 1, LIMITES.medida, 50),
    ancho: num(r.ancho, 1, LIMITES.medida, 50),
    alto: num(r.alto, 1, LIMITES.medida, 50),
    peso: num(r.peso, 0, LIMITES.peso, 0),
    cantidad: Math.round(num(r.cantidad, 0, LIMITES.cantidad, 1)),
    voltear: Boolean(r.voltear),
    estibable: r.estibable !== false,
    maxEncima: num(r.maxEncima, 0, 100000, 0),
  };
}

/** Cada pieza suelta, lista para acomodarse. */
export interface Pieza {
  /** Índice del renglón del que sale. */
  renglon: number;
  /** Número de pieza dentro del renglón, desde 1. */
  n: number;
  largo: number;
  ancho: number;
  alto: number;
  peso: number;
  voltear: boolean;
  estibable: boolean;
  maxEncima: number;
}

export function piezas(renglones: Renglon[]): Pieza[] {
  const out: Pieza[] = [];
  renglones.forEach((r, i) => {
    for (let n = 1; n <= r.cantidad; n++) {
      out.push({ renglon: i, n, largo: r.largo, ancho: r.ancho, alto: r.alto, peso: r.peso, voltear: r.voltear, estibable: r.estibable, maxEncima: r.maxEncima });
    }
  });
  return out;
}

export const volumen = (r: { largo: number; ancho: number; alto: number }) => r.largo * r.ancho * r.alto;
