import { describe, expect, it } from 'vitest';
import { leerCsv, escribirCsv } from './csv';
import { codificar, decodificar } from './enlace';
import { EJEMPLOS } from './ejemplos';
import { CONTENEDORES } from './contenedores';
import { piezas } from './carga';
import { acomodar } from './acomodo';
import { revisar } from './revisar';

describe('CSV', () => {
  it('lee punto y coma, decimales con coma, acentos y sí/no', () => {
    const { renglones, avisos } = leerCsv('Nombre;Tipo;Largo (cm);Ancho;Alto;Peso;Cantidad;Voltear;Estibable;Peso máx encima\nCaja grande;caja;60,5;40;40;12,5;3;sí;no;0\n');
    expect(avisos).toEqual([]);
    expect(renglones[0]).toMatchObject({ nombre: 'Caja grande', largo: 60.5, peso: 12.5, cantidad: 3, voltear: true, estibable: false });
  });

  it('omite renglones con medidas malas y avisa', () => {
    const { renglones, avisos } = leerCsv('largo,ancho,alto\n10,10,10\nx,10,10\n');
    expect(renglones).toHaveLength(1);
    expect(avisos[0]).toMatch(/Renglón 3/);
  });

  it('ida y vuelta, y sin fórmulas para Excel', () => {
    const rs = EJEMPLOS[0].renglones.map((r, i) => (i === 0 ? { ...r, nombre: '=HYPERLINK("x")' } : r));
    const texto = escribirCsv(rs);
    expect(texto).toContain(`"'=HYPERLINK(""x"")"`);
    const vuelta = leerCsv(texto).renglones;
    expect(vuelta.slice(1).map(({ id: _, ...r }) => r)).toEqual(rs.slice(1).map(({ id: _, ...r }) => r));
  });
});

describe('enlace', () => {
  it('ida y vuelta', async () => {
    const e = { contenedor: '40' as const, renglones: EJEMPLOS[1].renglones };
    const t = await codificar(e);
    expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
    const d = await decodificar(t);
    expect(d?.contenedor).toBe('40');
    expect(d?.renglones.map(({ id: _, ...r }) => r)).toEqual(e.renglones.map(({ id: _, ...r }) => r));
  });

  it('rechaza basura sin lanzar', async () => {
    expect(await decodificar('hola')).toBeNull();
    expect(await decodificar('<script>')).toBeNull();
    expect(await decodificar('')).toBeNull();
  });
});

describe('ejemplos', () => {
  it.each(EJEMPLOS)('$titulo se acomoda sin problemas', (ej) => {
    const c = CONTENEDORES[ej.contenedor];
    const ps = piezas(ej.renglones);
    const res = acomodar(ps, c);
    expect(res.sinLugar).toEqual([]);
    for (const carga of res.cargas) expect(revisar(carga, c, ps)).toEqual([]);
  });
});
