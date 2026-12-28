// Lo guardado: vive en el celular y, si hay cocina conectada, se comparte con Supabase.
// Es una lista plana de clave → valor. Cada uno guarda solo lo que tocó, así no se pisan.
//   h:alimento  c:compra  f:receta favorita  n:receta:persona nota  w id: receta de internet  m:fecha:turno  p:persona  a:ajustes
import { BASE, CLAVE, SERVIDOR } from './config.js';

const leer = (k, d) => { try { return JSON.parse(localStorage.getItem('quecocino-' + k)) ?? d; } catch { return d; } };
export const recordar = (k, v) => { try { v == null ? localStorage.removeItem('quecocino-' + k) : localStorage.setItem('quecocino-' + k, JSON.stringify(v)); } catch (e) { console.error(e); } };
export const recuerdo = leer;

export let datos = leer('datos', {});
let pendientes = leer('pendientes', {}), version = leer('version', 0), enviando = false, espera;
export const estado = { codigo: leer('codigo', ''), error: '' };
const oyentes = new Set();
export const alCambiar = (f) => oyentes.add(f);
const avisar = (remoto) => oyentes.forEach((f) => f(remoto));

function aplicar(base, cambios) {
  const n = { ...base };
  for (const [k, v] of Object.entries(cambios)) v === null ? delete n[k] : (n[k] = v);
  return n;
}
function anotar() { recordar('datos', datos); recordar('pendientes', pendientes); recordar('version', version); }

export function guardar(cambios) {
  datos = aplicar(datos, cambios);
  if (estado.codigo) pendientes = { ...pendientes, ...cambios };
  anotar(); avisar(false);
  clearTimeout(espera); espera = setTimeout(sincronizar, 400);
}
export const entradas = (prefijo) => Object.entries(datos).filter(([k]) => k.startsWith(prefijo)).map(([k, v]) => [k.slice(prefijo.length), v]);

export class Falla extends Error { constructor(m, codigo) { super(m); this.codigo = codigo; } }
async function rpc(nombre, cuerpo) {
  let r;
  try {
    r = await fetch(`${BASE}/rest/v1/rpc/${nombre}`, { method: 'POST', headers: { apikey: CLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(20000) });
  } catch { throw new Falla('No hay internet. Probá de nuevo en un ratito.', 0); }
  if (r.ok) return r.json();
  const m = (await r.json().catch(() => ({}))).message ?? '';
  if (/ya hay una cocina/.test(m)) throw new Falla('Ya hay una cocina creada. Entrá con el código que tiene la otra persona.', 409);
  if (/no hay mas lugar/.test(m)) throw new Falla('Se llenó el lugar compartido. Borrá recetas de internet que no uses.', 413);
  if (r.status === 404) throw new Falla('Falta preparar la base de datos (paso 1 del README).', 404);
  throw new Falla('No pude guardar en la nube.', r.status);
}

function recibir(r) {
  if (!r) throw new Falla('Ese código ya no sirve.', 401);
  if (r.version === version || !r.datos) return;
  version = r.version;
  const antes = JSON.stringify(datos);
  datos = aplicar(r.datos, pendientes);
  anotar();
  if (JSON.stringify(datos) !== antes) avisar(true);
}

export async function sincronizar() {
  if (!estado.codigo || enviando) return;
  enviando = true;
  const lote = pendientes;
  try {
    const hay = Object.keys(lote).length;
    const r = await rpc(hay ? 'cocina_guardar' : 'cocina_abrir', hay ? { p_codigo: estado.codigo, p_cambios: lote } : { p_codigo: estado.codigo, p_version: version });
    // Lo que se tocó mientras viajaba queda para la próxima.
    if (r) pendientes = Object.fromEntries(Object.entries(pendientes).filter(([k, v]) => lote[k] !== v));
    recibir(r);
    anotar();
    if (estado.error) { estado.error = ''; avisar(true); }
  } catch (e) {
    if (estado.error !== e.message) { estado.error = e.message; avisar(true); }
  } finally { enviando = false; }
  if (Object.keys(pendientes).length && !estado.error) { clearTimeout(espera); espera = setTimeout(sincronizar, 300); }
}
setInterval(() => document.visibilityState === 'visible' && sincronizar(), 8000);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sincronizar());
addEventListener('online', sincronizar);

/* ---------- la cocina compartida ---------- */
const PALABRAS = 'tomate olla canela limon sarten miel pan queso arroz horno taza menta cebolla mesa fuego plato oliva durazno harina cuchara nuez romero zapallo fideo manteca sopa batata coco laurel vainilla palta mate'.split(' ');
export function codigoNuevo() {
  const n = crypto.getRandomValues(new Uint32Array(4));
  return `${PALABRAS[n[0] % 32]}-${PALABRAS[n[1] % 32]}-${PALABRAS[n[2] % 32]}-${String(n[3] % 1e6).padStart(6, '0')}`;
}
export const codigoProlijo = (c) => c.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s_-]+/g, '-');

function conectar(codigo, r) {
  estado.codigo = codigo; estado.error = ''; recordar('codigo', codigo);
  // Lo que ya estaba cargado en este celular se suma, sin pisar lo de la cocina.
  pendientes = Object.fromEntries(Object.entries(datos).filter(([k]) => !(k in r.datos)));
  datos = { ...datos, ...r.datos }; version = r.version;
  anotar(); avisar(true); sincronizar();
}
export async function crearCocina() { const c = codigoNuevo(); conectar(c, await rpc('cocina_crear', { p_codigo: c })); }
export async function entrarCocina(texto) {
  const c = codigoProlijo(texto), r = await rpc('cocina_abrir', { p_codigo: c, p_version: 0 });
  if (!r) throw new Falla('No encontré esa cocina. Revisá el código.', 401);
  conectar(c, r);
}
export function salirCocina() { estado.codigo = ''; pendientes = {}; version = 0; recordar('codigo', null); anotar(); avisar(true); }

/* ---------- la IA ---------- */
export async function pedir(modo, cuerpo = {}) {
  if (!estado.codigo) throw new Falla('Para usar la IA y buscar en internet, primero creá la cocina compartida en Ajustes.', 401);
  let r;
  try {
    r = await fetch(SERVIDOR, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codigo: estado.codigo, modo, ...cuerpo }), signal: AbortSignal.timeout(110000) });
  } catch (e) {
    throw new Falla(e.name === 'TimeoutError' ? 'Tardó demasiado. Probá de nuevo.' : navigator.onLine ? 'No pude hablar con el servidor. Puede faltar el paso 2 del README.' : 'No hay internet.', 0);
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error(modo, r.status, d.detalle ?? '');
    throw new Falla(r.status === 429 ? 'Se terminaron las consultas gratis de la IA por ahora. Tu heladera y las recetas guardadas siguen andando.' : r.status === 404 ? 'Falta publicar la función "cocina" (paso 2 del README).' : d.error ?? 'Algo falló en el servidor.', r.status);
  }
  return d;
}
