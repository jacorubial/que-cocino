// Pruebas de la lógica: node herramientas/probar.mjs
import assert from 'node:assert/strict';
import * as L from '../js/logica.js';
import { RECETAS } from '../js/recetas.js';
import { CATALOGO, esAnimal, clave } from '../js/ingredientes.js';
const nota = (t) => L.leerNota(t).map((i) => `${i.n}|${i.c}`);
assert.deepEqual(nota('Tengo 3 huevos, medio zapallito y arroz integral'), ['huevos|3', 'zapallito|medio', 'arroz integral|'].map((x) => x.replace('huevos', nota('huevos')[0].split('|')[0])));
assert.deepEqual(nota('1/2 kg de papas\n2 latas de atún; leche 1 litro'), ['papa|1/2 kg', 'atún|2 latas', 'leche|1 litro']);
assert.deepEqual(nota('queso cremoso 200 g, una docena de huevos, dulce de leche, 1,5 kg de pollo'), ['queso cremoso|200 g', 'huevo|una docena', 'dulce de leche|', 'pollo|1,5 kg']);
assert.deepEqual(nota('uvas, limones, unos fideos, kale'), ['uva|', 'limón|', 'fideos|', 'kale|']);
assert.equal(L.escalar('1/2 taza', 2), '1'  + ' taza'); assert.equal(L.escalar('1 y 1/2 taza', 2), '3 taza');
assert.equal(L.escalar('3', 0.5), '1 y 1/2'); assert.equal(L.escalar('200 g', 1.5), '300 g'); assert.equal(L.escalar('un puñado', 2), 'un puñado');
const el = { veg: false }, ella = { veg: true };
const r = (id) => RECETAS.find((x) => x.id === id);
const mesa = L.reunir([ella]), dos = L.reunir([el, ella]);
assert.equal(L.adaptar(r('bife-ensalada'), mesa), null);
assert(!L.adaptar(r('carbonara'), mesa).ingredientes.some((i) => i.n === 'panceta'));
assert(L.adaptar(r('carbonara'), dos).ingredientes.some((i) => i.n === 'panceta' && i.soloCarne));
assert.deepEqual(L.adaptar(r('carbonara'), mesa).ingredientes.at(-1), { n: 'champiñones', o: ['zapallito'], esVeggie: 1 });
// Ninguna receta puede ofrecerle carne a la persona vegetariana.
for (const x of RECETAS) { const a = L.adaptar(x, mesa); if (a) for (const i of a.ingredientes) for (const o of [i.n, ...(i.o ?? [])]) assert(!esAnimal(o), `${x.id}: ${o}`); }
for (const [m, malo] of [['g', 'fideos'], ['l', 'leche'], ['h', 'huevo'], ['n', 'nueces']]) for (const x of RECETAS) assert(!L.adaptar(x, { veg: false, evita: [m] })?.ingredientes.some((i) => i.n === malo), x.id + m);
const basicos = new Set(['sal', 'aceite', 'pimienta']);
const tengo = new Map([['zapallito', { v: L.hoy() }], ['huevo', { v: '2099-01-01' }], ['cebolla', { v: '2099-01-01' }]]);
const c = L.comparar(r('revuelto-zapallitos'), tengo, basicos);
assert.equal(L.grupo(c), 'ya'); assert.equal(c.pronto, 1);
assert.equal(L.grupo(L.comparar(r('carbonara'), new Map(), basicos)), 'comprar');
assert.deepEqual(L.comparar(r('carbonara'), new Map(), basicos).faltan.map((i) => i.n), ['fideos', 'panceta', 'huevo', 'queso rallado']);
assert(L.pasaFiltros(r('pizza-pan'), { sin: ['horno'] })); assert(!L.pasaFiltros(r('pizza-pan'), { sin: ['horno', 'microondas'] })); assert(!L.pasaFiltros(r('sopa-zapallo'), { sin: ['licuadora'] }));
const web = (n) => L.deInternet({ link: 'https://x/' + n, nombre: 'x', vegetariana: true, ingredientes: [{ nombre: n }], pasos: [] }).veg;
for (const n of ['caldo de pollo', 'panceta ahumada', 'pechugas de pollo', 'atún al natural', 'jamón crudo', 'gelatina sin sabor', 'conejo', 'anchoas', 'carnes']) assert.equal(web(n), false, n);
for (const n of ['milanesas de soja', 'caldo de verduras', 'lentejas', 'huevos', 'carne de soja']) assert.equal(web(n), true, n);
assert.deepEqual(L.consultas(tengo), ['zapallito huevo', 'zapallito', 'huevo']);
// Todo ingrediente del catálogo se encuentra a sí mismo.
for (const n of CATALOGO.keys()) assert.equal(clave(n), n);
console.log('Todo bien');
