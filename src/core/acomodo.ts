/**
 * El acomodo: empaquetado 3D con puntos extremos.
 *
 * Ejes: x a lo largo del contenedor (0 es la pared del fondo, el largo es la puerta), y a lo
 * ancho (0 es la pared izquierda vista desde la puerta) y z hacia arriba.
 *
 * Cada pieza se pone en el punto libre más al fondo, más abajo y más a la izquierda donde quepa,
 * así la carga crece en paredes desde el fondo hacia la puerta, que es como se carga a mano o con
 * montacargas. Antes de aceptar un lugar se revisa que:
 *   - quede dentro del contenedor y no choque con nada;
 *   - pase por la puerta en esa posición;
 *   - si no va en el piso, que lo de abajo la sostenga (85 % de su base y el centro apoyado),
 *     que lo de abajo se pueda estibar y que nada de la columna pase el peso que aguanta encima;
 *   - que no se pase la carga útil del contenedor.
 * Se prueban varios órdenes y preferencias de giro y se queda el que mete más volumen; luego
 * se corre todo el bloque hacia el centro para que el peso quede lo más centrado posible.
 * Lo que no cabe pasa al siguiente contenedor.
 */
import type { Contenedor } from './contenedores';
import type { Pieza } from './carga';

export const EPS = 1e-6;
/** Fracción mínima de la base que debe quedar apoyada. */
export const SOPORTE_MIN = 0.85;
/** Para no ciclar sin fin con cargas absurdas. */
export const MAX_CONTENEDORES = 40;

export interface Colocada {
  /** Índice de la pieza en la lista de entrada. */
  pieza: number;
  renglon: number;
  n: number;
  x: number;
  y: number;
  z: number;
  /** Medidas ya giradas: l sobre x, a sobre y, h sobre z. */
  l: number;
  a: number;
  h: number;
  peso: number;
  /** Si quedó acostada o de lado (su alto ya no es el original). */
  volteada: boolean;
  /** Orden de carga, desde 1. */
  paso: number;
}

export interface CargaContenedor {
  colocadas: Colocada[];
  peso: number;
  /** cm³ ocupados. */
  volumen: number;
  /** Centro de gravedad de la carga. */
  cg: { x: number; y: number; z: number };
  /** Cuánto se recorrió el bloque desde el fondo para centrar el peso (cm). */
  holguraFondo: number;
  /** Largo que ocupa la carga, desde el fondo, ya recorrida. */
  hastaX: number;
}

export type Motivo = 'puerta' | 'grande' | 'pesada' | 'limite';

export interface SinLugar {
  pieza: number;
  renglon: number;
  n: number;
  motivo: Motivo;
}

export interface Resultado {
  cargas: CargaContenedor[];
  sinLugar: SinLugar[];
  totalPiezas: number;
}

type Dims = [number, number, number];

/** Las posiciones permitidas de una pieza que pasan por la puerta y caben adentro. */
export function orientaciones(p: Pieza, c: Contenedor): Dims[] {
  const { largo: L, ancho: A, alto: H } = p;
  const todas: Dims[] = p.voltear
    ? [
        [L, A, H],
        [A, L, H],
        [L, H, A],
        [H, L, A],
        [A, H, L],
        [H, A, L],
      ]
    : [
        [L, A, H],
        [A, L, H],
      ];
  const vistas = new Set<string>();
  return todas.filter(([l, a, h]) => {
    const k = `${l}|${a}|${h}`;
    if (vistas.has(k)) return false;
    vistas.add(k);
    return l <= c.largo + EPS && a <= Math.min(c.ancho, c.puertaAncho) + EPS && h <= Math.min(c.alto, c.puertaAlto) + EPS;
  });
}

