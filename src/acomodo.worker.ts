/// <reference lib="webworker" />
/** El acomodo corre aquí para que la página no se congele con cargas grandes. */
import { CONTENEDORES, esTipoContenedor } from './core/contenedores';
import { limpiarRenglon, piezas } from './core/carga';
import { acomodar } from './core/acomodo';
import { revisar } from './core/revisar';
import type { Pedido, Respuesta } from './calculo';

self.onmessage = (e: MessageEvent<Pedido>) => {
  const { id, contenedor, renglones } = e.data;
  try {
    if (!esTipoContenedor(contenedor) || !Array.isArray(renglones)) throw new Error('pedido inválido');
    const c = CONTENEDORES[contenedor];
    const ps = piezas(renglones.map(limpiarRenglon));
    const inicio = performance.now();
    const resultado = acomodar(ps, c);
    const problemas = resultado.cargas.flatMap((carga) => revisar(carga, c, ps));
    const r: Respuesta = { id, ok: true, resultado, problemas, ms: performance.now() - inicio };
    self.postMessage(r);
  } catch {
    self.postMessage({ id, ok: false } satisfies Respuesta);
  }
};
