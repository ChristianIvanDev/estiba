/**
 * El plan cabe en el enlace: la carga se guarda compacta, comprimida y en base64url después del #.
 * Lo que va después del # nunca se manda al servidor, así que compartir el enlace no sube nada.
 */
import { esTipoContenedor, type TipoContenedor } from './contenedores';
import { LIMITES, limpiarRenglon, type Renglon } from './carga';

export interface Estado {
  contenedor: TipoContenedor;
  renglones: Renglon[];
}

const VERSION = 1;
/** Para que un enlace enorme o malicioso no se coma la memoria al descomprimir. */
const MAX_BYTES = 200_000;

type Fila = [string, number, number, number, number, number, number, number, number];

const aFila = (r: Renglon): Fila => [r.nombre, r.tipo === 'tarima' ? 1 : 0, r.largo, r.ancho, r.alto, r.peso, r.cantidad, (r.voltear ? 1 : 0) | (r.estibable ? 2 : 0), r.maxEncima];

const deFila = (f: unknown): Renglon | null => {
  if (!Array.isArray(f) || f.length < 9) return null;
  const banderas = Number(f[7]) | 0;
  return limpiarRenglon({
    nombre: String(f[0] ?? ''),
    tipo: f[1] === 1 ? 'tarima' : 'caja',
    largo: Number(f[2]),
    ancho: Number(f[3]),
    alto: Number(f[4]),
    peso: Number(f[5]),
    cantidad: Number(f[6]),
    voltear: (banderas & 1) === 1,
    estibable: (banderas & 2) === 2,
    maxEncima: Number(f[8]),
  });
};

const aBase64url = (bytes: Uint8Array) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const deBase64url = (t: string) => {
  const s = atob(t.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};

async function pasar(bytes: Uint8Array, t: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const flujo = new Blob([bytes as BlobPart]).stream().pipeThrough(t);
  const lector = flujo.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.length;
    if (total > MAX_BYTES) {
      await lector.cancel();
      throw new Error('demasiado grande');
    }
    partes.push(value);
  }
  const out = new Uint8Array(total);
  let k = 0;
  for (const p of partes) {
    out.set(p, k);
    k += p.length;
  }
  return out;
}

export async function codificar(e: Estado): Promise<string> {
  const json = JSON.stringify([VERSION, e.contenedor, e.renglones.map(aFila)]);
  const comprimido = await pasar(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  return aBase64url(comprimido);
}

/** Devuelve null si el texto no es un plan válido; nunca lanza. */
export async function decodificar(texto: string): Promise<Estado | null> {
  try {
    if (!/^[A-Za-z0-9_-]{1,40000}$/.test(texto)) return null;
    const json = new TextDecoder().decode(await pasar(deBase64url(texto), new DecompressionStream('deflate-raw')));
    const datos: unknown = JSON.parse(json);
    if (!Array.isArray(datos) || datos[0] !== VERSION || !esTipoContenedor(datos[1]) || !Array.isArray(datos[2])) return null;
    const renglones = datos[2]
      .slice(0, LIMITES.renglones)
      .map(deFila)
      .filter((r): r is Renglon => r !== null);
    return { contenedor: datos[1], renglones };
  } catch {
    return null;
  }
}