/** Por qué una pieza no entra en ningún contenedor de este tipo, o null si sí puede. */
export function motivoImposible(p: Pieza, c: Contenedor): Motivo | null {
  if (p.peso > c.cargaUtil + EPS) return 'pesada';
  if (orientaciones(p, c).length) return null;
  // ¿Cabría adentro si no fuera por la puerta?
  const cabeAdentro = (p.voltear ? permutaciones(p) : ([[p.largo, p.ancho, p.alto], [p.ancho, p.largo, p.alto]] as Dims[])).some(
    ([l, a, h]) => l <= c.largo + EPS && a <= c.ancho + EPS && h <= c.alto + EPS,
  );
  return cabeAdentro ? 'puerta' : 'grande';
}

const permutaciones = (p: Pieza): Dims[] => {
  const { largo: L, ancho: A, alto: H } = p;
  return [
    [L, A, H],
    [A, L, H],
    [L, H, A],
    [H, L, A],
    [A, H, L],
    [H, A, L],
  ];
};

interface Caja {
  x: number;
  y: number;
  z: number;
  l: number;
  a: number;
  h: number;
  peso: number;
  estibable: boolean;
  maxEncima: number;
  /** Kilos que ya carga encima. */
  encima: number;
  /** A quién le pasa su peso, y qué fracción. */
  soportes: { i: number; f: number }[];
  pieza: number;
  volteada: boolean;
}

interface Punto {
  x: number;
  y: number;
  z: number;
}

const FRANJA = 50; // cm: rejilla a lo largo para revisar choques solo con lo cercano

const area2d = (ax: number, al: number, ay: number, aa: number, bx: number, bl: number, by: number, ba: number) => {
  const dx = Math.min(ax + al, bx + bl) - Math.max(ax, bx);
  const dy = Math.min(ay + aa, by + ba) - Math.max(ay, by);
  return dx > EPS && dy > EPS ? dx * dy : 0;
};

type Preferencia = 'derecha' | 'plana' | 'delgada';

