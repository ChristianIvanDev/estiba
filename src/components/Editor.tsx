import { useEffect, useRef, useState } from 'react';
import { colorDe, LIMITES, limpiarRenglon, renglonVacio, type Renglon } from '../core/carga';
import { escribirCsv, leerCsv } from '../core/csv';

interface Props {
  renglones: Renglon[];
  onCambio: (rs: Renglon[]) => void;
  avisar: (texto: string) => void;
  /** Piezas de cada renglón que no entraron en ningún contenedor. */
  fuera: Map<number, number>;
}

/** Un número editable: deja escribir «12,» o vaciar el campo sin brincar a 0. */
function Numero({ valor, onValor, etiqueta, unidad, min = 0, max, paso = 1, deshabilitado }: { valor: number; onValor: (n: number) => void; etiqueta: string; unidad?: string; min?: number; max: number; paso?: number; deshabilitado?: boolean }) {
  const [texto, setTexto] = useState(String(valor));
  const enfocado = useRef(false);
  useEffect(() => {
    if (!enfocado.current) setTexto(String(valor));
  }, [valor]);
  return (
    <label className="campo-num">
      <span className="campo-etq">{etiqueta}</span>
      <span className="campo-caja">
        <input
          inputMode="decimal"
          value={texto}
          disabled={deshabilitado}
          aria-label={unidad ? `${etiqueta} (${unidad})` : etiqueta}
          onFocus={() => (enfocado.current = true)}
          onBlur={() => {
            enfocado.current = false;
            setTexto(String(valor));
          }}
          onChange={(e) => {
            setTexto(e.target.value);
            const n = Number(e.target.value.replace(',', '.'));
            if (e.target.value.trim() !== '' && Number.isFinite(n)) onValor(Math.min(max, Math.max(min, n)));
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              const n = Math.min(max, Math.max(min, valor + (e.key === 'ArrowUp' ? paso : -paso)));
              onValor(n);
              setTexto(String(n));
            }
          }}
        />
        {unidad && <span className="unidad">{unidad}</span>}
      </span>
    </label>
  );
}

