/** Habla con el Worker del acomodo. Solo vale la última respuesta pedida. */
import type { TipoContenedor } from './core/contenedores';
import type { Renglon } from './core/carga';
import type { Resultado } from './core/acomodo';

export interface Pedido {
  id: number;
  contenedor: TipoContenedor;
  renglones: Renglon[];
}

export type Respuesta = { id: number; ok: true; resultado: Resultado; problemas: string[]; ms: number } | { id: number; ok: false };

let worker: Worker | null = null;
let ultimo = 0;
let soltar: (() => void) | null = null;

export function calcular(contenedor: TipoContenedor, renglones: Renglon[]): Promise<Respuesta | null> {
  // Un cálculo nuevo cancela el anterior: se reinicia el Worker
  if (worker) worker.terminate();
  soltar?.();
  worker = new Worker(new URL('./acomodo.worker.ts', import.meta.url), { type: 'module' });
  const id = ++ultimo;
  const w = worker;
  return new Promise((ok) => {
    soltar = () => ok(null);
    w.onmessage = (e: MessageEvent<Respuesta>) => {
      if (e.data.id === ultimo) ok(e.data);
      else ok(null);
    };
    w.onerror = () => ok(id === ultimo ? { id, ok: false } : null);
    w.postMessage({ id, contenedor, renglones } satisfies Pedido);
  });
}
