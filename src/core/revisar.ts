/**
 * Revisión independiente de un acomodo: no usa nada del algoritmo, solo las cajas ya puestas.
 * La usan las pruebas y la app (si algo saliera mal, se avisa en vez de mostrar un plan inseguro).
 */
import type { Contenedor } from './contenedores';
import type { Pieza } from './carga';
import { EPS, SOPORTE_MIN, type CargaContenedor, type Colocada } from './acomodo';

const traslapa = (a: Colocada, b: Colocada) =>
  a.x < b.x + b.l - EPS && a.x + a.l > b.x + EPS && a.y < b.y + b.a - EPS && a.y + a.a > b.y + EPS && a.z < b.z + b.h - EPS && a.z + a.h > b.z + EPS;

const area = (a: Colocada, b: Colocada) => {
  const dx = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x);
  const dy = Math.min(a.y + a.a, b.y + b.a) - Math.max(a.y, b.y);
  return dx > EPS && dy > EPS ? dx * dy : 0;
};

/** Lo que tiene justo debajo cada caja, con el área de contacto. */
function apoyos(cs: Colocada[]) {
  return cs.map((c) => cs.map((d, j) => ({ j, area: Math.abs(d.z + d.h - c.z) < EPS ? area(c, d) : 0 })).filter((s) => s.area > 0));
}

/** Kilos que carga encima cada caja, bajando el peso por las columnas. */
export function pesoEncima(cs: Colocada[]): number[] {
  const ap = apoyos(cs);
  const encima = new Array<number>(cs.length).fill(0);
  // De arriba hacia abajo: así cada caja ya recibió todo antes de repartirlo
  const orden = cs.map((_, i) => i).sort((i, j) => cs[j].z - cs[i].z);
  const baja = new Array<number>(cs.length).fill(0);
  for (const i of orden) {
    const total = cs[i].peso + baja[i];
    const suma = ap[i].reduce((s, a) => s + a.area, 0);
    for (const a of ap[i]) {
      const w = (total * a.area) / suma;
      encima[a.j] += w;
      baja[a.j] += w;
    }
  }
  return encima;
}

export function revisar(carga: CargaContenedor, c: Contenedor, todas: Pieza[]): string[] {
  const cs = carga.colocadas;
  const problemas: string[] = [];
  let peso = 0;
  cs.forEach((b, i) => {
    peso += b.peso;
    if (b.x < -EPS || b.y < -EPS || b.z < -EPS || b.x + b.l > c.largo + EPS || b.y + b.a > c.ancho + EPS || b.z + b.h > c.alto + EPS) problemas.push(`La pieza ${i} se sale del contenedor`);
    if (b.a > c.puertaAncho + EPS || b.h > c.puertaAlto + EPS) problemas.push(`La pieza ${i} no pasa por la puerta`);
    const p = todas[b.pieza];
    const dims = [p.largo, p.ancho, p.alto].sort((u, v) => u - v).join();
    if ([b.l, b.a, b.h].sort((u, v) => u - v).join() !== dims) problemas.push(`La pieza ${i} cambió de medidas`);
    if (!p.voltear && Math.abs(b.h - p.alto) > EPS) problemas.push(`La pieza ${i} se volteó y no se podía`);
    for (let j = i + 1; j < cs.length; j++) if (traslapa(b, cs[j])) problemas.push(`Las piezas ${i} y ${j} se enciman`);
  });
  if (peso > c.cargaUtil + EPS) problemas.push(`Se pasa de la carga útil: ${peso} kg`);

  const ap = apoyos(cs);
  cs.forEach((b, i) => {
    if (b.z < EPS) return;
    const suma = ap[i].reduce((s, a) => s + a.area, 0);
    if (suma < SOPORTE_MIN * b.l * b.a - EPS) problemas.push(`La pieza ${i} no está bien apoyada`);
    for (const a of ap[i]) if (!todas[cs[a.j].pieza].estibable) problemas.push(`La pieza ${i} va encima de una que no se estiba`);
    if (ap[i].some((a) => cs[a.j].paso > b.paso)) problemas.push(`La pieza ${i} se carga antes que lo que la sostiene`);
  });
  pesoEncima(cs).forEach((w, i) => {
    const max = todas[cs[i].pieza].maxEncima;
    if (max > 0 && w > max + 1e-3) problemas.push(`La pieza ${i} carga ${w.toFixed(1)} kg y aguanta ${max}`);
  });
  return problemas;
}
