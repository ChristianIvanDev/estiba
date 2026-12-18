/**
 * Importar y exportar la carga como CSV. Acepta coma, punto y coma o tabulador, encabezados en
 * español con o sin acentos, «sí/no», «x», «1/0» y decimales con punto o coma.
 */
import { LIMITES, limpiarRenglon, type Renglon } from './carga';

export const ENCABEZADOS = ['nombre', 'tipo', 'largo_cm', 'ancho_cm', 'alto_cm', 'peso_kg', 'cantidad', 'voltear', 'estibable', 'max_encima_kg'] as const;

const sinAcentos = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** A qué campo corresponde cada encabezado posible. */
const ALIAS: Record<string, keyof Renglon> = {
  nombre: 'nombre',
  descripcion: 'nombre',
  producto: 'nombre',
  tipo: 'tipo',
  largo: 'largo',
  largo_cm: 'largo',
  ancho: 'ancho',
  ancho_cm: 'ancho',
  alto: 'alto',
  alto_cm: 'alto',
  peso: 'peso',
  peso_kg: 'peso',
  cantidad: 'cantidad',
  piezas: 'cantidad',
  voltear: 'voltear',
  se_puede_voltear: 'voltear',
  estibable: 'estibable',
  apilable: 'estibable',
  max_encima: 'maxEncima',
  max_encima_kg: 'maxEncima',
  peso_max_encima: 'maxEncima',
  peso_max_encima_kg: 'maxEncima',
};

/** Parte una línea respetando comillas. */
function campos(linea: string, sep: string): string[] {
  const out: string[] = [];
  let actual = '';
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (comillas) {
      if (ch === '"' && linea[i + 1] === '"') {
        actual += '"';
        i++;
      } else if (ch === '"') comillas = false;
      else actual += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === sep) {
      out.push(actual);
      actual = '';
    } else actual += ch;
  }
  out.push(actual);
  return out.map((c) => c.trim());
}

const siNo = (v: string, def: boolean) => {
  const s = sinAcentos(v);
  if (['si', 's', 'x', '1', 'true', 'yes', 'y'].includes(s)) return true;
  if (['no', 'n', '0', 'false', ''].includes(s)) return s === '' ? def : false;
  return def;
};

const numero = (v: string, sep: string) => {
  let s = v.replace(/\s/g, '');
  // Con punto y coma como separador, la coma suele ser el decimal
  if (sep !== ',' && /^\d+,\d+$/.test(s)) s = s.replace(',', '.');
  else s = s.replace(/,(?=\d{3}(\D|$))/g, '');
  return Number(s);
};

export interface Importado {
  renglones: Renglon[];
  avisos: string[];
}

export function leerCsv(texto: string): Importado {
  const lineas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  const avisos: string[] = [];
  if (!lineas.length) return { renglones: [], avisos: ['El archivo está vacío.'] };
  const primera = lineas[0];
  const sep = [';', '\t', ','].map((s) => ({ s, n: primera.split(s).length })).sort((a, b) => b.n - a.n)[0].s;
  const cab = campos(primera, sep).map((c) => ALIAS[sinAcentos(c).replace(/[\s()-]+/g, '_').replace(/_+$/, '')]);
  if (!cab.includes('largo') || !cab.includes('ancho') || !cab.includes('alto')) {
    return { renglones: [], avisos: ['No encontré las columnas de largo, ancho y alto. Descarga la plantilla para ver el formato.'] };
  }
  const renglones: Renglon[] = [];
  for (let k = 1; k < lineas.length; k++) {
    if (renglones.length >= LIMITES.renglones) {
      avisos.push(`Solo se importaron los primeros ${LIMITES.renglones} renglones.`);
      break;
    }
    const vals = campos(lineas[k], sep);
    const crudo: Record<string, string> = {};
    cab.forEach((campo, i) => {
      if (campo) crudo[campo] = vals[i] ?? '';
    });
    const dims = [crudo.largo, crudo.ancho, crudo.alto].map((v) => numero(v ?? '', sep));
    if (dims.some((d) => !Number.isFinite(d) || d <= 0)) {
      avisos.push(`Renglón ${k + 1}: medidas inválidas, se omitió.`);
      continue;
    }
    const tipo = sinAcentos(crudo.tipo ?? '').startsWith('tarima') || sinAcentos(crudo.tipo ?? '').startsWith('pallet') ? 'tarima' : 'caja';
    renglones.push(
      limpiarRenglon({
        nombre: crudo.nombre,
        tipo,
        largo: dims[0],
        ancho: dims[1],
        alto: dims[2],
        peso: numero(crudo.peso ?? '0', sep) || 0,
        cantidad: crudo.cantidad === undefined ? 1 : numero(crudo.cantidad, sep),
        voltear: siNo(crudo.voltear ?? '', tipo === 'caja'),
        estibable: siNo(crudo.estibable ?? '', true),
        maxEncima: numero(crudo.maxEncima ?? '0', sep) || 0,
      }),
    );
  }
  return { renglones, avisos };
}

const celda = (v: string | number) => {
  const s = String(v);
  // Evita que Excel interprete fórmulas
  const seguro = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",;\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
};

export function escribirCsv(rs: Renglon[]): string {
  const filas = rs.map((r) => [r.nombre, r.tipo, r.largo, r.ancho, r.alto, r.peso, r.cantidad, r.voltear ? 'si' : 'no', r.estibable ? 'si' : 'no', r.maxEncima].map(celda).join(','));
  return [ENCABEZADOS.join(','), ...filas].join('\r\n') + '\r\n';
}
