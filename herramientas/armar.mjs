// Convierte recetas.txt en js/recetas.js y avisa si algo no cierra. Uso: node herramientas/armar.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { buscar, esAnimal, CATALOGO } from '../js/ingredientes.js';
const raiz = new URL('..', import.meta.url);
// Fotos libres de Wikimedia Commons, guardadas en img/platos (grande y chica), con su autor.
const fotos = JSON.parse(readFileSync(new URL('fotos.json', import.meta.url)));
const recetas = [], quejas = [];
for (const l of readFileSync(new URL('recetas.txt', import.meta.url), 'utf8').split('\n')) {
  const r = recetas.at(-1), t = l[0], resto = l.slice(1).trim();
  if (t === '@') {
    const [id, nombre, tipo, minutos, dificultad, porciones, equipo, , marcas = ''] = resto.split('|');
    recetas.push({ id, nombre, tipo: tipo === 'D' ? 'dulce' : 'salado', minutos: +minutos, dificultad: +dificultad, porciones: +porciones, equipo: equipo.replace('-', ''), marcas, ingredientes: [], pasos: [] });
  } else if (t === '=') {
    r.ingredientes = resto.split(';').map((x) => {
      const opcional = x.endsWith('?');
      const [n, cantidad = ''] = x.replace(/\?$/, '').split(':');
      const opciones = n.split('/');
      for (const o of opciones) if (!CATALOGO.has(o)) quejas.push(`${r.id}: no conozco "${o}" (¿${buscar(o)?.nombre}?)`);
      return { n: opciones[0], ...(opciones.length > 1 && { o: opciones.slice(1) }), ...(cantidad && { c: cantidad }), ...(opcional && { op: 1 }) };
    });
  } else if (t === '>') {
    const m = resto.match(/\{([\d.]+)\}$/);
    r.pasos.push({ t: resto.replace(/\s*\{[\d.]+\}$/, ''), ...(m && { m: +m[1] }) });
  } else if (t === '~') {
    const [saca, como, pone] = resto.split('|');
    r.veggie = { saca: saca.split(','), como, ...(pone && { pone: pone.split('/') }) };
    for (const s of [...r.veggie.saca, ...(r.veggie.pone ?? [])]) if (!CATALOGO.has(s)) quejas.push(`${r.id}: veggie "${s}"`);
  }
}
const ids = new Set();
for (const r of recetas) {
  if (ids.has(r.id)) quejas.push('repetida ' + r.id); ids.add(r.id);
  if (fotos[r.id] && ['', '-m'].every((t) => existsSync(new URL(`img/platos/${r.id}${t}.webp`, raiz)))) r.foto = 1; else quejas.push(r.id + ': sin foto');
  const carnes = r.ingredientes.filter((i) => !i.op && [i.n, ...(i.o ?? [])].every(esAnimal)).map((i) => i.n);
  r.veg = !r.ingredientes.some((i) => [i.n, ...(i.o ?? [])].some(esAnimal));
  if (r.veg && r.veggie) quejas.push(r.id + ': ya es vegetariana');
  if (r.veggie && carnes.some((c) => !r.veggie.saca.includes(c))) quejas.push(`${r.id}: la versión veggie deja ${carnes}`);
  if (r.pasos.length < 3) quejas.push(r.id + ': pocos pasos');
  // Los minutos de los pasos no deberían superar por mucho el total anunciado.
  const suma = r.pasos.reduce((s, p) => s + (p.m ?? 0), 0);
  if (suma > r.minutos * 1.15) quejas.push(`${r.id}: pasos ${suma} min, anuncia ${r.minutos}`);
}
writeFileSync(new URL('js/recetas.js', raiz), '// Generado por herramientas/armar.mjs: no editar a mano.\nexport const RECETAS = [\n' + recetas.map((r) => JSON.stringify(r)).join(',\n') + '\n];\n');
writeFileSync(new URL('img/creditos.json', raiz), JSON.stringify(Object.fromEntries(Object.entries(fotos).map(([id, f]) => [id, { autor: f.autor, lic: f.lic, url: f.url }])), null, 1) + '\n');
const cuenta = (f) => recetas.filter(f).length;
console.log(`${recetas.length} recetas · ${cuenta((r) => r.tipo === 'dulce')} dulces · ${cuenta((r) => r.veg)} vegetarianas · ${cuenta((r) => r.veggie)} con versión veggie · ${cuenta((r) => r.foto)} con foto`);
if (quejas.length) console.log(quejas.join('\n'));
