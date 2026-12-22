import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CONTENEDORES, FUENTE_CONTENEDORES, type TipoContenedor } from './core/contenedores';
import { colorDe, type Renglon } from './core/carga';
import { codificar, decodificar } from './core/enlace';
import { EJEMPLOS } from './core/ejemplos';
import { calcular, type Respuesta } from './calculo';
import { Editor } from './components/Editor';
import { Visor, type Vista } from './components/Visor';
import { Hoja, resumenFuera } from './components/Hoja';
import { fmt, pct } from './formato';
import { Aviso, abrirDescargo } from './components/Aviso';

const PREFIJO = '#p=';

/**
 * Dentro de una suite con datos de clientes (servida en /m/…), lo capturado no se escribe en la
 * dirección: quedaría sin cifrar en el historial del navegador. El enlace solo se arma al copiarlo.
 */
const EN_SUITE = import.meta.env.BASE_URL.startsWith('/m/');

function usarOscuro() {
  const [oscuro, setOscuro] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const f = () => setOscuro(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  return oscuro;
}

export function App() {
  const [tipo, setTipo] = useState<TipoContenedor>('40');
  const [renglones, setRenglones] = useState<Renglon[]>([]);
  const [listo, setListo] = useState(false);
  const [respuesta, setRespuesta] = useState<Extract<Respuesta, { ok: true }> | null>(null);
  const [calculando, setCalculando] = useState(false);
  const [error, setError] = useState(false);
  const [cual, setCual] = useState(0);
  const [paso, setPaso] = useState(0);
  const [reproduciendo, setReproduciendo] = useState(false);
  const [vista, setVista] = useState<Vista>('libre');
  const [vistaPedida, setVistaPedida] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const [privacidad, setPrivacidad] = useState(false);
  const enlace = useRef('');
  const oscuro = usarOscuro();
  const contenedor = CONTENEDORES[tipo];

  const avisar = useCallback((t: string) => setAviso(t), []);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 4500);
    return () => clearTimeout(t);
  }, [aviso]);

  // Al abrir: el plan del enlace, o un ejemplo
  useEffect(() => {
    const h = location.hash;
    const cargarEjemplo = () => {
      const ej = EJEMPLOS[1];
      setTipo(ej.contenedor);
      setRenglones(ej.renglones);
    };
    if (h.startsWith(PREFIJO)) {
      void decodificar(h.slice(PREFIJO.length)).then((e) => {
        if (e) {
          setTipo(e.contenedor);
          setRenglones(e.renglones);
        } else {
          avisar('El enlace no trae un plan válido; abrí un ejemplo.');
          cargarEjemplo();
        }
        setListo(true);
      });
    } else {
      cargarEjemplo();
      setListo(true);
    }
  }, [avisar]);

  // Cada cambio: recalcular en el Worker y guardar el plan en la dirección (salvo en una suite)
  useEffect(() => {
    if (!listo) return;
    setCalculando(true);
    const t = setTimeout(() => {
      void calcular(tipo, renglones).then((r) => {
        if (!r) return; // llegó un pedido más nuevo
        setCalculando(false);
        if (!r.ok) {
          setError(true);
          return;
        }
        setError(false);
        setRespuesta(r);
        setCual((c) => Math.min(c, Math.max(0, r.resultado.cargas.length - 1)));
      });
      void codificar({ contenedor: tipo, renglones }).then((c) => {
        enlace.current = `${location.origin}${location.pathname}${PREFIJO}${c}`;
        if (!EN_SUITE) history.replaceState(null, '', PREFIJO + c);
        else if (location.hash) history.replaceState(null, '', location.pathname);
      });
    }, 220);
    return () => clearTimeout(t);
  }, [tipo, renglones, listo]);

  const propio = listo && !EJEMPLOS.some((e) => e.renglones === renglones);
  // En una suite, recargar no recupera lo capturado: se avisa antes de salir.
  useEffect(() => {
    if (!EN_SUITE || !propio) return;
    const alSalir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', alSalir);
    return () => window.removeEventListener('beforeunload', alSalir);
  }, [propio]);

  const resultado = respuesta?.resultado ?? null;
  const carga = resultado?.cargas[cual] ?? null;
  const n = carga?.colocadas.length ?? 0;

  // Al cambiar de plan o de contenedor, se ve todo cargado
  useEffect(() => {
    setPaso(n);
    setReproduciendo(false);
  }, [carga, n]);

  useEffect(() => {
    if (!reproduciendo) return;
    const intervalo = Math.max(40, Math.min(260, 9000 / Math.max(1, n)));
    const t = setInterval(() => {
      setPaso((p) => {
        if (p >= n) {
          setReproduciendo(false);
          return n;
        }
        return p + 1;
      });
    }, intervalo);
    return () => clearInterval(t);
  }, [reproduciendo, n]);

  const fuera = useMemo(() => {
    const m = new Map<number, number>();
    for (const s of resultado?.sinLugar ?? []) m.set(s.renglon, (m.get(s.renglon) ?? 0) + 1);
    return m;
  }, [resultado]);

  const pedirVista = (v: Vista) => {
    setVista(v);
    setVistaPedida((k) => k + 1);
  };

  const reproducir = () => {
    if (reproduciendo) return setReproduciendo(false);
    if (paso >= n) setPaso(0);
    pedirVista('puerta');
    setReproduciendo(true);
  };

  const compartir = async () => {
    try {
      await navigator.clipboard.writeText(enlace.current || location.href);
      avisar('Enlace copiado. Quien lo abra verá esta misma carga.');
    } catch {
      if (EN_SUITE) window.prompt('Copia este enlace:', enlace.current);
      else avisar('No pude copiar; copia la dirección de la barra del navegador.');
    }
  };

  const abrirEjemplo = (id: string) => {
    const ej = EJEMPLOS.find((e) => e.id === id);
    if (!ej) return;
    setTipo(ej.contenedor);
    setRenglones(ej.renglones);
    setCual(0);
    pedirVista('libre');
  };

  const volInt = contenedor.largo * contenedor.ancho * contenedor.alto;
  const actual = carga && paso > 0 && paso <= n ? carga.colocadas[paso - 1] : null;
  const desvio = carga && carga.peso > 0 ? (carga.cg.x - contenedor.largo / 2) / contenedor.largo : 0;
  const totalAcomodadas = resultado?.cargas.reduce((s, c) => s + c.colocadas.length, 0) ?? 0;

  return (
    <>
      <div className="app">
        <header className="barra">
          <div className="marca">
            <svg viewBox="0 0 32 32" aria-hidden="true" className="logo">
              <rect x="2" y="7" width="28" height="18" rx="2" />
              <path d="M8 7v18M14 7v18M20 7v18M26 7v18" />
            </svg>
            <div>
              <h1>Estiba</h1>
              <p className="tenue">Acomodo de carga en contenedores</p>
            </div>
          </div>
          <div className="tipos" role="radiogroup" aria-label="Contenedor">
            {(Object.keys(CONTENEDORES) as TipoContenedor[]).map((t) => {
              const c = CONTENEDORES[t];
              return (
                <button key={t} type="button" role="radio" aria-checked={t === tipo} className={`tipo ${t === tipo ? 'activo' : ''}`} onClick={() => setTipo(t)}>
                  <strong>{c.corto}</strong>
                  <span>
                    {fmt(c.largo / 100, 2)} × {fmt(c.ancho / 100, 2)} × {fmt(c.alto / 100, 2)} m · {fmt(c.cargaUtil / 1000, 2)} t
                  </span>
                </button>
              );
            })}
          </div>
          <div className="acciones">
            <label className="ejemplos">
              <span className="sr">Abrir un ejemplo</span>
              <select value="" onChange={(e) => abrirEjemplo(e.target.value)}>
                <option value="">Ejemplos…</option>
                {EJEMPLOS.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.titulo}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="boton suave" onClick={() => void compartir()}>
              Copiar enlace
            </button>
            <button type="button" className="boton primario" disabled={!resultado || !resultado.cargas.length} onClick={() => window.print()}>
              Hoja de carga
            </button>
          </div>
        </header>

        <main className="cuerpo">
          <Editor renglones={renglones} onCambio={setRenglones} avisar={avisar} fuera={fuera} />

          <section className="escena" aria-label="Acomodo en 3D">
            {resultado && resultado.cargas.length > 1 && (
              <div className="pestanas" role="tablist" aria-label="Contenedores">
                {resultado.cargas.map((c, k) => (
                  <button key={k} type="button" role="tab" aria-selected={k === cual} className={`pestana ${k === cual ? 'activa' : ''}`} onClick={() => setCual(k)}>
                    {contenedor.corto} #{k + 1}
                    <span>{c.colocadas.length} pz</span>
                  </button>
                ))}
              </div>
            )}
            <div className="visor">
              <Visor contenedor={contenedor} carga={carga} renglones={renglones} paso={paso} vista={vista} vistaPedida={vistaPedida} oscuro={oscuro} />
              <div className="vistas" role="group" aria-label="Vista">
                {(
                  [
                    ['libre', '3D'],
                    ['puerta', 'Puerta'],
                    ['lado', 'Lado'],
                    ['arriba', 'Arriba'],
                  ] as [Vista, string][]
                ).map(([v, t]) => (
                  <button key={v} type="button" className={vista === v ? 'activa' : ''} onClick={() => pedirVista(v)}>
                    {t}
                  </button>
                ))}
              </div>
              <p className="ayuda-visor tenue">Arrastra para girar · rueda o pellizco para acercar · clic derecho para mover</p>
              {(calculando || error) && <p className={`estado-calculo ${error ? 'mal' : ''}`}>{error ? 'No se pudo calcular el acomodo.' : 'Calculando…'}</p>}
              {!renglones.length && <p className="estado-calculo">Sin carga todavía</p>}
            </div>

            <div className="pasos">
              <button type="button" className="boton redondo" onClick={reproducir} disabled={!n} aria-label={reproduciendo ? 'Pausa' : 'Ver el orden de carga'}>
                {reproduciendo ? (
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4h3v12H6zM11 4h3v12h-3z" /></svg>
                ) : (
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4l10 6-10 6z" /></svg>
                )}
              </button>
              <button type="button" className="boton redondo suave" onClick={() => setPaso((p) => Math.max(0, p - 1))} disabled={!n || paso <= 0} aria-label="Paso anterior">
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4l-6 6 6 6" /></svg>
              </button>
              <input type="range" min={0} max={n} value={paso} disabled={!n} aria-label="Paso de carga" onChange={(e) => {
                setReproduciendo(false);
                setPaso(Number(e.target.value));
              }} />
              <button type="button" className="boton redondo suave" onClick={() => setPaso((p) => Math.min(n, p + 1))} disabled={!n || paso >= n} aria-label="Paso siguiente">
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4l6 6-6 6" /></svg>
              </button>
              <p className="paso-texto" aria-live="polite">
                {actual && paso < n ? (
                  <>
                    <b>Paso {paso} de {n}:</b> <span className="punto" style={{ background: colorDe(actual.renglon) }} /> {renglones[actual.renglon]?.nombre} #{actual.n} · a {fmt(actual.x)} cm del fondo, {fmt(actual.y)} de la izquierda{actual.z > 0 ? `, a ${fmt(actual.z)} de altura` : ', en el piso'}
                    {actual.volteada ? ' · volteada' : ''}
                  </>
                ) : n ? (
                  <>
                    <b>{n} piezas cargadas.</b> Dale ▶ para ver el orden desde la puerta.
                  </>
                ) : (
                  'Nada que cargar.'
                )}
              </p>
            </div>

            <div className="cifras-grid">
              <Medidor titulo="Volumen" valor={carga ? carga.volumen / volInt : 0} detalle={carga ? `${fmt(carga.volumen / 1e6, 1)} de ${fmt(volInt / 1e6, 1)} m³` : '—'} />
              <Medidor titulo="Peso" valor={carga ? carga.peso / contenedor.cargaUtil : 0} detalle={carga ? `${fmt(carga.peso)} de ${fmt(contenedor.cargaUtil)} kg` : '—'} />
              <div className="cifra">
                <p className="cifra-titulo">Centro de gravedad</p>
                <div className="cg" aria-hidden="true">
                  <span className="cg-banda" />
                  <span className="cg-mitad" />
                  {carga && carga.peso > 0 && <span className={`cg-marca ${Math.abs(desvio) > 0.05 ? 'fuera' : ''}`} style={{ left: `${(carga.cg.x / contenedor.largo) * 100}%` }} />}
                </div>
                <p className="cifra-detalle">
                  {!carga || !carga.peso
                    ? '—'
                    : Math.abs(desvio) <= 0.05
                      ? `Centrado: ${fmt(Math.abs(desvio * contenedor.largo))} cm de la mitad`
                      : `${fmt(Math.abs(desvio * contenedor.largo))} cm hacia ${desvio < 0 ? 'el fondo' : 'la puerta'}`}
                </p>
              </div>
              <div className="cifra">
                <p className="cifra-titulo">Contenedores</p>
                <p className="cifra-grande">{resultado ? resultado.cargas.length : '—'}</p>
                <p className="cifra-detalle">
                  {resultado ? `${totalAcomodadas} de ${resultado.totalPiezas} piezas` : ''}
                  {respuesta ? ` · ${fmt(respuesta.ms, 0)} ms` : ''}
                </p>
              </div>
            </div>

            <div className="avisos">
              {resultado && resultado.cargas.length > 1 && (
                <p className="aviso-linea info">
                  No cabe todo en un {contenedor.corto}: hacen falta <b>{resultado.cargas.length} contenedores</b>.
                  {tipo !== '40hc' && ' Prueba con uno más grande antes de pedir otro.'}
                </p>
              )}
              {resultado && resultado.sinLugar.length > 0 && <p className="aviso-linea mal">No entran: {resumenFuera(resultado, renglones)}.</p>}
              {carga && carga.holguraFondo > 1 && (
                <p className="aviso-linea">
                  Para centrar el peso, la carga empieza a {fmt(carga.holguraFondo)} cm del fondo: llena ese hueco con bolsas de aire o calzas y trinca.
                </p>
              )}
              {carga && Math.abs(desvio) > 0.05 && (
                <p className="aviso-linea">
                  El peso queda cargado hacia {desvio < 0 ? 'el fondo' : 'la puerta'}. Pon lo pesado más al centro si puedes, o reparte la carga en piezas más ligeras.
                </p>
              )}
              {respuesta && respuesta.problemas.length > 0 && <p className="aviso-linea mal">La revisión encontró {respuesta.problemas.length} problema(s) en el acomodo: {respuesta.problemas[0]}</p>}
            </div>
          </section>
        </main>

        <footer className="pie tenue">
          <p>
            Medidas internas, puerta y carga útil de {FUENTE_CONTENEDORES.nombre.split(',')[0]} (
            <a href={FUENTE_CONTENEDORES.url} target="_blank" rel="noopener noreferrer">
              fuente
            </a>
            , consultada el {FUENTE_CONTENEDORES.consultado}). Cada contenedor varía: manda su placa CSC.
          </p>
          <p>
            Todo se calcula en tu navegador y nada se sube. ·{' '}
            <button type="button" className="enlace" onClick={() => setPrivacidad(true)}>
              Aviso de privacidad
            </button>{' '}
            ·{' '}
            <button type="button" className="enlace" onClick={abrirDescargo}>
              Descargo de responsabilidad
            </button>{' '}
            · <a href="https://github.com/ChristianIvanDev/estiba" target="_blank" rel="noopener noreferrer">Código</a>
          </p>
        </footer>
      </div>

      {resultado && resultado.cargas.length > 0 && <Hoja contenedor={contenedor} resultado={resultado} renglones={renglones} enlace={`${location.origin}${location.pathname}`} />}

      <Privacidad abierto={privacidad} cerrar={() => setPrivacidad(false)} />
      <Aviso
        clave="estiba:descargo:v1"
        nombre="Estiba"
        fuenteOficial="la naviera, tu agente de carga, la placa CSC del contenedor y la persona responsable de la estiba"
        especificos={[
          <><strong>El acomodo es una propuesta geométrica.</strong> No calcula la sujeción, el trincado, la distribución de peso por eje ni el centro de gravedad, y no sustituye un plan de estiba revisado.</>,
          <><strong>Las medidas de los contenedores son de referencia.</strong> Cada contenedor puede variar; valen su placa y lo que diga la naviera.</>,
        ]}
      />
      <div className="toast" role="status" aria-live="polite">
        {aviso && <p>{aviso}</p>}
      </div>
    </>
  );
}

