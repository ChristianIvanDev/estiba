import type { Motivo } from './core/acomodo';

export const fmt = (n: number, dec = 1) => n.toLocaleString('es-MX', { maximumFractionDigits: dec });
export const pct = (f: number) => `${(f * 100).toLocaleString('es-MX', { maximumFractionDigits: 1 })} %`;

export const MOTIVOS: Record<Motivo, string> = {
  puerta: 'no pasa por la puerta',
  grande: 'no cabe en el contenedor',
  pesada: 'pesa más que la carga útil',
  limite: 'pasa de 40 contenedores',
};
