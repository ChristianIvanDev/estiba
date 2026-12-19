// Capturas del README con Chrome sin interfaz. Habla con Chrome por el protocolo DevTools usando
// el WebSocket nativo de Node: no instala nada.
//
// Uso:
//   npm run dev                      # en otra terminal
//   npm run screenshots              # o: node scripts/screenshots.mjs http://localhost:5173/
//   CHROME="/ruta/a/chrome" npm run screenshots

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = (process.argv[2] ?? 'http://localhost:5173/').replace(/\/?$/, '/');
const OUT = fileURLToPath(new URL('../docs/', import.meta.url));
const PORT = 9351;
mkdirSync(OUT, { recursive: true });

const chromePath = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
]
  .filter(Boolean)
  .find((p) => existsSync(p));
if (!chromePath) throw new Error('No encontré Chrome. Indica la ruta con la variable CHROME.');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), 'estiba-shots-'));
// WebGL por software para que el 3D se dibuje igual en cualquier máquina
const chrome = spawn(chromePath, ['--headless=new', '--hide-scrollbars', '--no-first-run', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank']);

async function listo() {
  for (let i = 0; i < 50; i++) {
    try {
      return await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    } catch {
      await sleep(200);
    }
  }
  throw new Error('Chrome no respondió en el puerto de depuración.');
}

async function pestana({ width, height, mobile = false }) {
  const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pendientes = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pendientes.has(m.id)) {
      const { ok, mal } = pendientes.get(m.id);
      pendientes.delete(m.id);
      m.error ? mal(new Error(m.error.message)) : ok(m.result);
    }
  });
  const send = (method, params = {}) =>
    new Promise((ok, mal) => {
      pendientes.set(++id, { ok, mal });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluar = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result?.value;
  };
  await send('Page.enable');
  // El descargo ya aceptado, para que no tape las capturas
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('estiba:descargo:v1', '2026-12-18') } catch {}" });
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 3 : 1.5, mobile });
  const medio = async (oscuro, media = '') => {
    await send('Emulation.setEmulatedMedia', {
      media,
      features: [
        { name: 'prefers-color-scheme', value: oscuro ? 'dark' : 'light' },
        { name: 'prefers-reduced-motion', value: 'reduce' },
      ],
    });
    await sleep(500);
  };
  await medio(false);
  return {
    evaluar,
    medio,
    async ir(hash) {
      await send('Page.navigate', { url: `${BASE}${hash}` });
      await sleep(1500);
      await evaluar('document.fonts.ready.then(() => true)');
    },
    async esperar(expr, ms = 30_000) {
      const fin = Date.now() + ms;
      while (Date.now() < fin) {
        if (await evaluar(`!!(${expr})`)) return;
        await sleep(200);
      }
      throw new Error(`Se cansó de esperar: ${expr}`);
    },
    async foto(archivo, completa = false) {
      await sleep(600);
      const params = { format: 'png' };
      if (completa) {
        const { cssContentSize } = await send('Page.getLayoutMetrics');
        params.clip = { x: 0, y: 0, width: cssContentSize.width, height: cssContentSize.height, scale: 1 };
        params.captureBeyondViewport = true;
      }
      const { data } = await send('Page.captureScreenshot', params);
      writeFileSync(join(OUT, archivo), Buffer.from(data, 'base64'));
      console.log(`✓ docs/${archivo}`);
    },
    async fotos(nombre) {
      for (const oscuro of [false, true]) {
        await medio(oscuro);
        await this.foto(`${nombre}-${oscuro ? 'oscuro' : 'claro'}.png`);
      }
      await medio(false);
    },
  };
}

const ejemplo = (id) => `(() => {
  const s = document.querySelector('.ejemplos select');
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '${id}');
  s.dispatchEvent(new Event('change', { bubbles: true }));
})()`;
const calculado = `document.querySelector('.paso-texto')?.textContent.includes('cargadas') && !document.querySelector('.estado-calculo')`;
const vista = (t) => `[...document.querySelectorAll('.vistas button')].find((b) => b.textContent === '${t}').click()`;
const paso = (f) => `(() => {
  const r = document.querySelector('.pasos input[type=range]');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(r, String(Math.round(Number(r.max) * ${f})));
  r.dispatchEvent(new Event('input', { bubbles: true }));
})()`;

try {
  await listo();
  const p = await pestana({ width: 1440, height: 940 });

  // Tequila en tarimas: la vista principal
  await p.ir('');
  await p.esperar(calculado);
  await p.fotos('principal');

  // Paso a paso desde la puerta
  await p.evaluar(vista('Puerta'));
  await p.evaluar(paso(0.55));
  await p.fotos('puerta');

  // Refacciones pesadas: el peso pide dos contenedores
  await p.evaluar(ejemplo('refacciones'));
  await sleep(400);
  await p.esperar(calculado);
  await p.fotos('varios');

  // Muebles de oficina, la hoja de carga tal como se imprime
  await p.evaluar(ejemplo('muebles'));
  await sleep(400);
  await p.esperar(calculado);
  await p.fotos('muebles');
  await p.medio(false, 'print');
  await p.foto('hoja.png', true);
  await p.medio(false);

  // En el celular
  const m = await pestana({ width: 390, height: 844, mobile: true });
  await m.ir('');
  await m.esperar(calculado);
  await m.foto('movil.png');
} finally {
  chrome.kill();
  await sleep(500);
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch {
    // Chrome a veces tarda en soltar la carpeta; se queda en temporales.
  }
}
