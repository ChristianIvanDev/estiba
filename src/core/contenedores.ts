/**
 * Contenedores secos estándar. Medidas internas, puerta, tara y carga útil tal como las publica
 * Ocean Network Express en https://www.one-line.com/en/container-information (consultado el
 * 18 de diciembre de 2026). Cada contenedor físico puede variar unos milímetros y unos kilos:
 * para un embarque real manda la placa CSC del contenedor que te asignen.
 *
 * Todo va en centímetros y kilos.
 */
export type TipoContenedor = '20' | '40' | '40hc';

export interface Contenedor {
  tipo: TipoContenedor;
  nombre: string;
  corto: string;
  /** Medidas internas. */
  largo: number;
  ancho: number;
  alto: number;
  /** Claro de la puerta: lo que no pase por aquí no entra, aunque quepa adentro. */
  puertaAncho: number;
  puertaAlto: number;
  tara: number;
  cargaUtil: number;
  /** Capacidad publicada, en m³. */
  capacidad: number;
}

export const CONTENEDORES: Record<TipoContenedor, Contenedor> = {
  '20': {
    tipo: '20',
    nombre: "Seco de 20'",
    corto: "20'",
    largo: 589.8,
    ancho: 235,
    alto: 239,
    puertaAncho: 234,
    puertaAlto: 228,
    tara: 2150,
    cargaUtil: 28330,
    capacidad: 33.1,
  },
  '40': {
    tipo: '40',
    nombre: "Seco de 40'",
    corto: "40'",
    largo: 1203.2,
    ancho: 235,
    alto: 239,
    puertaAncho: 234,
    puertaAlto: 228,
    tara: 3640,
    cargaUtil: 26840,
    capacidad: 67.6,
  },
  '40hc': {
    tipo: '40hc',
    nombre: "Seco de 40' High Cube",
    corto: "40' HC",
    largo: 1203.2,
    ancho: 235,
    alto: 269.5,
    puertaAncho: 234,
    puertaAlto: 258.5,
    tara: 3700,
    cargaUtil: 28800,
    capacidad: 76.2,
  },
};

export const FUENTE_CONTENEDORES = {
  nombre: 'Ocean Network Express, «Container Information»',
  url: 'https://www.one-line.com/en/container-information',
  consultado: '18 de diciembre de 2026',
};

export const esTipoContenedor = (v: unknown): v is TipoContenedor => v === '20' || v === '40' || v === '40hc';
