import { FUENTE_CONTENEDORES, type Contenedor } from '../core/contenedores';
import { colorDe, type Renglon } from '../core/carga';
import type { CargaContenedor, Colocada, Resultado } from '../core/acomodo';
import { MOTIVOS, fmt, pct } from '../formato';

/** Vista plana: de lado (largo contra alto) o desde arriba (largo contra ancho). */
export function Plano({ contenedor, colocadas, modo, numeros = true }: { contenedor: Contenedor; colocadas: Colocada[]; modo: 'lado' | 'arriba'; numeros?: boolean }) {
  const W = contenedor.largo;
  const H = modo === 'lado' ? contenedor.alto : contenedor.ancho;
  // Desde un lado se ve lo de enfrente; desde arriba, lo más alto. Se dibuja de atrás hacia adelante.
  const orden = [...colocadas].sort((a, b) => (modo === 'lado' ? b.y - a.y : a.z + a.h - (b.z + b.h)));
  return (
    <svg className="plano" viewBox={`-2 -2 ${W + 4} ${H + 4}`} role="img" aria-label={modo === 'lado' ? 'Vista de lado: el fondo a la izquierda y la puerta a la derecha' : 'Vista desde arriba: el fondo a la izquierda y la puerta a la derecha'}>
      <rect x={0} y={0} width={W} height={H} className="plano-cont" />
      {orden.map((c) => {
        const x = c.x;
        const y = modo === 'lado' ? H - c.z - c.h : c.y;
        const w = c.l;
        const h = modo === 'lado' ? c.h : c.a;
        return (
          <g key={c.paso}>
            <rect x={x} y={y} width={w} height={h} fill={colorDe(c.renglon)} className="plano-pieza" />
            {numeros && w > 22 && h > 14 && (
              <text x={x + w / 2} y={y + h / 2} className="plano-num">
                {c.paso}
              </text>
            )}
          </g>
        );
      })}
      <line x1={W} y1={0} x2={W} y2={H} className="plano-puerta" />
    </svg>
  );
}

interface Props {
  contenedor: Contenedor;
  resultado: Resultado;
  renglones: Renglon[];
  enlace: string;
}

/** La hoja de carga: solo aparece al imprimir. */
export function Hoja({ contenedor, resultado, renglones, enlace }: Props) {
  const fecha = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  const volInt = contenedor.largo * contenedor.ancho * contenedor.alto;
  return (
    <div className="hoja" aria-hidden="true">
      <header className="hoja-cabeza">
        <div>
          <h1>Hoja de carga</h1>
          <p>
            {resultado.cargas.length} × {contenedor.nombre} · {fecha}
          </p>
        </div>
        <p className="hoja-marca">Estiba</p>
      </header>

      <table className="hoja-tabla">
        <thead>
          <tr>
            <th>Mercancía</th>
            <th>Tipo</th>
            <th className="num">Medidas (cm)</th>
            <th className="num">Peso c/u</th>
            <th className="num">Piezas</th>
            <th>Reglas</th>
          </tr>
        </thead>
        <tbody>
          {renglones.map((r, i) => (
            <tr key={r.id}>
              <td>
                <span className="punto" style={{ background: colorDe(i) }} /> {r.nombre}
              </td>
              <td>{r.tipo === 'tarima' ? 'Tarima' : 'Caja'}</td>
              <td className="num">
                {fmt(r.largo)} × {fmt(r.ancho)} × {fmt(r.alto)}
              </td>
              <td className="num">{fmt(r.peso)} kg</td>
              <td className="num">{r.cantidad}</td>
              <td>
                {r.voltear ? 'Se voltea' : 'Siempre derecha'} · {r.estibable ? (r.maxEncima ? `aguanta ${fmt(r.maxEncima)} kg encima` : 'estibable') : 'nada encima'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {resultado.sinLugar.length > 0 && (
        <p className="hoja-alerta">
          No entran {resultado.sinLugar.length} pieza{resultado.sinLugar.length === 1 ? '' : 's'}: {resumenFuera(resultado, renglones)}.
        </p>
      )}

      {resultado.cargas.map((carga, k) => (
        <HojaContenedor key={k} n={k + 1} total={resultado.cargas.length} carga={carga} contenedor={contenedor} renglones={renglones} volInt={volInt} />
      ))}

      <footer className="hoja-pie">
        <p>
          Medidas y carga útil de referencia: {FUENTE_CONTENEDORES.nombre} ({FUENTE_CONTENEDORES.url}), consultado el {FUENTE_CONTENEDORES.consultado}. Revisa la placa CSC del contenedor asignado, trinca y calza la carga y respeta el peso bruto permitido en carretera.
        </p>
        <p className="hoja-enlace">Hecho con Estiba: {enlace}</p>
      </footer>
    </div>
  );
}

function HojaContenedor({ n, total, carga, contenedor, renglones, volInt }: { n: number; total: number; carga: CargaContenedor; contenedor: Contenedor; renglones: Renglon[]; volInt: number }) {
  return (
    <section className="hoja-cont">
      <h2>
        Contenedor {n} de {total}
      </h2>
      <p className="hoja-cifras">
        {carga.colocadas.length} piezas · {fmt(carga.peso)} kg ({pct(carga.peso / contenedor.cargaUtil)} de la carga útil) · {pct(carga.volumen / volInt)} del volumen · centro de gravedad a {fmt(carga.cg.x / 100, 2)} m del fondo (la mitad está en {fmt(contenedor.largo / 200, 2)} m)
        {carga.holguraFondo > 1 && ` · deja ${fmt(carga.holguraFondo)} cm libres al fondo y cálzalos`}
      </p>
      <div className="hoja-planos">
        <figure>
          <figcaption>De lado (fondo ← → puerta)</figcaption>
          <Plano contenedor={contenedor} colocadas={carga.colocadas} modo="lado" />
        </figure>
        <figure>
          <figcaption>Desde arriba</figcaption>
          <Plano contenedor={contenedor} colocadas={carga.colocadas} modo="arriba" />
        </figure>
      </div>
      <table className="hoja-tabla hoja-orden">
        <thead>
          <tr>
            <th className="num">Paso</th>
            <th>Pieza</th>
            <th className="num">Desde el fondo</th>
            <th className="num">Desde la izquierda</th>
            <th className="num">Altura</th>
            <th className="num">Ocupa (l × a × h)</th>
            <th>Posición</th>
            <th className="num">Peso</th>
          </tr>
        </thead>
        <tbody>
          {carga.colocadas.map((c) => (
            <tr key={c.paso}>
              <td className="num">{c.paso}</td>
              <td>
                <span className="punto" style={{ background: colorDe(c.renglon) }} /> {renglones[c.renglon]?.nombre} #{c.n}
              </td>
              <td className="num">{fmt(c.x)} cm</td>
              <td className="num">{fmt(c.y)} cm</td>
              <td className="num">{fmt(c.z)} cm</td>
              <td className="num">
                {fmt(c.l)} × {fmt(c.a)} × {fmt(c.h)}
              </td>
              <td>{c.volteada ? 'Volteada' : 'Derecha'}</td>
              <td className="num">{fmt(c.peso)} kg</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function resumenFuera(resultado: Resultado, renglones: Renglon[]) {
  const grupos = new Map<string, number>();
  for (const s of resultado.sinLugar) {
    const k = `${renglones[s.renglon]?.nombre ?? '?'} (${MOTIVOS[s.motivo]})`;
    grupos.set(k, (grupos.get(k) ?? 0) + 1);
  }
  return [...grupos].map(([k, v]) => `${v} × ${k}`).join(', ');
}