function Medidor({ titulo, valor, detalle }: { titulo: string; valor: number; detalle: string }) {
  const v = Math.max(0, Math.min(1, valor));
  return (
    <div className="cifra">
      <p className="cifra-titulo">{titulo}</p>
      <p className="cifra-grande">{pct(valor)}</p>
      <div className="medidor" aria-hidden="true">
        <span style={{ width: `${v * 100}%` }} />
      </div>
      <p className="cifra-detalle">{detalle}</p>
    </div>
  );
}

function Privacidad({ abierto, cerrar }: { abierto: boolean; cerrar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);
  return (
    <dialog ref={ref} className="dialogo" onClose={cerrar} aria-labelledby="titulo-privacidad">
      <h2 id="titulo-privacidad">Aviso de privacidad</h2>
      <p>Estiba no pide datos personales ni tiene cuentas, cookies, analítica o servidor propio. La carga que capturas se procesa solo en tu navegador. Lo único que se guarda, en tu propio navegador, es la fecha en que aceptaste el descargo de responsabilidad, para no volver a pedírtelo.</p>
      <p>{EN_SUITE ? 'El plan no se guarda: al cerrar o recargar se pierde. Si copias el enlace, el plan va en él, después del signo #.' : 'El plan se guarda en la dirección de la página, después del signo #.'} Esa parte no se manda a ningún servidor: solo la ve quien tenga el enlace. Si lo compartes, quien lo abra verá la misma carga.</p>
      <p>Los archivos CSV que importas se leen en tu equipo y no se suben. {EN_SUITE ? 'El alojamiento del sitio' : 'El sitio se publica en GitHub Pages, que'} como cualquier servidor web puede registrar la dirección IP de quien lo visita.</p>
      <p>Como no guardamos datos tuyos, no hay nada que consultar, corregir o borrar (derechos ARCO). Dudas: abre un reporte en el repositorio del proyecto.</p>
      <form method="dialog">
        <button className="boton primario">Entendido</button>
      </form>
    </dialog>
  );
}