/** Llena un contenedor con las piezas en el orden dado. Devuelve lo que entró. */
function llenar(lista: number[], todas: Pieza[], c: Contenedor, pref: Preferencia): { cajas: Caja[]; fuera: number[] } {
  const cajas: Caja[] = [];
  const franjas: number[][] = [];
  let puntos: Punto[] = [{ x: 0, y: 0, z: 0 }];
  const llaves = new Set<string>(['0|0|0']);
  let peso = 0;
  const fuera: number[] = [];

  const cercanas = (x: number, l: number) => {
    const out = new Set<number>();
    const a = Math.max(0, Math.floor(x / FRANJA));
    const b = Math.floor((x + l - EPS) / FRANJA);
    for (let k = a; k <= b; k++) for (const i of franjas[k] ?? []) out.add(i);
    return out;
  };

  const choca = (x: number, y: number, z: number, l: number, a: number, h: number) => {
    for (const i of cercanas(x, l)) {
      const b = cajas[i];
      if (x < b.x + b.l - EPS && x + l > b.x + EPS && y < b.y + b.a - EPS && y + a > b.y + EPS && z < b.z + b.h - EPS && z + h > b.z + EPS) return true;
    }
    return false;
  };

  /** Si la pieza se sostiene ahí, a quién carga y cuánto le suma a cada caja de la columna. */
  const apoyo = (x: number, y: number, z: number, l: number, a: number, kg: number): { soportes: { i: number; f: number }[]; extra: Map<number, number> } | null => {
    if (z < EPS) return { soportes: [], extra: new Map() };
    const debajo: { i: number; area: number }[] = [];
    let total = 0;
    let centro = false;
    const cx = x + l / 2;
    const cy = y + a / 2;
    for (const i of cercanas(x, l)) {
      const b = cajas[i];
      if (Math.abs(b.z + b.h - z) > EPS) continue;
      const ar = area2d(x, l, y, a, b.x, b.l, b.y, b.a);
      if (!ar) continue;
      if (!b.estibable) return null;
      debajo.push({ i, area: ar });
      total += ar;
      if (cx >= b.x - EPS && cx <= b.x + b.l + EPS && cy >= b.y - EPS && cy <= b.y + b.a + EPS) centro = true;
    }
    if (!centro || total < SOPORTE_MIN * l * a - EPS) return null;
    const soportes = debajo.map((d) => ({ i: d.i, f: d.area / total }));
    // El peso baja por la columna repartido según el área de apoyo
    const extra = new Map<number, number>();
    const bajar = (i: number, w: number) => {
      extra.set(i, (extra.get(i) ?? 0) + w);
      for (const s of cajas[i].soportes) bajar(s.i, w * s.f);
    };
    for (const s of soportes) bajar(s.i, kg * s.f);
    for (const [i, w] of extra) {
      const b = cajas[i];
      if (b.maxEncima > 0 && b.encima + w > b.maxEncima + EPS) return null;
    }
    return { soportes, extra };
  };

  /** Baja un punto hasta el piso o hasta la cara de arriba de lo que tenga debajo. */
  const proyectarAbajo = (p: Punto): Punto => {
    let z = 0;
    for (const i of cercanas(p.x, EPS * 2)) {
      const b = cajas[i];
      const top = b.z + b.h;
      if (top <= p.z + EPS && top > z && p.x >= b.x - EPS && p.x < b.x + b.l - EPS && p.y >= b.y - EPS && p.y < b.y + b.a - EPS) z = top;
    }
    return { x: p.x, y: p.y, z };
  };
  /** Corre un punto hacia la izquierda hasta la pared o la siguiente caja. */
  const proyectarIzq = (p: Punto): Punto => {
    let y = 0;
    for (const i of cercanas(p.x, EPS * 2)) {
      const b = cajas[i];
      const der = b.y + b.a;
      if (der <= p.y + EPS && der > y && p.x >= b.x - EPS && p.x < b.x + b.l - EPS && p.z >= b.z - EPS && p.z < b.z + b.h - EPS) y = der;
    }
    return { x: p.x, y, z: p.z };
  };

  const agregarPunto = (p: Punto) => {
    if (p.x >= c.largo - EPS || p.y >= c.ancho - EPS || p.z >= c.alto - EPS) return;
    const k = `${p.x.toFixed(2)}|${p.y.toFixed(2)}|${p.z.toFixed(2)}`;
    if (llaves.has(k)) return;
    llaves.add(k);
    puntos.push(p);
  };

  const ordenar = (ps: Punto[]) => ps.sort((a, b) => a.x - b.x || a.z - b.z || a.y - b.y);

  // Lugares donde ya falló una pieza de este mismo renglón: no vale la pena volver a probar
  let renglonActual = -1;
  let fallidos = new Set<Punto>();

  for (const idx of lista) {
    const p = todas[idx];
    if (p.renglon !== renglonActual) {
      renglonActual = p.renglon;
      fallidos = new Set();
    }
    if (peso + p.peso > c.cargaUtil + EPS) {
      fuera.push(idx);
      continue;
    }
    const opciones = orientaciones(p, c).map((d) => ({ d, volteada: Math.abs(d[2] - p.alto) > EPS }));
    opciones.sort((u, v) => {
      if (pref === 'derecha') return Number(u.volteada) - Number(v.volteada) || u.d[0] - v.d[0];
      if (pref === 'plana') return u.d[2] - v.d[2] || u.d[0] - v.d[0];
      return u.d[0] - v.d[0] || u.d[2] - v.d[2];
    });

    let elegido: { pt: Punto; d: Dims; volteada: boolean; soportes: { i: number; f: number }[]; extra: Map<number, number> } | null = null;
    for (const pt of puntos) {
      if (fallidos.has(pt)) continue;
      for (const o of opciones) {
        const [l, a, h] = o.d;
        if (pt.x + l > c.largo + EPS || pt.y + a > c.ancho + EPS || pt.z + h > c.alto + EPS) continue;
        if (choca(pt.x, pt.y, pt.z, l, a, h)) continue;
        const ap = apoyo(pt.x, pt.y, pt.z, l, a, p.peso);
        if (!ap) continue;
        elegido = { pt, d: o.d, volteada: o.volteada, ...ap };
        break;
      }
      if (elegido) break;
      fallidos.add(pt);
    }
    if (!elegido) {
      fuera.push(idx);
      continue;
    }

    const { pt, d } = elegido;
    const [l, a, h] = d;
    const i = cajas.length;
    cajas.push({
      x: pt.x,
      y: pt.y,
      z: pt.z,
      l,
      a,
      h,
      peso: p.peso,
      estibable: p.estibable,
      maxEncima: p.maxEncima,
      encima: 0,
      soportes: elegido.soportes,
      pieza: idx,
      volteada: elegido.volteada,
    });
    for (const [j, w] of elegido.extra) cajas[j].encima += w;
    peso += p.peso;
    for (let k = Math.floor(pt.x / FRANJA); k <= Math.floor((pt.x + l - EPS) / FRANJA); k++) (franjas[k] ??= []).push(i);

    // Una nueva cara de apoyo puede hacer útiles lugares que antes flotaban
    const tope = pt.z + h;
    for (const f of fallidos) if (Math.abs(f.z - tope) < EPS) fallidos.delete(f);

    // Fuera los puntos que quedaron dentro de la caja nueva
    puntos = puntos.filter((q) => !(q.x >= pt.x - EPS && q.x < pt.x + l - EPS && q.y >= pt.y - EPS && q.y < pt.y + a - EPS && q.z >= pt.z - EPS && q.z < pt.z + h - EPS));
    for (const q of [
      { x: pt.x + l, y: pt.y, z: pt.z },
      { x: pt.x, y: pt.y + a, z: pt.z },
      { x: pt.x, y: pt.y, z: pt.z + h },
    ]) {
      agregarPunto(q);
      agregarPunto(proyectarAbajo(q));
      agregarPunto(proyectarIzq(q));
      agregarPunto(proyectarIzq(proyectarAbajo(q)));
    }
    ordenar(puntos);
  }
  return { cajas, fuera };
}

