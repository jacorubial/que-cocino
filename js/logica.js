// Cuentas de la app, sin pantalla: qué tenemos, qué falta y qué receta le sirve a quién.
import { buscar, clave, esAnimal, tiene, normal } from './ingredientes.js';

const DIA = 864e5;
export const hoy = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const sumarDias = (iso, n) => new Date(Date.parse(iso) + n * DIA).toISOString().slice(0, 10);
export const faltanDias = (iso) => Math.round((Date.parse(iso) - Date.parse(hoy())) / DIA);

/* ---------- lo que se escribe ---------- */
const NUMERO = '(?:\\d+ y \\d/\\d|\\d+/\\d+|\\d+(?:[.,]\\d+)?|½|¼|¾|medi[oa]|un[oa]?|dos|tres|cuatro|cinco|seis|media docena(?: de)?|una docena(?: de)?|docena(?: de)?)';
const UNIDAD = '(?:kilos?|kgs?|gramos|grs?|g|litros?|lts?|l|ml|cc|paquetes?|latas?|cajas?|cajitas?|atados?|bolsas?|potes?|frascos?|sobres?|docenas?|dientes?|fetas?|botellas?|planchas?|tazas?|bandejas?|maples?)';
const DELANTE = new RegExp(`^(${NUMERO}(?:\\s*${UNIDAD}(?![a-zñáéíóú]))?|${UNIDAD}(?= de ))(?:\\s+de)?\\s+(.+)$`, 'i');
const DETRAS = new RegExp(`^(.+?)\\s*[:x(-]?\\s*(${NUMERO}(?:\\s*${UNIDAD})?)\\)?$`, 'i');
export function leerNota(nota) {
  const vistos = new Map();
  for (let t of String(nota).split(/[\n;•]|,(?!\d)|\.(?:\s|$)|\s+y\s+(?!\d\/)/)) {
    t = t.replace(/^[\s*·-]+/, '').replace(/^(tengo|hay|compr[eé]|algo de|un poco de|unos|unas|el|la|los|las)\s+/i, '').trim();
    if (!t) continue;
    const m = t.match(DELANTE), d = !m && t.match(DETRAS);
    const nombre = (m ? m[2] : d ? d[1] : t).trim(), c = m ? m[1] : d ? d[2] : '';
    const conocido = buscar(nombre);
    vistos.set(clave(nombre), { n: conocido ? prolijo(nombre, conocido) : nombre.toLowerCase(), c: c.replace(/ de$/i, '').toLowerCase() });
  }
  return [...vistos.values()];
}
// Si escribieron algo más preciso que el catálogo ("arroz integral"), se respeta.
const prolijo = (texto, i) => (normal(texto) === normal(i.nombre) ? i.nombre : texto.toLowerCase());

export function itemNuevo(n, c = '', extra = {}) {
  const i = buscar(n), lugar = extra.lugar ?? i?.lugar ?? 'A';
  return { n, c, lugar, v: sumarDias(hoy(), i?.dias ?? 30), ...extra };
}

/* ---------- quién come ---------- */
// Cada persona: veg (sin carne ni pescado), vegana (además sin lácteos, huevo ni miel) y evita (g, l, h, n).
export const sinCarne = (p) => !!(p.veg || p.vegana);
export const evitaDe = (p) => [...new Set([...(p.evita ?? []), ...(p.vegana ? ['l', 'h', 'm'] : [])])];
export const reunir = (personas) => ({
  veg: personas.some(sinCarne), mixto: personas.some(sinCarne) && !personas.every(sinCarne),
  evita: [...new Set(personas.flatMap(evitaDe))],
});

// Deja la receta como la puede comer esa mesa. Devuelve null si no hay forma.
export function adaptar(r, mesa) {
  if (mesa.veg && !r.veg && !r.veggie) return null;
  const veggie = mesa.veg && !r.veg;
  const cambios = [], ingredientes = [], todos = veggie && r.veggie.pone ? [...r.ingredientes, { n: r.veggie.pone[0], o: r.veggie.pone.slice(1), esVeggie: 1 }] : r.ingredientes;
  for (const i of todos) {
    if (veggie && r.veggie.saca.includes(i.n)) { if (mesa.mixto && !mesa.evita.some((e) => tiene(i.n, e))) ingredientes.push({ ...i, soloCarne: 1, op: 1 }); continue; }
    const opciones = [i.n, ...(i.o ?? [])].filter((o) => !(mesa.veg && esAnimal(o)) && !mesa.evita.some((e) => tiene(o, e)));
    if (opciones[0] !== i.n && !i.esVeggie) cambios.push({ n: i.n, por: opciones[0] });
    if (opciones.length) ingredientes.push({ ...i, n: opciones[0], o: opciones.slice(1) });
    else if (!i.op) return null;
  }
  return { ...r, ingredientes, cambios, usaVeggie: veggie };
}