function descargar(nombre: string, texto: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', texto], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Editor({ renglones, onCambio, avisar, fuera }: Props) {
  const archivo = useRef<HTMLInputElement>(null);
  const cambiar = (i: number, parte: Partial<Renglon>) => onCambio(renglones.map((r, k) => (k === i ? limpiarRenglon({ ...r, ...parte }) : r)));
  const quitar = (i: number) => onCambio(renglones.filter((_, k) => k !== i));
  const agregar = (tipo: 'caja' | 'tarima') => {
    if (renglones.length >= LIMITES.renglones) return avisar(`Caben hasta ${LIMITES.renglones} renglones.`);
    onCambio([...renglones, renglonVacio(tipo)]);
  };
  const duplicar = (i: number) => {
    if (renglones.length >= LIMITES.renglones) return avisar(`Caben hasta ${LIMITES.renglones} renglones.`);
    const copia = limpiarRenglon({ ...renglones[i], id: undefined, nombre: `${renglones[i].nombre} (copia)` });
    onCambio([...renglones.slice(0, i + 1), copia, ...renglones.slice(i + 1)]);
  };

  const importar = async (f: File) => {
    if (f.size > 2_000_000) return avisar('El archivo pesa más de 2 MB; no parece una lista de carga.');
    const { renglones: rs, avisos } = leerCsv(await f.text());
    if (!rs.length) return avisar(avisos[0] ?? 'No encontré renglones en el archivo.');
    onCambio(rs);
    avisar(`Importé ${rs.length} renglón${rs.length === 1 ? '' : 'es'}.${avisos.length ? ` ${avisos.join(' ')}` : ''}`);
  };

  const totalPiezas = renglones.reduce((s, r) => s + r.cantidad, 0);
  const totalPeso = renglones.reduce((s, r) => s + r.cantidad * r.peso, 0);
  const totalVol = renglones.reduce((s, r) => s + (r.cantidad * r.largo * r.ancho * r.alto) / 1e6, 0);

  return (
    <section className="editor" aria-labelledby="titulo-carga">
      <div className="editor-cabeza">
        <h2 id="titulo-carga">La carga</h2>
        <p className="tenue cifras">
          {totalPiezas.toLocaleString('es-MX')} piezas · {totalVol.toLocaleString('es-MX', { maximumFractionDigits: 1 })} m³ · {totalPeso.toLocaleString('es-MX', { maximumFractionDigits: 0 })} kg
        </p>
      </div>

      <ol className="renglones">
        {renglones.map((r, i) => (
          <li key={r.id} className="renglon" style={{ ['--color' as string]: colorDe(i) }}>
            <div className="renglon-fila1">
              <span className="muestra" aria-hidden="true" />
              <input className="nombre" value={r.nombre} maxLength={LIMITES.nombre} aria-label="Nombre" onChange={(e) => onCambio(renglones.map((x, k) => (k === i ? { ...x, nombre: e.target.value.slice(0, LIMITES.nombre) } : x)))} onBlur={() => cambiar(i, {})} />
              <select value={r.tipo} aria-label="Tipo" onChange={(e) => cambiar(i, { tipo: e.target.value as Renglon['tipo'] })}>
                <option value="caja">Caja</option>
                <option value="tarima">Tarima</option>
              </select>
              <button type="button" className="icono" title="Duplicar" aria-label={`Duplicar ${r.nombre}`} onClick={() => duplicar(i)}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" /></svg>
              </button>
              <button type="button" className="icono" title="Quitar" aria-label={`Quitar ${r.nombre}`} onClick={() => quitar(i)}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" /></svg>
              </button>
            </div>
            <div className="renglon-medidas">
              <Numero etiqueta="Largo" unidad="cm" valor={r.largo} max={LIMITES.medida} min={1} onValor={(n) => cambiar(i, { largo: n })} />
              <Numero etiqueta="Ancho" unidad="cm" valor={r.ancho} max={LIMITES.medida} min={1} onValor={(n) => cambiar(i, { ancho: n })} />
              <Numero etiqueta="Alto" unidad="cm" valor={r.alto} max={LIMITES.medida} min={1} onValor={(n) => cambiar(i, { alto: n })} />
              <Numero etiqueta="Peso c/u" unidad="kg" valor={r.peso} max={LIMITES.peso} onValor={(n) => cambiar(i, { peso: n })} />
              <Numero etiqueta="Cantidad" valor={r.cantidad} max={LIMITES.cantidad} onValor={(n) => cambiar(i, { cantidad: Math.round(n) })} />
            </div>
            <div className="renglon-reglas">
              <label className="interruptor">
                <input type="checkbox" checked={r.voltear} onChange={(e) => cambiar(i, { voltear: e.target.checked })} />
                <span>Se puede voltear</span>
              </label>
              <label className="interruptor">
                <input type="checkbox" checked={r.estibable} onChange={(e) => cambiar(i, { estibable: e.target.checked })} />
                <span>Admite carga encima</span>
              </label>
              <Numero etiqueta="Aguanta encima" unidad="kg" valor={r.maxEncima} max={100000} paso={50} deshabilitado={!r.estibable} onValor={(n) => cambiar(i, { maxEncima: n })} />
            </div>
            {r.estibable && r.maxEncima === 0 && <p className="nota">Sin límite de peso encima.</p>}
            {(fuera.get(i) ?? 0) > 0 && (
              <p className="nota alerta">
                {fuera.get(i)} pieza{fuera.get(i) === 1 ? '' : 's'} no entra{fuera.get(i) === 1 ? '' : 'n'} en este tipo de contenedor.
              </p>
            )}
          </li>
        ))}
      </ol>
      {!renglones.length && <p className="vacio">Agrega cajas o tarimas, importa un CSV o abre un ejemplo.</p>}

      <div className="editor-acciones">
        <button type="button" className="boton" onClick={() => agregar('caja')}>+ Caja</button>
        <button type="button" className="boton" onClick={() => agregar('tarima')}>+ Tarima</button>
        <button type="button" className="boton suave" onClick={() => archivo.current?.click()}>Importar CSV</button>
        <button type="button" className="boton suave" onClick={() => descargar(renglones.length ? 'carga.csv' : 'plantilla-estiba.csv', escribirCsv(renglones.length ? renglones : [renglonVacio('caja'), renglonVacio('tarima')]))}>
          {renglones.length ? 'Exportar CSV' : 'Plantilla CSV'}
        </button>
        <input
          ref={archivo}
          type="file"
          accept=".csv,.txt,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importar(f);
            e.target.value = '';
          }}
        />
      </div>
    </section>
  );
}