type Orden = 'volumen' | 'base' | 'peso';

function ordenarPiezas(lista: number[], todas: Pieza[], orden: Orden): number[] {
  const llave = (p: Pieza) => (orden === 'volumen' ? p.largo * p.ancho * p.alto : orden === 'base' ? Math.max(p.largo * p.ancho, p.largo * p.alto, p.ancho * p.alto) : p.peso);
  // Lo que no se puede estibar va al final, para que quede arriba o junto a la puerta;
  // dentro de cada grupo, por la llave y luego por renglón para que las piezas iguales vayan juntas.
  return [...lista].sort((i, j) => {
    const a = todas[i];
    const b = todas[j];
    return Number(!a.estibable) - Number(!b.estibable) || llave(b) - llave(a) || b.peso - a.peso || a.renglon - b.renglon || a.n - b.n;
  });
}

/** Orden en que se meten las piezas: del fondo a la puerta, de abajo hacia arriba, y nunca antes que lo que la sostiene. */
export function ordenDeCarga(cajas: { x: number; y: number; z: number; soportes: { i: number }[] }[]): number[] {
  const pendientes = cajas.map((_, i) => i).sort((i, j) => cajas[i].x - cajas[j].x || cajas[i].z - cajas[j].z || cajas[i].y - cajas[j].y);
  const puesto = new Array<boolean>(cajas.length).fill(false);
  const orden: number[] = [];
  while (pendientes.length) {
    const k = pendientes.findIndex((i) => cajas[i].soportes.every((s) => puesto[s.i]));
    const i = pendientes.splice(k === -1 ? 0 : k, 1)[0];
    puesto[i] = true;
    orden.push(i);
  }
  return orden;
}