// En una casa cada uno come distinto: la receta aparece si le sirve al menos a una persona, y dice a quiénes.
export function paraQuienes(r, gente) {
  let si = [], receta = null;
  for (const p of gente) { const a = adaptar(r, reunir([...si, p])); if (a) { si = [...si, p]; receta = a; } }
  return receta && { receta, si, no: gente.filter((p) => !si.includes(p)) };
}
// Los pasos nombran los ingredientes originales: donde aparece uno que no va, se aclara ahí mismo.
export function aclararPasos(base, r) {
  if (!r.cambios?.length) return r;
  const usa = porPaso(base);
  return { ...r, pasos: r.pasos.map((p, k) => {
    const van = r.cambios.filter((c) => usa[k].some((i) => i.n === c.n));
    return van.length ? { ...p, ojo: van.map((c) => (c.por ? `Usá ${c.por} en lugar de ${c.n}.` : `Sin ${c.n}.`)).join(' ') } : p;
  }) };
}
// Lo primero que esa persona no puede comer de una receta.
export function motivo(r, p) {
  const m = reunir([p]), malo = (o) => (m.veg && !r.veggie && esAnimal(o)) || m.evita.some((e) => tiene(o, e));
  return r.ingredientes.find((i) => !i.op && [i.n, ...(i.o ?? [])].every(malo))?.n;
}

/* ---------- qué falta ---------- */
// Cosas que se resuelven con otras que ya están.
const CUBRE = { 'harina leudante': ['harina', 'polvo de hornear'], leche: ['leche en polvo'], 'queso cremoso': ['mozzarella'], ajo: ['ajo en polvo'] };
export function comparar(receta, tengo, basicos) {
  const hay = (n) => { const k = clave(n); return tengo.has(k) || basicos.has(k) || !!CUBRE[k]?.every((x) => tengo.has(x)); };
  const res = { tengo: [], faltan: [], opcionales: [], pronto: 0 };
  for (const i of receta.ingredientes) {
    const cual = [i.n, ...(i.o ?? [])].find(hay);
    if (cual) {
      res.tengo.push({ ...i, cual });
      const item = tengo.get(clave(cual));
      if (item?.v && faltanDias(item.v) <= 2) res.pronto++;
    } else (i.op ? res.opcionales : res.faltan).push(i);
  }
  return res;
}
export function grupo(c) {
  if (!c.faltan.length) return 'ya';
  return c.faltan.length <= 2 && c.tengo.length ? 'casi' : 'comprar';
}

const NOMBRE_EQUIPO = { h: 'horno', m: 'microondas', l: 'licuadora', s: 'sartén', o: 'olla' };
export const equipo = (r) => (Array.isArray(r.equipo) ? r.equipo : [...(r.equipo ?? '')].map((x) => NOMBRE_EQUIPO[x]));
export function pasaFiltros(r, f) {
  if (f.tipo && r.tipo !== f.tipo) return false;
  if (f.minutos && r.minutos > f.minutos) return false;
  if (f.dificultad && r.dificultad > f.dificultad) return false;
  if (f.vianda && !r.marcas?.includes('v')) return false;
  const pide = equipo(r).filter((e) => ['horno', 'microondas', 'licuadora'].includes(e)), hay = (e) => !f.sin?.includes(e);
  // "horno y microondas" quiere decir que sirve cualquiera de los dos.
  if (pide.includes('horno') && pide.includes('microondas')) return (hay('horno') || hay('microondas')) && pide.every((e) => e !== 'licuadora' || hay(e));
  return pide.every(hay);
}

/* ---------- cantidades ---------- */
const FRACCIONES = [[0.25, '1/4'], [1 / 3, '1/3'], [0.5, '1/2'], [2 / 3, '2/3'], [0.75, '3/4']];
export function escalar(cantidad, factor) {
  if (!cantidad || factor === 1) return cantidad ?? '';
  return cantidad.replace(/^(?:(\d+) y (\d)\/(\d)|(\d+)\/(\d+)|(\d+(?:[.,]\d+)?))/, (t, e, a, b, c, d, n) => {
    const v = (e ? +e + a / b : c ? c / d : +n.replace(',', '.')) * factor;
    if (v >= 20) return String(Math.round(v / 5) * 5);
    const entero = Math.floor(v + 0.04), resto = v - entero;
    if (resto < 0.1 && entero) return String(entero);
    const f = FRACCIONES.reduce((x, y) => (Math.abs(y[0] - resto) < Math.abs(x[0] - resto) ? y : x))[1];
    return entero ? `${entero} y ${f}` : f;
  });
}

