/** Cargas de ejemplo. Las empresas, productos y cantidades son inventados. */
import type { TipoContenedor } from './contenedores';
import { limpiarRenglon, type Renglon } from './carga';

export interface Ejemplo {
  id: string;
  titulo: string;
  detalle: string;
  contenedor: TipoContenedor;
  renglones: Renglon[];
}

const r = (x: Partial<Renglon>) => limpiarRenglon(x);

export const EJEMPLOS: Ejemplo[] = [
  {
    id: 'muebles',
    titulo: 'Muebles de oficina',
    detalle: "Mudanza de una oficina en cajas de cartón, en un 20'",
    contenedor: '20',
    renglones: [
      r({ id: 'm1', nombre: 'Escritorio desarmado', largo: 150, ancho: 75, alto: 18, peso: 42, cantidad: 24, voltear: false, estibable: true, maxEncima: 300 }),
      r({ id: 'm2', nombre: 'Archivero metálico', largo: 62, ancho: 47, alto: 132, peso: 55, cantidad: 12, voltear: false, estibable: true, maxEncima: 120 }),
      r({ id: 'm3', nombre: 'Silla ejecutiva', largo: 70, ancho: 65, alto: 60, peso: 16, cantidad: 30, voltear: false, estibable: true, maxEncima: 40 }),
      r({ id: 'm4', nombre: 'Caja de papelería', largo: 50, ancho: 35, alto: 30, peso: 18, cantidad: 60, voltear: true, estibable: true, maxEncima: 0 }),
      r({ id: 'm5', nombre: 'Monitor', largo: 75, ancho: 18, alto: 50, peso: 8, cantidad: 16, voltear: false, estibable: false }),
    ],
  },
  {
    id: 'tequila',
    titulo: 'Tequila en tarimas',
    detalle: "Destilería Agave Alto: tarimas a dos niveles en un 40'",
    contenedor: '40',
    renglones: [
      r({ id: 't1', nombre: 'Tarima de tequila blanco', tipo: 'tarima', largo: 120, ancho: 100, alto: 112, peso: 780, cantidad: 20, voltear: false, estibable: true, maxEncima: 800 }),
      r({ id: 't2', nombre: 'Tarima de reposado', tipo: 'tarima', largo: 120, ancho: 100, alto: 112, peso: 760, cantidad: 10, voltear: false, estibable: true, maxEncima: 800 }),
      r({ id: 't3', nombre: 'Material promocional', largo: 60, ancho: 40, alto: 45, peso: 9, cantidad: 30, voltear: true, estibable: false }),
    ],
  },
  {
    id: 'refacciones',
    titulo: 'Refacciones pesadas',
    detalle: "Refaccionaria del Bajío: el peso manda antes que el volumen, en 40' HC",
    contenedor: '40hc',
    renglones: [
      r({ id: 'p1', nombre: 'Caja de madera con monoblock', tipo: 'tarima', largo: 120, ancho: 80, alto: 95, peso: 1150, cantidad: 30, voltear: false, estibable: true, maxEncima: 1200 }),
      r({ id: 'p2', nombre: 'Caja de balatas', largo: 40, ancho: 30, alto: 25, peso: 22, cantidad: 220, voltear: true, estibable: true, maxEncima: 0 }),
      r({ id: 'p3', nombre: 'Parabrisas embalado', largo: 160, ancho: 20, alto: 100, peso: 30, cantidad: 16, voltear: false, estibable: false }),
    ],
  },
];