function armarCarga(cajas: Caja[], todas: Pieza[], c: Contenedor): CargaContenedor {
  let peso = 0;
  let volumen = 0;
  let mx = 0;
  let my = 0;
  let mz = 0;
  let maxX = 0;
  let minY = Infinity;
  let maxY = 0;
  for (const b of cajas) {
    peso += b.peso;
    volumen += b.l * b.a * b.h;
    mx += b.peso * (b.x + b.l / 2);
    my += b.peso * (b.y + b.a / 2);
    mz += b.peso * (b.z + b.h / 2);
    maxX = Math.max(maxX, b.x + b.l);
    minY = Math.min(minY, b.y);
    maxY = Math.max(maxY, b.y + b.a);
  }
  const cg = peso > 0 ? { x: mx / peso, y: my / peso, z: mz / peso } : { x: 0, y: 0, z: 0 };
  // Correr el bloque hacia la puerta lo que haga falta para centrar el peso (sin sacarlo)
  const dx = peso > 0 ? Math.min(Math.max(0, c.largo / 2 - cg.x), Math.max(0, c.largo - maxX)) : 0;
  const dy = peso > 0 && cajas.length ? Math.min(Math.max(-minY, c.ancho / 2 - cg.y), Math.max(0, c.ancho - maxY)) : 0;
  const orden = ordenDeCarga(cajas);
  const colocadas: Colocada[] = orden.map((i, k) => {
    const b = cajas[i];
    const p = todas[b.pieza];
    return {
      pieza: b.pieza,
      renglon: p.renglon,
      n: p.n,
      x: b.x + dx,
      y: b.y + dy,
      z: b.z,
      l: b.l,
      a: b.a,
      h: b.h,
      peso: b.peso,
      volteada: b.volteada,
      paso: k + 1,
    };
  });
  return {
    colocadas,
    peso,
    volumen,
    cg: { x: cg.x + dx, y: cg.y + dy, z: cg.z },
    holguraFondo: dx,
    hastaX: maxX + dx,
  };
}

const ESTRATEGIAS: { orden: Orden; pref: Preferencia }[] = [
  { orden: 'volumen', pref: 'derecha' },
  { orden: 'base', pref: 'derecha' },
  { orden: 'volumen', pref: 'plana' },
  { orden: 'peso', pref: 'derecha' },
  { orden: 'base', pref: 'delgada' },
];

/** Acomoda todas las piezas en tantos contenedores del tipo elegido como hagan falta. */
export function acomodar(todas: Pieza[], c: Contenedor): Resultado {
  const sinLugar: SinLugar[] = [];
  let pendientes: number[] = [];
  todas.forEach((p, i) => {
    const m = motivoImposible(p, c);
    if (m) sinLugar.push({ pieza: i, renglon: p.renglon, n: p.n, motivo: m });
    else pendientes.push(i);
  });

  const cargas: CargaContenedor[] = [];
  while (pendientes.length && cargas.length < MAX_CONTENEDORES) {
    const pruebas = ESTRATEGIAS.map((e) => {
      const r = llenar(ordenarPiezas(pendientes, todas, e.orden), todas, c, e.pref);
      const carga = armarCarga(r.cajas, todas, c);
      return { ...r, carga, desvio: Math.abs(carga.cg.x - c.largo / 2) };
    });
    // Gana la que mete más volumen; entre las que casi empatan (0.5 %), la de peso más centrado
    const maxVol = Math.max(...pruebas.map((p) => p.carga.volumen));
    const mejor = pruebas
      .filter((p) => p.carga.volumen >= maxVol * 0.995 - EPS)
      .sort((a, b) => b.cajas.length - a.cajas.length || a.desvio - b.desvio || b.carga.peso - a.carga.peso)[0];
    if (!mejor || !mejor.cajas.length) break; // nada entra: no debería pasar tras el filtro
    cargas.push(mejor.carga);
    pendientes = mejor.fuera.sort((a, b) => a - b);
  }
  for (const i of pendientes) sinLugar.push({ pieza: i, renglon: todas[i].renglon, n: todas[i].n, motivo: 'limite' });
  return { cargas, sinLugar, totalPiezas: todas.length };
}