/* ---------- recetas de internet ---------- */
export const idWeb = (link) => 'w' + [...link].reduce((h, c) => (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0, 5381).toString(36);
export function deInternet(x) {
  const n = (v, a, b, si) => Math.min(b, Math.max(a, Math.round(Number(v)) || si));
  const ingredientes = (x.ingredientes ?? []).slice(0, 40).map((i) => ({ n: String(i.nombre).slice(0, 80), c: String(i.cantidad ?? '').slice(0, 60), ...(i.opcional && { op: 1 }) }));
  return {
    id: idWeb(x.link), nombre: String(x.nombre).slice(0, 90), link: x.link, sitio: x.sitio, imagen: x.foto || '',
    tipo: x.dulce ? 'dulce' : 'salado', minutos: x.minutos ? n(x.minutos, 1, 900, 30) : 0, dificultad: x.dificultad ? n(x.dificultad, 1, 3, 2) : 0, porciones: n(x.porciones, 1, 20, 2),
    equipo: Array.isArray(x.equipo) ? x.equipo.slice(0, 6) : [], ingredientes,
    pasos: (x.pasos ?? []).slice(0, 30).map((p) => ({ t: String(p.texto).slice(0, 600), ...(p.minutos > 0 && { m: Math.min(600, +p.minutos) }) })),
    // Tienen que coincidir la IA y nuestro catálogo. Sin datos, no se promete.
    veg: x.vegetariana === true && ingredientes.length > 0 && !ingredientes.some((i) => esAnimal(i.n)),
    ...(x.soloLink && { soloLink: 1 }), ...(x.cruda && { cruda: 1 }),
  };
}

const DULCES = ['banana', 'manzana', 'frutilla', 'naranja', 'limón', 'pera', 'durazno', 'arándanos', 'chocolate', 'dulce de leche', 'avena', 'yogur', 'ricota', 'coco rallado', 'nueces', 'cacao'];
// Qué buscar según lo que hay: primero lo que se está por pasar.
export function consultas(tengo, { veg, tipo } = {}) {
  const items = [...tengo].filter(([k]) => (tipo === 'dulce' ? DULCES.includes(k) : tiene(k, '*')) && !(veg && esAnimal(k)))
    .sort((a, b) => (a[1].v < b[1].v ? -1 : 1)).map(([k]) => k);
  if (tipo === 'dulce') return items.slice(0, 3).flatMap((k, i) => (i ? [k] : [`postre ${k}`, k]));
  const [a, b, c] = items;
  return [a && b && `${a} ${b}`, a, b, c].filter(Boolean);
}

// Qué ingredientes nombra cada paso. La cantidad va solo la primera vez, para no repetirla.
const llana = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const formas = (p) => `${p}(?:s|es)?`;
const dice = (t, p) => new RegExp(`(?<![a-z])${p}(?![a-z])`).test(t);
const APODOS = { 'pure de tomate': 'tomate', 'dulce de leche': null, 'crema de leche': 'crema', 'queso crema': null, 'leche de coco': 'coco', 'polvo de hornear': 'polvo', 'masa de tarta': 'masa|discos?', 'aceite de oliva': 'aceite' };
export function porPaso(r) {
  const vistos = new Set();
  const lista = r.ingredientes.map((i) => ({ i, nombres: [i.n, ...(i.o ?? [])].map(llana) }));
  return r.pasos.map((p) => {
    let t = llana(p.t).replace(/\bsala(l[oa]s?)?\b/g, 'sal');
    // Primero los nombres completos, que se tachan del texto: así "pan rallado" no cuenta como "pan".
    const enteros = new Set();
    for (const { i, n } of lista.flatMap(({ i, nombres }) => nombres.map((n) => ({ i, n }))).sort((a, b) => b.n.length - a.n.length)) {
      const patron = n.split(' ').map((w) => (w.length > 2 ? formas(w.replace(/(?<=[^aeiou])es$|s$/, '')) : w)).join(' ');
      if (dice(t, patron)) { enteros.add(i); if (n.includes(' ')) t = t.replace(new RegExp(patron, 'g'), '·'); }
    }
    const usa = lista.filter(({ i, nombres }) => enteros.has(i) || nombres.some((n) => {
      if (!n.includes(' ')) return false;
      const corto = n in APODOS ? APODOS[n] : n.split(' ')[0].replace(/s$/, '');
      return corto && !lista.some((x) => x.i !== i && x.nombres.includes(corto)) && dice(t, formas(`(?:${corto})`));
    })).map(({ i }) => { const primera = !vistos.has(i); vistos.add(i); return { ...i, c: primera ? i.c : '' }; });
    return usa;
  });
}
