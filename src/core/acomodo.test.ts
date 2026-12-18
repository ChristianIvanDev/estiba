import { describe, expect, it } from 'vitest';
import { CONTENEDORES } from './contenedores';
import { limpiarRenglon, piezas, type Renglon } from './carga';
import { acomodar, orientaciones } from './acomodo';
import { revisar, pesoEncima } from './revisar';

const r = (x: Partial<Renglon>) => limpiarRenglon(x);

const sinProblemas = (rs: Renglon[], tipo: keyof typeof CONTENEDORES) => {
  const c = CONTENEDORES[tipo];
  const ps = piezas(rs);
  const res = acomodar(ps, c);
  for (const carga of res.cargas) expect(revisar(carga, c, ps)).toEqual([]);
  return res;
};

describe('acomodo', () => {
  it('mete cajas iguales sin traslapes y dentro del contenedor', () => {
    const res = sinProblemas([r({ largo: 60, ancho: 40, alto: 40, peso: 15, cantidad: 250, voltear: true })], '20');
    expect(res.cargas).toHaveLength(1);
    expect(res.cargas[0].colocadas).toHaveLength(250);
  });

  it('respeta la carga útil y pide más contenedores', () => {
    const res = sinProblemas([r({ largo: 50, ancho: 50, alto: 50, peso: 1000, cantidad: 40, voltear: false })], '20');
    for (const c of res.cargas) expect(c.peso).toBeLessThanOrEqual(CONTENEDORES['20'].cargaUtil);
    expect(res.cargas.length).toBe(2);
    expect(res.cargas.reduce((s, c) => s + c.colocadas.length, 0)).toBe(40);
  });

  it('no pone nada encima de lo que no se estiba', () => {
    const res = sinProblemas([r({ tipo: 'tarima', largo: 120, ancho: 100, alto: 100, peso: 300, cantidad: 30, estibable: false })], '40');
    for (const b of res.cargas.flatMap((c) => c.colocadas)) expect(b.z).toBe(0);
  });

  it('respeta el peso máximo encima', () => {
    const rs = [r({ tipo: 'tarima', largo: 120, ancho: 100, alto: 70, peso: 500, cantidad: 24, voltear: false, maxEncima: 600 })];
    const res = sinProblemas(rs, '40hc');
    const ps = piezas(rs);
    for (const c of res.cargas) pesoEncima(c.colocadas).forEach((w) => expect(w).toBeLessThanOrEqual(600 + 1e-3));
    expect(res.cargas.flatMap((c) => c.colocadas).length + res.sinLugar.length).toBe(ps.length);
  });

  it('no voltea lo que no se puede voltear y revisa la puerta', () => {
    const p = piezas([r({ largo: 100, ancho: 100, alto: 235, voltear: false, cantidad: 1 })])[0];
    expect(orientaciones(p, CONTENEDORES['20'])).toHaveLength(0);
    const res = acomodar([p], CONTENEDORES['20']);
    expect(res.sinLugar[0].motivo).toBe('puerta');
    expect(acomodar([p], CONTENEDORES['40hc']).cargas).toHaveLength(1);
  });

  it('mezcla de cajas y tarimas sin problemas y con el peso centrado', () => {
    const rs = [
      r({ tipo: 'tarima', largo: 120, ancho: 100, alto: 140, peso: 700, cantidad: 8, maxEncima: 400 }),
      r({ largo: 80, ancho: 60, alto: 50, peso: 40, cantidad: 40, voltear: true }),
      r({ largo: 45, ancho: 35, alto: 30, peso: 12, cantidad: 80, voltear: true, estibable: false }),
    ];
    const res = sinProblemas(rs, '20');
    const c = res.cargas[0];
    expect(Math.abs(c.cg.x - CONTENEDORES['20'].largo / 2)).toBeLessThan(CONTENEDORES['20'].largo * 0.2);
  });
});
