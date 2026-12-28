import { RECETAS } from './recetas.js';
import { CATALOGO, LUGARES, EVITABLES, REEMPLAZOS, buscar, clave, normal, consejoSirve } from './ingredientes.js';
import * as L from './logica.js';
import * as D from './datos.js';
import { dibujo, plato, ICONOS } from './dibujos.js';
import { el, boton, ficha, ventana, aviso, mayus, juntar, plural } from './util.js';
import * as I from './instalar.js';
import { cocinar, barraRelojes } from './cocinar.js';

const app = document.getElementById('app'), barra = document.getElementById('barra');

/* ---------- lo que hay ---------- */
const tengo = () => new Map(D.entradas('h:'));
const yo = () => D.recuerdo('yo', '');
const compartida = () => !!D.estado.codigo && !!D.datos['a:compartida'];
const personas = () => D.entradas('p:').map(([id, p]) => ({ id, ...p }));
const ajustes = () => ({ basicos: [...CATALOGO.values()].filter((i) => i.marcas.includes('b')).map((i) => i.nombre), sin: [], ...D.datos['a:ajustes'] });
const deWeb = () => D.entradas('w:').map(([, r]) => r);
const todas = () => [...RECETAS, ...deWeb()];
const receta = (id) => RECETAS.find((r) => r.id === id) ?? D.datos['w:' + id];
const favorita = (id) => !!D.datos['f:' + id];

const sesion = { comen: D.recuerdo('comen', null), filtros: D.recuerdo('filtros', {}), idea: 'todas', busca: '', masFiltros: false, vistas: {} };
const comensales = () => { const p = personas(), s = p.filter((x) => sesion.comen?.includes(x.id)); return s.length ? s : p; };
const contarMesa = () => comensales().map((p) => `${p.nombre} (${comeAsi(p)})`).join(', ');
const comeAsi = (p) => [p.vegana ? 'vegana/o' : p.veg && 'vegetariana/o', ...(p.evita ?? []).map((e) => (e === 'g' ? 'celíaca/o, sin TACC' : EVITABLES[e].toLowerCase()))].filter(Boolean).join(', ') || 'come de todo';
const listaTengo = () => [...tengo().values()].map((i) => i.n + (i.c ? ` (${i.c})` : ''));

// Receta adaptada a quienes comen, con lo que falta. null si no le sirve a nadie.
function mirar(r, gente = comensales(), t = tengo(), b = new Set(ajustes().basicos)) {
  const q = L.paraQuienes(r, gente);
  if (!q) return null;
  const a = q.receta, c = L.comparar(a, t, b);
  return { r: a, c, si: q.si, no: q.no, grupo: r.soloLink || r.cruda ? 'web' : L.grupo(c) };
}
const mirarTodas = (lista) => { const g = comensales(), t = tengo(), b = new Set(ajustes().basicos); return lista.map((r) => mirar(r, g, t, b)).filter((x) => x && !(sesion.filtros.juntos && x.no.length)); };
const nombres = (l) => juntar(l.map((p) => p.nombre));
const distintos = (g = comensales()) => new Set(g.map(comeAsi)).size > 1;

function agregar(items) {
  const cambios = {};
  for (const i of items) { const k = 'h:' + clave(i.n); cambios[k] = { ...D.datos[k], ...L.itemNuevo(i.n, i.c) }; }
  D.guardar(cambios);
}
function aCompras(items) {
  const cambios = {};
  for (const i of items) { const k = clave(i.n); if (!D.datos['c:' + k]) cambios['c:' + k] = { n: i.n, c: i.c ?? '', ok: false }; }
  const n = Object.keys(cambios).length;
  if (n) D.guardar(cambios);
  aviso(n ? `${plural(n, 'cosa va', 'cosas van')} a la lista de compras` : 'Ya estaba en la lista', ['Ver lista', () => ir('#/compras')]);
}

/* ---------- navegación ---------- */
const PESTANAS = [['#/', 'Heladera', 'heladera'], ['#/cocinar', 'Cocinar', 'olla'], ['#/ideas', 'Ideas', 'idea'], ['#/compras', 'Compras', 'bolsa'], ['#/semana', 'Semana', 'semana']];
const ir = (ruta) => (location.hash === ruta ? navegar() : (location.hash = ruta));
const alturas = {};
let rutaActual = '';
function mostrar(clase, ...hijos) { app.className = clase; app.replaceChildren(...hijos.flat(9).filter(Boolean)); }
function encabezado(titulo, bajada, ...acciones) {
  return el('header', { className: 'encabezado' }, el('div', {}, el('h1', {}, titulo), bajada && el('p', {}, bajada)), acciones,
    el('button', { type: 'button', className: 'redondo perfil', 'aria-label': 'Tu perfil', onclick: miPerfil }, mayus(D.datos['p:' + yo()]?.nombre ?? '')[0]),
    el('a', { href: '#/ajustes', className: 'redondo', 'aria-label': 'Menú', svg: ICONOS.menu }));
}
function navegar() {
  const ruta = location.hash || '#/', cambia = ruta !== rutaActual;
  if (cambia) { alturas[rutaActual] = scrollY; rutaActual = ruta; }
  const [, donde, id] = ruta.split('/');
  for (const a of barra.children) a.getAttribute('href') === (donde === 'receta' ? sesion.desde : ruta) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  if (donde !== 'receta' && donde !== 'ajustes') sesion.desde = ruta;
  const y = scrollY;
  const bienvenida = !D.datos['p:' + yo()];
  document.body.classList.toggle('sin-barra', bienvenida);
  if (bienvenida) return pantallaBienvenida();
  ({ cocinar: pantallaCocinar, ideas: pantallaIdeas, compras: pantallaCompras, semana: pantallaSemana, ajustes: pantallaAjustes, receta: () => pantallaReceta(id) }[donde] ?? pantallaHeladera)();
  scrollTo(0, cambia ? (donde === 'receta' ? 0 : alturas[ruta] ?? 0) : y);
}
addEventListener('hashchange', () => { document.querySelector('body > .aviso')?.remove(); navegar(); });
let atrasado = false;
D.alCambiar((remoto) => {
  // Si alguien está escribiendo, la pantalla espera para no sacarle el teclado.
  const activo = document.activeElement;
  if (remoto && (/^(INPUT|TEXTAREA)$/.test(activo?.tagName) && app.contains(activo))) { atrasado = true; return; }
  navegar();
});
app.addEventListener('focusout', () => setTimeout(() => { if (atrasado) { atrasado = false; navegar(); } }, 300));

/* ---------- bienvenida y heladera compartida ---------- */
const otros = () => personas().filter((p) => p.id !== yo());
let invitado = null; // { gente, entrar } cuando llega con un link
const conCarga = async (e, f) => { const b = e.currentTarget; b.disabled = true; try { await f(); } catch (x) { console.error(x); aviso(x.message); } if (b.isConnected) b.disabled = false; };
const interruptor = (texto, activo, onchange, bajada) => el('label', { className: 'interruptor' }, el('span', {}, texto, bajada && el('small', {}, bajada)), el('input', { type: 'checkbox', role: 'switch', checked: activo, onchange }));
// Lo que se va contestando al entrar: 1) nombre e invitación, 2) cómo comés. Se pregunta una sola vez.
const alta = { paso: 1, invitan: false, codigo: '', p: { nombre: '', veg: false, vegana: false, evita: [] } };
function pantallaBienvenida() {
  const { p } = alta, cambiar = (c) => { Object.assign(alta, c); pantallaBienvenida(); };
  // Quien ya estaba (cambió de celular o reinstaló) se elige de la lista.
  const conocidos = invitado?.gente ?? personas();
  const entrar = (id, datos) => {
    D.recordar('yo', id); const inv = invitado; invitado = null;
    if (inv) inv.entrar();
    D.guardar({ ...(datos && { ['p:' + id]: datos }), ...(inv && { 'a:compartida': true }) });
    ir('#/');
    if (inv) aviso('Ya estás en la heladera compartida');
  };
  const seguir = async () => {
    p.nombre = p.nombre.trim();
    if (!p.nombre) return aviso('Poné tu nombre');
    if (alta.invitan && !invitado) { if (!alta.codigo.trim()) return aviso('Escribí el código o abrí el link que te mandaron'); invitado = await D.mirarCocina(alta.codigo); }
    cambiar({ paso: 2 }); scrollTo(0, 0);
  };
  const casa = invitado && `Te invitaron a la heladera de ${juntar(invitado.gente.map((x) => x.nombre)) || 'tu casa'}.`, si = alta.invitan || !!invitado;
  const yaEstabas = conocidos.length > 0 && el('div', { className: 'grupo' }, el('span', {}, '¿Ya estabas?'), conocidos.map((x) => ficha(`Soy ${x.nombre}`, false, () => entrar(x.id))));
  mostrar('bienvenida',
    el('div', { className: 'saludo' }, el('div', { className: 'verduras', svg: ['tomate', 'huevo', 'zanahoria', 'queso cremoso', 'palta', 'fideos'].map((n) => dibujo(n)).join('') }), el('h1', {}, '¿Qué cocino?'),
      el('p', {}, casa || 'Contame qué tenés en la heladera y te digo qué podés cocinar.')),
    alta.paso === 1 ? el('form', { className: 'tarjeta', onsubmit: (e) => { e.preventDefault(); conCarga({ currentTarget: e.submitter ?? e.target }, seguir); } }, el('h2', {}, 'Empecemos'),
      el('label', {}, '¿Cómo te llamás?', el('input', { maxLength: 20, value: p.nombre, placeholder: 'Tu nombre', autocomplete: 'given-name', oninput: (e) => (p.nombre = e.target.value) })),
      el('p', { className: 'pregunta' }, '¿Te invitaron a una heladera?'),
      el('div', { className: 'grupo' }, ficha('No', !si, () => { invitado = null; cambiar({ invitan: false }); }), ficha('Sí, me invitaron', si, () => cambiar({ invitan: true }))),
      si && !invitado && el('label', {}, 'Código de la heladera', el('input', { value: alta.codigo, placeholder: 'tomate-olla-canela-123456', autocapitalize: 'none', autocomplete: 'off', oninput: (e) => (alta.codigo = e.target.value) }), el('small', {}, 'Si tenés el link, abrilo y entrás sin escribir el código.')),
      el('button', { className: 'principal' }, 'Seguir'), yaEstabas,
      !si && el('p', { className: 'nota' }, 'Funciona sin internet. Las fotos con IA, Ollita y la búsqueda de recetas sí lo necesitan.'))
      : el('section', { className: 'tarjeta' }, el('h2', {}, `${p.nombre}, ¿cómo comés?`), formaDeComer(p, (c) => { Object.assign(p, c); pantallaBienvenida(); }),
        boton(invitado ? 'Entrar a la heladera' : 'Empezar', () => entrar(Date.now().toString(36), { ...p }), 'principal'),
        el('p', { className: 'nota' }, 'Se pregunta una sola vez. Después lo cambiás tocando tu inicial, arriba.'), yaEstabas, boton('Volver', () => cambiar({ paso: 1 }), 'simple')));
}
const enlace = () => location.origin + location.pathname + '#cocina=' + D.estado.codigo;
async function mandarLink() {
  const text = `Sumate a mi heladera en ¿Qué cocino? Abrí el link, poné tu nombre e instalá la app:\n${enlace()}`;
  try { navigator.share ? await navigator.share({ text }) : (await navigator.clipboard.writeText(text), aviso('Link copiado')); } catch { /* canceló */ }
}
async function compartir(e) {
  const b = e.target, si = b.checked;
  b.disabled = true;
  try {
    if (si) {
      if (!D.estado.codigo) await D.crearCocina();
      D.guardar({ 'a:compartida': true });
      ventana('Heladera compartida', [el('p', {}, 'Mandale este link a quien vive con vos. Lo abre, pone su nombre, instala la app y queda en la misma heladera.'), el('p', { className: 'codigo chico' }, enlace()), boton('Mandar el link', mandarLink, 'principal'), el('p', { className: 'nota' }, 'Quien tenga el link puede ver y cambiar la heladera: mandalo solo a tu casa.')]);
    } else if (!otros().filter((p) => !p.sinCelular).length) D.guardar({ 'a:compartida': null });
    else if (confirm('¿Salir de la heladera compartida? Te quedás con una copia para vos. Los demás la siguen usando.')) await D.salirCocina(yo());
  } catch (x) { aviso(x.message); }
  navegar();
}
async function aceptarInvitacion(codigo) {
  try {
    if (D.codigoProlijo(codigo) === D.estado.codigo) return;
    const inv = await D.mirarCocina(codigo);
    if (!D.datos['p:' + yo()]) { invitado = inv; return navegar(); }
    const mio = D.datos['p:' + yo()], de = juntar(inv.gente.map((p) => p.nombre)) || 'tu casa';
    const d = ventana('Te invitaron', [el('p', {}, `¿Entrar a la heladera de ${de}? Lo que ya cargaste se suma a la de ellos.`),
      boton('Entrar', () => {
        d.close();
        // De la casa anterior viene solo esta persona, no sus convivientes.
        for (const p of otros()) delete D.datos['p:' + p.id];
        inv.entrar(); D.guardar({ ['p:' + yo()]: mio, 'a:compartida': true }); ir('#/'); aviso('Ya estás en la heladera compartida');
      }, 'principal'), boton('Ahora no', () => d.close(), 'simple')]);
  } catch (e) { aviso(e.message); }
}
function instalar() {
  if (I.puedePreguntar()) return I.preguntar().then((si) => { if (si) navegar(); });
  // En iPhone el ícono guarda la dirección que está abierta: así la app instalada ya sabe cuál es la heladera.
  if (I.iphone && D.estado.codigo) history.replaceState(null, '', '#cocina=' + D.estado.codigo);
  ventana('Instalar la app', [el('ol', { className: 'como' }, (I.iphone ? ['Abrí esta página en Safari.', 'Tocá Compartir (el cuadrado con la flecha para arriba).', 'Elegí Agregar a inicio y después Agregar.'] : ['Abrí esta página en Chrome.', 'Tocá el menú ⋮ de arriba a la derecha.', 'Elegí Instalar app o Agregar a pantalla principal.']).map((t) => el('li', {}, t))),
    el('p', { className: 'nota' }, 'Queda con su ícono, a pantalla completa y abre sin internet.')], { alCerrar: () => { if (/^#cocina=/.test(location.hash)) history.replaceState(null, '', '#/'); } });
}

/* ---------- heladera ---------- */
function pantallaHeladera() {
  const items = [...tengo()], pronto = items.filter(([, i]) => L.faltanDias(i.v) <= 2).sort((a, b) => (a[1].v < b[1].v ? -1 : 1));
  const cuando = (i) => { const d = L.faltanDias(i.v); return d < 0 ? 'revisalo' : d === 0 ? 'hoy' : d === 1 ? 'mañana' : `${d} días`; };
  const cosa = ([k, i]) => el('button', { type: 'button', className: 'cosa', svg: dibujo(i.n), onclick: () => editarItem(k) }, el('b', {}, mayus(i.n)), i.c && el('small', {}, i.c), L.faltanDias(i.v) <= 2 && el('em', {}, cuando(i)));
  const estante = (lugar) => {
    const l = items.filter(([, i]) => i.lugar === lugar).sort((a, b) => a[1].n.localeCompare(b[1].n));
    return el('section', { className: 'estante e-' + lugar }, el('h2', {}, LUGARES[lugar]), el('div', { className: 'cosas' }, l.length ? l.map(cosa) : el('p', { className: 'vacio' }, 'Nada por acá')));
  };
  const ya = items.length ? mirarTodas(todas()).filter((x) => x.grupo === 'ya').length : 0;
  mostrar('heladera',
    encabezado('La heladera', items.length ? plural(items.length, 'cosa en casa', 'cosas en casa') : 'Empecemos por cargar lo que tenés'),
    el('a', { href: '#/ajustes', className: 'dequien', svg: compartida() ? ICONOS.gente : ICONOS.heladera }, compartida() ? otros().length ? `Compartida con ${juntar(otros().map((p) => p.nombre))}` : 'Compartida: falta que entre alguien' : 'Solo tuya · Compartir'),
    !I.instalada() && !D.recuerdo('sininstalar', false) && el('div', { className: 'instalar' }, el('p', {}, 'Instalala y abrila como cualquier app.'), boton('Instalar', instalar, 'principal'), el('button', { type: 'button', className: 'cerrar', 'aria-label': 'Ahora no', onclick: () => { D.recordar('sininstalar', true); navegar(); } }, '×')),
    el('div', { className: 'cargar' }, boton('Sacar foto', elegirFoto, 'principal', ICONOS.camara), boton('Escribir', escribir, 'segundo', ICONOS.lapiz)),
    D.estado.error && el('p', { className: 'alerta' }, D.estado.error, ' Lo que cargues queda en este celular y se comparte después.'),
    pronto.length > 0 && el('section', { className: 'pronto' }, el('h2', {}, 'Usalo pronto'), el('p', {}, juntar(pronto.slice(0, 4).map(([, i]) => i.n)) + '.'), boton('Ver recetas con esto', () => ir('#/cocinar'), 'simple')),
    items.length > 0 && el('a', { href: '#/cocinar', className: 'invita' }, el('strong', {}, ya ? plural(ya, 'receta lista para hacer', 'recetas listas para hacer') : 'Ver qué puedo cocinar'), el('span', {}, 'con lo que hay en casa')),
    el('div', { className: 'mueble' }, el('i', { className: 'manija' }), estante('F'), estante('H'), estante('V')),
    el('div', { className: 'mueble alacena' }, estante('A')));
}
function editarItem(k) {
  const i = D.datos['h:' + k];
  const cambiar = (c) => D.datos['h:' + k] && D.guardar({ ['h:' + k]: { ...D.datos['h:' + k], ...c } });
  const d = ventana(mayus(i.n), [
    el('div', { className: 'dibujote', svg: dibujo(i.n) }),
    el('label', {}, 'Cuánto queda', el('input', { value: i.c, maxLength: 40, placeholder: 'Ej.: 3, medio kilo', onchange: (e) => cambiar({ c: e.target.value.trim() }) })),
    el('label', {}, 'Usar antes del', el('input', { type: 'date', value: i.v, onchange: (e) => e.target.value && cambiar({ v: e.target.value }) })),
    el('p', { className: 'nota' }, 'La fecha es una estimación. Si el envase dice otra, poné esa.'),
    el('label', {}, 'Dónde está', el('select', { onchange: (e) => cambiar({ lugar: e.target.value, ...(e.target.value === 'F' && { v: L.sumarDias(L.hoy(), 90) }) }) }, Object.entries(LUGARES).map(([v, t]) => el('option', { value: v, selected: v === i.lugar }, t)))),
    el('div', { className: 'fila' },
      boton('Se terminó', () => { d.close(); D.guardar({ ['h:' + k]: null }); aviso(`Saqué ${i.n}`, ['Deshacer', () => D.guardar({ ['h:' + k]: i })]); }, 'segundo'),
      boton('Se terminó, comprar', () => { d.close(); D.guardar({ ['h:' + k]: null }); aCompras([{ n: i.n }]); }, 'segundo')),
    boton('Preguntar sobre esto', () => { d.close(); asistente({ alimento: i.n + (i.c ? `, ${i.c}` : '') + `, en ${LUGARES[i.lugar].toLowerCase()}` }); }, 'simple'),
  ]);
}

const COMUNES = 'huevo,leche,queso cremoso,manteca,papa,cebolla,tomate,zanahoria,zapallito,morrón,ajo,lechuga,limón,banana,manzana,arroz,fideos,polenta,lentejas,harina,puré de tomate,atún,pan,pan rallado,queso rallado,yogur,crema,jamón,pollo,carne picada,tapa de tarta,avena'.split(',');
function escribir() {
  const elegidos = new Set(), hay = tengo();
  const campo = el('textarea', { rows: 3, placeholder: '3 huevos, arroz, medio zapallo, un paquete de fideos', 'aria-label': 'Escribí lo que tenés' });
  const d = ventana('¿Qué tenés?', [
    el('p', {}, 'Escribilo separado por comas, o dictalo con el micrófono del teclado.'), campo,
    el('h3', {}, 'O tocá lo más común'),
    el('div', { className: 'comunes' }, COMUNES.filter((n) => !hay.has(n)).map((n) => el('button', { type: 'button', 'aria-pressed': 'false', svg: dibujo(n), onclick: (e) => { const b = e.currentTarget, si = !elegidos.has(n); si ? elegidos.add(n) : elegidos.delete(n); b.setAttribute('aria-pressed', String(si)); } }, mayus(n)))),
    el('div', { className: 'pie' }, boton('Guardar', () => {
      const l = [...L.leerNota(campo.value), ...[...elegidos].map((n) => ({ n, c: '' }))];
      if (!l.length) return aviso('Escribí o tocá algo');
      d.close(); agregar(l); aviso(plural(l.length, 'cosa guardada', 'cosas guardadas'));
    }, 'principal'))]);
}

async function achicar(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const e = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)), c = el('canvas', { width: Math.round(img.naturalWidth * e), height: Math.round(img.naturalHeight * e) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8).split(',')[1];
  } finally { URL.revokeObjectURL(url); }
}
function elegirFoto() {
  const abrir = (camara) => { const i = el('input', { type: 'file', accept: 'image/*', multiple: !camara, ...(camara && { capture: 'environment' }), onchange: () => { if (i.files.length) { d.close(); leerFotos([...i.files].slice(0, 4)); } } }); i.click(); };
  const d = ventana('Foto de lo que tenés', [
    el('p', {}, 'Sirve la heladera abierta, la compra sobre la mesa o el ticket del súper. Que se vea todo y con luz.'),
    boton('Abrir la cámara', () => abrir(true), 'principal', ICONOS.camara), boton('Elegir de la galería (hasta 4)', () => abrir(false), 'segundo'),
    el('p', { className: 'nota' }, 'La foto se manda a la IA de Google para reconocer los alimentos. La app no la guarda.')]);
}
async function leerFotos(archivos) {
  let vivo = true;
  const d = ventana('Mirando la foto', [el('div', { className: 'cargando', svg: ICONOS.olla }), el('p', { className: 'centrado' }, 'Reconociendo lo que hay. Tarda unos segundos.')], { alCerrar: () => (vivo = false) });
  try {
    const imagenes = await Promise.all(archivos.map(achicar));
    const { alimentos = [], aviso: nota } = await D.pedir('foto', { imagenes });
    if (!vivo) return;
    d.close(); revisar(alimentos, nota);
  } catch (e) {
    if (!vivo) return;
    d.close();
    ventana('No pude leer la foto', [el('p', {}, e instanceof D.Falla ? e.message : 'Ese archivo no se pudo abrir. Probá con otra foto.'), boton('Escribirlo a mano', (x) => { x.target.closest('dialog').close(); escribir(); }, 'principal')]);
  }
}
// La IA propone y ustedes confirman.
function revisar(alimentos, nota) {
  const filas = alimentos.map((a) => ({ n: String(a.nombre), c: String(a.cantidad ?? ''), si: true, dudoso: a.dudoso }));
  const lista = el('div', { className: 'revisar' });
  const fila = (f) => el('div', { className: f.dudoso ? 'dudoso' : '' },
    el('input', { type: 'checkbox', checked: f.si, 'aria-label': 'Guardar ' + f.n, onchange: (e) => (f.si = e.target.checked) }), el('i', { svg: dibujo(f.n) }),
    el('input', { value: f.n, 'aria-label': 'Alimento', oninput: (e) => (f.n = e.target.value) }), el('input', { value: f.c, placeholder: 'cuánto', 'aria-label': 'Cantidad', oninput: (e) => (f.c = e.target.value) }));
  lista.append(...filas.map(fila));
  const d = ventana('¿Está bien?', [
    el('p', {}, filas.length ? 'Corregí lo que haga falta antes de guardar.' : 'No reconocí ningún alimento.'), nota && el('p', { className: 'nota' }, nota),
    filas.some((f) => f.dudoso) && el('p', { className: 'nota' }, 'Los marcados en amarillo son dudosos.'), lista,
    boton('Agregar otro', () => { const f = { n: '', c: '', si: true }; filas.push(f); lista.append(fila(f)); lista.lastChild.children[2].focus(); }, 'simple'),
    el('div', { className: 'pie' }, boton('Guardar en casa', () => { const l = filas.filter((f) => f.si && f.n.trim()).map((f) => ({ n: f.n.trim().toLowerCase(), c: f.c.trim() })); d.close(); if (l.length) { agregar(l); aviso(plural(l.length, 'cosa guardada', 'cosas guardadas')); } }, 'principal'))]);
}

/* ---------- tarjetas de recetas ---------- */
const tiempo = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}` : `${m} min`);
const DIFICULTAD = ['', 'Fácil', 'Media', 'Elaborada'];
// Las fotos propias están en la app en dos tamaños. Si la grande no llega, queda la chica; si no hay ninguna, el dibujo.
function imagen(r, grande) {
  const chica = r.foto ? `img/platos/${r.id}-m.webp` : r.imagen, src = [grande && r.foto && `img/platos/${r.id}.webp`, chica].filter(Boolean);
  const caja = el('div', { className: 'imagen' });
  if (r.foto && grande) caja.style.backgroundImage = `url(${chica})`;
  const img = el('img', { alt: '', loading: grande ? 'eager' : 'lazy', decoding: 'async', referrerPolicy: 'no-referrer' });
  const probar = () => { if (src.length) img.src = src.shift(); else { caja.classList.add('dibujada'); caja.innerHTML = plato(r); } };
  img.onerror = probar; caja.append(img); probar();
  return caja;
}
function tarjeta({ r, c, grupo, si, no }) {
  const falta = c.faltan.map((i) => i.n);
  return el('a', { className: 'receta', href: '#/receta/' + r.id }, imagen(r),
    el('div', {}, el('h3', {}, r.nombre), el('p', { className: 'datos' }, [r.minutos && tiempo(r.minutos), DIFICULTAD[r.dificultad], r.sitio].filter(Boolean).join(' · ')),
      grupo === 'web' ? el('p', { className: 'falta' }, r.soloLink ? 'Se abre en su página' : 'Mirá los ingredientes') : el('p', { className: falta.length ? 'falta' : 'listo' }, falta.length ? `Te falta: ${falta.length > 3 ? falta.slice(0, 2).join(', ') + ` y ${falta.length - 2} más` : juntar(falta)}` : 'Tenés todo'),
      r.usaVeggie && el('p', { className: 'veggie' }, 'Con versión veggie'),
      no.length ? el('p', { className: 'quien' }, `Para ${nombres(si)}`) : si.length > 1 && distintos(si) && el('p', { className: 'quien todos' }, 'Para todos')),
    favorita(r.id) && el('i', { className: 'favo', svg: ICONOS.corazon, title: 'Favorita' }));
}
const grilla = (l) => el('div', { className: 'grilla' }, l.map(tarjeta));
function porTandas(id, lista, de = 12) {
  const n = sesion.vistas[id] ?? de;
  return [grilla(lista.slice(0, n)), lista.length > n && boton(`Ver más (${lista.length - n})`, () => { sesion.vistas[id] = n + 12; navegar(); }, 'segundo ancho')];
}

/* ---------- cocinar ---------- */
function quienesComen() {
  const p = personas();
  if (p.length < 2) return null;
  const s = comensales().map((x) => x.id);
  return el('div', { className: 'comen' }, el('span', {}, 'Comen'), p.map((x) => ficha(x.nombre, s.includes(x.id), () => {
    const n = s.includes(x.id) ? s.filter((i) => i !== x.id) : [...s, x.id];
    if (!n.length) return aviso('Alguien tiene que comer');
    sesion.comen = n.length === p.length ? null : n; D.recordar('comen', sesion.comen); navegar();
  }, L.sinCarne(x) ? ICONOS.hoja : null)),
    distintos() && ficha('Solo lo que sirve para todos', sesion.filtros.juntos, () => { sesion.filtros = { ...sesion.filtros, juntos: !sesion.filtros.juntos }; D.recordar('filtros', sesion.filtros); navegar(); }));
}
const filtros = () => ({ ...sesion.filtros, sin: [...new Set([...(ajustes().sin ?? []), ...(sesion.filtros.sin ?? [])])] });
function panelFiltros() {
  const f = sesion.filtros;
  const poner = (c) => { sesion.filtros = { ...f, ...c }; D.recordar('filtros', sesion.filtros); sesion.vistas = {}; navegar(); };
  const grupo = (titulo, campo, ops) => el('div', { className: 'grupo' }, el('span', {}, titulo), ops.map(([v, t]) => ficha(t, (f[campo] ?? 0) === v, () => poner({ [campo]: v }))));
  const activos = [f.dificultad, f.vianda, f.sin?.length].filter(Boolean).length;
  return el('div', { className: 'filtros' },
    grupo('Tipo', 'tipo', [[0, 'Todo'], ['salado', 'Salado'], ['dulce', 'Dulce']]),
    grupo('Tiempo', 'minutos', [[0, 'Sin apuro'], [15, '15 min'], [30, '30 min'], [60, '1 hora']]),
    el('button', { type: 'button', className: 'simple', 'aria-expanded': String(sesion.masFiltros), onclick: () => { sesion.masFiltros = !sesion.masFiltros; navegar(); } }, sesion.masFiltros ? 'Menos filtros' : `Más filtros${activos ? ` (${activos})` : ''}`),
    sesion.masFiltros && [grupo('Dificultad', 'dificultad', [[0, 'Cualquiera'], [1, 'Fácil'], [2, 'Hasta media']]),
      el('div', { className: 'grupo' }, el('span', {}, 'Puedo usar'), ['horno', 'microondas', 'licuadora'].map((e) => ficha(mayus(e), !f.sin?.includes(e), () => poner({ sin: f.sin?.includes(e) ? f.sin.filter((x) => x !== e) : [...(f.sin ?? []), e] })))),
      el('div', { className: 'grupo' }, el('span', {}, 'Para llevar'), ficha('Sirve de vianda', f.vianda, () => poner({ vianda: !f.vianda })))]);
}
function pantallaCocinar() {
  const f = filtros();
  const l = mirarTodas(todas().filter((r) => !r.soloLink && !r.cruda && L.pasaFiltros(r, f))).sort((a, b) => a.c.faltan.length - b.c.faltan.length || b.c.pronto - a.c.pronto || b.c.tengo.length - a.c.tengo.length);
  const de = (g) => l.filter((x) => x.grupo === g);
  const seccion = (g, titulo, bajada, max) => { const x = de(g); return x.length > 0 && el('section', {}, el('h2', {}, titulo), el('p', { className: 'bajada' }, bajada), porTandas(g, x, max)); };
  const hay = tengo().size;
  mostrar('cocinar', encabezado('¿Qué cocinamos?', hay ? 'Con lo que hay en casa' : 'Cargá la heladera y te digo qué sale'), quienesComen(), panelFiltros(),
    el('div', { className: 'cargar' }, boton('Buscar en internet', (e) => buscarWeb(L.consultas(tengo(), { veg: comensales().every(L.sinCarne), tipo: f.tipo }), e.currentTarget), 'principal', ICONOS.globo), boton('Sorprendeme', () => {
      const x = [...de('ya'), ...de('casi')], y = x.length ? x : l; y.length ? ir('#/receta/' + y[Math.floor(Math.random() * y.length)].r.id) : aviso('No hay recetas con esos filtros');
    }, 'segundo', ICONOS.dado)),
    seccion('ya', 'Podés hacerla ya', 'Tenés todo lo necesario.', 12), seccion('casi', 'Te faltan una o dos cosas', 'Una vuelta rápida por el súper.', 12),
    hay ? null : el('p', { className: 'vacio' }, 'Todavía no cargaste nada en la heladera.'), seccion('comprar', 'Vale la pena comprar', 'Para cuando tengas ganas de algo distinto.', 6),
    !l.length && el('p', { className: 'vacio' }, 'No encontré recetas con esos filtros. Probá con más tiempo o buscá en internet.'));
}
async function buscarWeb(consultas, b, desde = '') {
  if (!consultas.length) return aviso('Cargá algo en la heladera para buscar', ['Cargar', () => ir('#/')]);
  const antes = [...b.childNodes]; b.disabled = true; b.textContent = 'Buscando recetas…';
  try {
    const r = await D.pedir('buscar', { consultas, veg: comensales().every(L.sinCarne), conocidas: deWeb().map((x) => x.link) });
    const nuevas = (r.recetas ?? []).filter((x) => /^https:\/\//.test(x.link)).map(L.deInternet);
    // Se guardan hasta 120; las más viejas que nadie marcó se van.
    const fijas = new Set([...D.entradas('f:').map(([id]) => id), ...D.entradas('m:').map(([, x]) => x.r)]);
    const sobran = deWeb().filter((x) => !fijas.has(x.id)).sort((x, y) => (x.t ?? 0) - (y.t ?? 0)).slice(0, Math.max(0, deWeb().length + nuevas.length - 120));
    D.guardar({ ...Object.fromEntries(sobran.map((x) => ['w:' + x.id, null])), ...Object.fromEntries(nuevas.map((x) => ['w:' + x.id, { ...x, t: Date.now() }])) });
    const ids = [...nuevas.map((x) => x.id), ...(r.repetidas ?? []).map(L.idWeb)];
    const l = mirarTodas(ids.map(receta).filter(Boolean));
    if (!l.length) return ventana('No encontré nada', [el('p', {}, `No aparecieron recetas ${ids.length ? 'que les sirvan a quienes comen' : 'nuevas'} para “${desde || consultas[0]}”. Probá con otra palabra.`)]);
    ventana(nuevas.length ? plural(l.length, 'receta de internet', 'recetas de internet') : 'Recetas que ya habías encontrado', [
      r.sinIA && el('p', { className: 'alerta' }, r.sinIA + ' Te muestro lo que las páginas traen, sin ordenar.'),
      el('div', { onclick: (e) => e.target.closest('a')?.closest('dialog').close() }, grilla(l)), el('p', { className: 'nota' }, 'Quedan guardadas en Ideas.')], { clase: 'ancha' });
  } catch (e) { aviso(e.message); } finally { if (b.isConnected) { b.disabled = false; b.replaceChildren(...antes); } }
}

/* ---------- ideas ---------- */
function pantallaIdeas() {
  const cajas = { todas: ['Todas', () => true], favoritas: ['Favoritas', (r) => favorita(r.id)], clasicos: ['Clásicos', (r) => r.marcas?.includes('c')], rapidas: ['Rápidas', (r) => r.minutos && r.minutos <= 20], dulces: ['Dulces', (r) => r.tipo === 'dulce'], viandas: ['Viandas', (r) => r.marcas?.includes('v')], internet: ['De internet', (r) => r.link] };
  const resultados = el('div');
  const cookpad = el('a', { className: 'simple', target: '_blank', rel: 'noopener' });
  const pintar = () => {
    const q = normal(sesion.busca).split(' ').filter(Boolean);
    const l = mirarTodas(todas().filter(cajas[sesion.idea][1]).filter((r) => { const t = normal(r.nombre + ' ' + r.ingredientes.map((i) => i.n).join(' ')); return q.every((p) => t.includes(p)); }));
    // Orden que cambia cada día, para que siempre haya algo distinto arriba.
    const dia = +L.hoy().replaceAll('-', ''), azar = (id) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0) + dia) % 9973, 7);
    l.sort((a, b) => (q.length ? normal(b.r.nombre).includes(q[0]) - normal(a.r.nombre).includes(q[0]) : 0) || azar(a.r.id) - azar(b.r.id));
    cookpad.href = 'https://cookpad.com/ar/buscar/' + encodeURIComponent(sesion.busca.trim());
    cookpad.textContent = `Ver “${sesion.busca.trim()}” en Cookpad`; cookpad.hidden = web.hidden = !q.length;
    web.textContent = `Buscar “${sesion.busca.trim()}” en internet`;
    resultados.replaceChildren(...(l.length ? porTandas('ideas', l, 16).filter(Boolean) : [el('p', { className: 'vacio' }, sesion.idea === 'favoritas' ? 'Tocá el corazón en una receta para guardarla acá.' : 'No tengo ninguna con eso.')]));
  };
  const web = boton('', () => buscarWeb([sesion.busca.trim()], web, sesion.busca.trim()), 'principal ancho');
  const campo = el('input', { type: 'search', value: sesion.busca, placeholder: 'Carbonara, algo con palta, budín…', 'aria-label': '¿Qué tenés ganas de comer?', enterKeyHint: 'search', oninput: () => { sesion.busca = campo.value; sesion.vistas.ideas = 16; pintar(); }, onkeydown: (e) => { if (e.key === 'Enter' && campo.value.trim()) { campo.blur(); web.click(); } } });
  mostrar('ideas', encabezado('Ideas', 'Aunque no tengas nada: te digo qué comprar'), el('div', { className: 'busca' }, campo), quienesComen(),
    el('div', { className: 'grupo corrido' }, Object.entries(cajas).map(([k, [t]]) => ficha(t, sesion.idea === k, () => { sesion.idea = k; sesion.vistas.ideas = 16; navegar(); }))), web, cookpad, resultados);
  pintar();
}

/* ---------- una receta ---------- */
const porciones = {};
// Lo que se usa en un paso, con su dibujo. La cantidad aparece la primera vez.
const usaPaso = (usa, factor = 1) => usa.length > 0 && el('ul', { className: 'usa' }, usa.map((i) => el('li', {}, el('i', { svg: dibujo(i.n) }), mayus(i.n), i.c && el('b', {}, L.escalar(i.c, factor)))));
function pantallaReceta(id) {
  const base = receta(id);
  if (!base) return mostrar('', encabezado('No encontré esa receta'), boton('Ver ideas', () => ir('#/ideas'), 'principal'));
  const x = mirar(base) ?? { ...mirar(base, [{}]), si: [], no: comensales(), noSirve: true };
  const m = L.reunir(x.si); x.r = L.aclararPasos(base, x.r);
  const { r, c } = x, comprar = [...c.faltan, ...c.opcionales.filter((i) => i.soloCarne)], n = porciones[id] ?? base.porciones, factor = n / base.porciones;
  const tacha = (i) => c.tengo.find((t) => t.n === i.n);
  const guardaFav = () => D.guardar({ ['f:' + id]: favorita(id) ? null : { t: Date.now() } });
  const paraPreguntar = { receta: { nombre: r.nombre, porciones: n, ingredientes: r.ingredientes.map((i) => `${i.n} ${L.escalar(i.c, factor)}`), pasos: r.pasos.map((p) => p.t + (p.ojo ? ' ' + p.ojo : '')), ...(r.usaVeggie && { version_veggie: r.veggie.como }) } };
  const renglon = (i) => {
    const t = tacha(i), falta = !t && (!i.op || i.soloCarne);
    return el('li', { className: t ? 'esta' : falta ? 'no' : 'opcional' }, el('i', { svg: dibujo(t?.cual ?? i.n) }),
      el('span', {}, el('b', {}, mayus(t?.cual ?? i.n)), !t && i.o?.length ? ` o ${juntar(i.o).replace(/ y ([^ ]+)$/, ' o $1')}` : '', i.c && el('small', {}, L.escalar(i.c, factor)), i.esVeggie ? el('small', {}, 'para la versión veggie') : i.soloCarne ? el('small', {}, 'solo para quien come carne') : i.op && el('small', {}, 'opcional')),
      t ? el('em', {}, 'Hay') : !base.cruda && boton('Reemplazar', () => reemplazo(i, r, m), 'simple'));
  };
  const personasNota = personas();
  mostrar('una',
    el('div', { className: 'foto' }, imagen(r, true), el('button', { type: 'button', className: 'redondo atras', 'aria-label': 'Volver', svg: ICONOS.volver, onclick: () => (history.length > 1 ? history.back() : ir('#/ideas')) }),
      el('button', { type: 'button', className: 'redondo fav', 'aria-label': 'Favorita', 'aria-pressed': String(favorita(id)), svg: ICONOS.corazon, onclick: guardaFav })),
    el('div', { className: 'hoja' },
      el('h1', {}, r.nombre), el('p', { className: 'datos' }, [r.minutos && tiempo(r.minutos), DIFICULTAD[r.dificultad], L.equipo(r).filter((e) => e !== 'otro').map(mayus).join(', ')].filter(Boolean).join(' · ')),
      x.no.length > 0 && el('p', { className: 'alerta' }, x.si.length > 0 && `Es para ${nombres(x.si)}. `, x.no.map((p) => { const t = L.motivo(base, p); return `A ${p.nombre} no le sirve${t ? `: lleva ${t}` : ''}. `; })),
      r.usaVeggie && el('div', { className: 'cuadro' }, el('h2', {}, 'Versión veggie'), el('p', {}, r.veggie.como)),
      m.evita.length > 0 && el('p', { className: 'nota' }, 'Filtré por ingredientes. Si hay alergia o celiaquía, revisá igual los envases.'),
      L.equipo(r).includes('otro') && el('p', { className: 'nota' }, 'Esta receta pide algún equipo especial. Mirá los pasos antes de empezar.'),
      base.soloLink ? el('p', {}, 'Esta receta la podés leer en su página original.') : [
        el('div', { className: 'titulo' }, el('h2', {}, 'Ingredientes'), !base.cruda && el('div', { className: 'porciones' }, boton('−', () => { porciones[id] = Math.max(1, n - 1); navegar(); }), el('span', { 'aria-live': 'polite' }, plural(n, 'porción', 'porciones')), boton('+', () => { porciones[id] = Math.min(20, n + 1); navegar(); }))),
        el('ul', { className: 'ingredientes' }, r.ingredientes.map(renglon)),
        comprar.length > 0 && !base.cruda && boton(comprar.length === 1 ? `Sumar ${comprar[0].n} a compras` : `Sumar las ${comprar.length} cosas que faltan a compras`, () => aCompras(comprar.map((i) => ({ n: i.n, c: L.escalar(i.c, factor) }))), 'segundo ancho', ICONOS.bolsa),
        el('h2', {}, 'Paso a paso'), el('ol', { className: 'pasos' }, L.porPaso(r).map((usa, i) => el('li', {}, r.pasos[i].t, r.pasos[i].ojo && el('strong', { className: 'ojo' }, r.pasos[i].ojo), usaPaso(usa, factor), r.pasos[i].m && el('small', { className: 'reloj-paso', svg: ICONOS.reloj }, tiempo(r.pasos[i].m)))))],
      base.link && el('p', { className: 'fuente' }, 'Receta de ', el('a', { href: base.link, target: '_blank', rel: 'noopener' }, base.sitio), base.cruda || base.soloLink ? '.' : ', con los pasos resumidos por la IA. Ante la duda, mirá la original.'),
      el('div', { className: 'fila' }, boton('Poner en la semana', () => elegirTurno(id), 'segundo', ICONOS.semana), boton('Tengo una duda', () => asistente(paraPreguntar), 'segundo')),
      el('h2', {}, 'Notas de la casa'),
      personasNota.map((p) => el('label', { className: 'notita' }, p.nombre, el('textarea', { rows: 2, maxLength: 400, placeholder: 'Ej.: la próxima, menos sal', value: D.datos[`n:${id}:${p.id}`] ?? '', onchange: (e) => D.guardar({ [`n:${id}:${p.id}`]: e.target.value.trim() || null }) })))),
    !base.soloLink && el('div', { className: 'empezar' }, boton('Empezar a cocinar', () => cocinar({ ...r, porciones: n, ingredientes: r.ingredientes.map((i) => ({ ...i, c: L.escalar(i.c, factor) })) }, (paso) => asistente({ ...paraPreguntar, paso }), { foto: () => imagen(r, true), usa: L.porPaso(r).map((u) => () => usaPaso(u.map((i) => ({ ...i, c: i.c && L.escalar(i.c, factor) })))) }), 'principal', ICONOS.olla)));
}
function reemplazo(i, r, m) {
  const ideas = REEMPLAZOS[clave(i.n)] ?? [], res = el('div', { className: 'respuesta', 'aria-live': 'polite' });
  const sirven = ideas.filter((t) => consejoSirve(t, m));
  const d = ventana(`Sin ${i.n}`, [
    sirven.length ? [el('p', {}, 'Podés usar:'), el('ul', { className: 'ideas-reemplazo' }, sirven.map((t) => el('li', {}, t)))] : el('p', {}, 'No tengo un reemplazo anotado. Preguntale a la asistente.'), res,
    el('button', { type: 'button', className: 'segundo ancho', onclick: async (e) => {
      const b = e.currentTarget; b.disabled = true; res.textContent = 'Pensando con lo que hay en casa…';
      try { res.textContent = (await D.pedir('reemplazo', { receta: r.nombre, falta: i.n, tengo: listaTengo(), veg: m.veg, evita: m.evita.map((x) => EVITABLES[x] ?? 'Sin miel').join(', ') })).respuesta; } catch (x) { res.textContent = x.message; }
      b.disabled = false;
    } }, 'Buscar uno con lo que tengo'),
    boton('Prefiero comprarlo', () => { d.close(); aCompras([i]); }, 'simple')]);
}

/* ---------- asistente ---------- */
const charla = [];
const OLLITA = '<svg class="ollita" viewBox="0 0 64 64" fill="none" stroke="#20332b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 27h40v18c0 7-5 11-11 11H23c-6 0-11-4-11-11z" fill="#ffc93c" stroke="none" transform="translate(2.500 2)"/><path d="M12 27h40v18c0 7-5 11-11 11H23c-6 0-11-4-11-11zM12 33H7v6h5M52 33h5v6h-5M10 27c0-5 10-9 22-9s22 4 22 9zM32 18v-4M25 38v2M39 38v2M27 46c3 3 7 3 10 0M22 9c0-3 3-3 3-6M40 9c0-3 3-3 3-6"/></svg>';
export function asistente(contexto = {}) {
  const tema = contexto.receta?.nombre ?? contexto.alimento?.split(',')[0];
  const mensajes = el('div', { className: 'charla', 'aria-live': 'polite' });
  const globo = (t, quien) => { const g = el('p', { className: quien }, t); mensajes.append(g); setTimeout(() => g.scrollIntoView({ block: 'end', behavior: 'smooth' }), 30); return g; };
  const sugeridas = contexto.receta ? ['¿Qué puedo cambiar?', '¿Se puede congelar?', '¿Cómo sé si está listo?'] : contexto.alimento ? ['¿Cómo lo guardo?', '¿Cómo sé si está feo?', '¿Qué hago con esto?'] : ['¿Qué cocino hoy?', '¿Cuánto arroz por persona?', '¿Cómo descongelo carne?'];
  const campo = el('textarea', { rows: 1, maxLength: 600, placeholder: 'Escribí tu duda', 'aria-label': 'Tu pregunta' });
  let ocupada = false;
  const mandar = async (pregunta) => {
    pregunta = pregunta.trim();
    if (!pregunta || ocupada) return;
    ocupada = true; enviar.disabled = true; campo.value = ''; pistas.hidden = true;
    globo(pregunta, 'yo'); const g = globo('Pensando…', 'ella');
    try {
      const { respuesta } = await D.pedir('preguntar', { pregunta, charla: charla.slice(-6), tengo: listaTengo(), mesa: contarMesa(), ...contexto });
      charla.push({ pregunta, respuesta }); g.textContent = respuesta;
    } catch (e) { g.textContent = e.message; g.classList.add('mal'); campo.value = pregunta; }
    ocupada = false; enviar.disabled = false;
    g.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  const pistas = el('div', { className: 'pistas' }, sugeridas.map((t) => boton(t, () => mandar(t), 'ficha')));
  const enviar = el('button', { className: 'principal' }, 'Preguntar');
  ventana('Ollita', [el('div', { className: 'hola' }, el('i', { svg: OLLITA }), el('p', {}, tema ? `Preguntame lo que quieras sobre ${tema.toLowerCase()}.` : 'Preguntame lo que quieras de recetas o alimentos.')), mensajes, pistas,
    el('form', { onsubmit: (e) => { e.preventDefault(); mandar(campo.value); } }, campo, enviar), el('p', { className: 'nota' }, 'Es una IA y puede equivocarse. Si un alimento te da dudas, mejor tiralo.')], { clase: 'chat' });
  charla.slice(-3).forEach((c) => { globo(c.pregunta, 'yo'); globo(c.respuesta, 'ella'); });
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); mandar(campo.value); } });
}
document.getElementById('asistente').append(el('span', { svg: OLLITA }));
document.getElementById('asistente').onclick = () => {
  const m = location.hash.match(/^#\/receta\/(.+)/), r = m && receta(m[1]);
  asistente(r ? { receta: { nombre: r.nombre, porciones: r.porciones, ingredientes: r.ingredientes.map((i) => `${i.n} ${i.c ?? ''}`), pasos: r.pasos.map((p) => p.t) } } : {});
};

/* ---------- compras ---------- */
function pantallaCompras() {
  const l = D.entradas('c:'), verde = ([k]) => buscar(k)?.lugar === 'V', listos = l.filter(([, i]) => i.ok);
  const fila = ([k, i]) => el('li', { className: i.ok ? 'ok' : '' }, el('label', {}, el('input', { type: 'checkbox', checked: i.ok, onchange: (e) => D.guardar({ ['c:' + k]: { ...i, ok: e.target.checked } }) }), el('i', { svg: dibujo(i.n) }), el('span', {}, el('b', {}, mayus(i.n)), i.c && el('small', {}, i.c))),
    el('button', { type: 'button', className: 'cerrar', 'aria-label': 'Sacar ' + i.n, onclick: () => D.guardar({ ['c:' + k]: null }) }, '×'));
  const bloque = (t, x) => x.length > 0 && el('section', {}, el('h2', {}, t), el('ul', { className: 'compras' }, x.sort((a, b) => a[1].ok - b[1].ok || a[0].localeCompare(b[0])).map(fila)));
  const campo = el('input', { placeholder: 'Agregar: pan, 6 huevos', 'aria-label': 'Agregar a la lista', enterKeyHint: 'done' });
  mostrar('pantalla-compras', encabezado('Compras', l.length ? `${plural(l.length - listos.length, 'cosa', 'cosas')} por comprar` : 'La lista es de los dos'),
    el('form', { className: 'agregar', onsubmit: (e) => { e.preventDefault(); const x = L.leerNota(campo.value); if (x.length) { D.guardar(Object.fromEntries(x.map((i) => ['c:' + clave(i.n), { n: i.n, c: i.c, ok: false }]))); app.querySelector('.agregar input')?.focus(); } } }, campo, el('button', { className: 'principal' }, 'Agregar')),
    listos.length > 0 && boton(`Guardar lo comprado en casa (${listos.length})`, () => {
      const c = {}; for (const [k, i] of listos) { c['h:' + k] = L.itemNuevo(i.n, i.c); c['c:' + k] = null; }
      D.guardar(c); aviso('Listo, ya está en la heladera');
    }, 'principal ancho', ICONOS.heladera),
    bloque('Verdulería', l.filter(verde)), bloque('Supermercado', l.filter((x) => !verde(x))),
    !l.length && el('div', { className: 'vacio' }, el('p', {}, 'No hay nada anotado. Elegí una receta en Ideas y mandá lo que falta para acá.'), boton('Ver ideas', () => ir('#/ideas'), 'segundo')),
    l.length > listos.length && boton('Mandar la lista por mensaje', async () => {
      const t = 'Para comprar:\n' + l.filter(([, i]) => !i.ok).map(([, i]) => `- ${mayus(i.n)}${i.c ? ` (${i.c})` : ''}`).join('\n');
      try { navigator.share ? await navigator.share({ text: t }) : (await navigator.clipboard.writeText(t), aviso('Lista copiada')); } catch { /* canceló */ }
    }, 'segundo ancho'));
}

/* ---------- semana ---------- */
const TURNOS = { a: 'Almuerzo', c: 'Cena', v: 'Vianda' };
const dias = () => Array.from({ length: 7 }, (_, i) => L.sumarDias(L.hoy(), i));
const nombreDia = (f, i) => (i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : mayus(new Date(f + 'T12:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric' })));
function elegirTurno(id) {
  const d = ventana('¿Para cuándo?', dias().map((f, i) => el('div', { className: 'grupo' }, el('span', {}, nombreDia(f, i)), Object.entries(TURNOS).map(([t, n]) => ficha(n, D.datos[`m:${f}:${t}`]?.r === id, () => { d.close(); D.guardar({ [`m:${f}:${t}`]: { r: id } }); aviso(`Anotada para ${nombreDia(f, i).toLowerCase()}`, ['Ver semana', () => ir('#/semana')]); })))));
}
function pantallaSemana() {
  const faltan = new Map();
  const casilla = (f, t) => {
    const k = `m:${f}:${t}`, r = receta(D.datos[k]?.r), x = r && (mirar(r) ?? { ...mirar(r, [{}]), si: [] });
    x?.c.faltan.forEach((i) => !r.cruda && faltan.set(clave(i.n), i));
    return el('div', { className: 'turno' }, el('span', {}, TURNOS[t]), r ? [el('a', { href: '#/receta/' + r.id }, r.nombre, el('small', {}, x.c.faltan.length && !r.cruda ? `falta ${juntar(x.c.faltan.slice(0, 3).map((i) => i.n))}` : tiempo(r.minutos || 30), x.no.length > 0 && x.si.length > 0 && ` · para ${nombres(x.si)}`)), el('button', { type: 'button', className: 'cerrar', 'aria-label': `Sacar ${r.nombre}`, onclick: () => D.guardar({ [k]: null }) }, '×')] : boton('Elegir', () => elegirReceta(k, t), 'simple'));
  };
  const cuerpo = dias().map((f, i) => el('section', { className: 'dia' }, el('h2', {}, nombreDia(f, i)), Object.keys(TURNOS).map((t) => casilla(f, t))));
  // Los días que ya pasaron se borran solos.
  const viejos = D.entradas('m:').filter(([k]) => k.slice(0, 10) < L.sumarDias(L.hoy(), -7));
  if (viejos.length) setTimeout(() => D.guardar(Object.fromEntries(viejos.map(([k]) => ['m:' + k, null]))), 0);
  mostrar('semana', encabezado('La semana', 'Planeen comidas y viandas para la facu'), quienesComen(), faltan.size > 0 && boton(`Sumar lo que falta a compras (${faltan.size})`, () => aCompras([...faltan.values()]), 'principal ancho', ICONOS.bolsa), cuerpo);
}
function elegirReceta(k, t) {
  let l = mirarTodas(todas().filter((r) => !r.soloLink && r.tipo === 'salado' && (t !== 'v' || r.marcas?.includes('v')))).sort((a, b) => favorita(b.r.id) - favorita(a.r.id) || a.c.faltan.length - b.c.faltan.length);
  const caja = el('div'), pintar = (q = '') => caja.replaceChildren(grilla(l.filter((x) => normal(x.r.nombre).includes(normal(q))).slice(0, 24)));
  const d = ventana(TURNOS[t], [el('input', { type: 'search', placeholder: 'Buscar receta', 'aria-label': 'Buscar receta', oninput: (e) => pintar(e.target.value) }), caja], { clase: 'ancha' });
  caja.addEventListener('click', (e) => { const a = e.target.closest('a.receta'); if (a) { e.preventDefault(); d.close(); D.guardar({ [k]: { r: a.hash.split('/')[2] } }); } });
  pintar();
}

/* ---------- perfil y menú ---------- */
// Cómo come una persona. Se usa al entrar, en el perfil y para quien no tiene celular.
function formaDeComer(p, cambiar) {
  const evita = p.evita ?? [], alterna = (k) => cambiar({ evita: evita.includes(k) ? evita.filter((x) => x !== k) : [...evita, k] });
  return [el('div', { className: 'grupo', role: 'group', 'aria-label': 'Cómo comés' }, [['De todo', !L.sinCarne(p), {}], ['Vegetariana/o', p.veg && !p.vegana, { veg: true }], ['Vegana/o', p.vegana, { veg: true, vegana: true }]].map(([t, si, c]) => ficha(t, si, () => cambiar({ veg: false, vegana: false, ...c })))),
    el('p', { className: 'pregunta' }, '¿Hay algo que no puedas comer?'),
    el('div', { className: 'grupo' }, Object.entries(EVITABLES).filter(([k]) => !(p.vegana && 'lh'.includes(k))).map(([k, t]) => ficha(k === 'g' ? 'Soy celíaca/o' : t, evita.includes(k), () => alterna(k))))];
}
function perfil(id) {
  const caja = el('div', { className: 'perfil-datos' });
  const g = (c) => { D.guardar({ ['p:' + id]: { ...D.datos['p:' + id], ...c } }); pintar(); };
  const pintar = () => { const p = D.datos['p:' + id]; caja.replaceChildren(...[el('label', {}, 'Nombre', el('input', { value: p.nombre, maxLength: 20, onchange: (e) => e.target.value.trim() && g({ nombre: e.target.value.trim() }) })), ...formaDeComer(p, g)]); };
  pintar();
  return caja;
}
function miPerfil() {
  ventana('Tu perfil', [perfil(yo()), el('p', { className: 'nota' }, otros().length ? 'Las recetas se filtran solas. Como comparten heladera, aparece lo que le sirve a cada uno, y cada receta dice para quién es.' : 'Las recetas se filtran solas con lo que marques acá.')]);
}
function pantallaAjustes() {
  const a = ajustes(), guardarA = (c) => D.guardar({ 'a:ajustes': { ...D.datos['a:ajustes'], ...c } });
  const nuevo = el('input', { placeholder: 'Agregar otro', 'aria-label': 'Agregar a lo que siempre hay' });
  mostrar('ajustes', el('header', { className: 'encabezado' }, el('button', { type: 'button', className: 'redondo', 'aria-label': 'Volver', svg: ICONOS.volver, onclick: () => ir(sesion.desde ?? '#/') }), el('div', {}, el('h1', {}, 'Menú'))),
    el('section', { className: 'tarjeta' }, el('h2', {}, 'Tu perfil'), perfil(yo())),
    el('section', { className: 'tarjeta' }, interruptor(el('h2', {}, 'Heladera compartida'), compartida(), compartir, compartida() ? 'Los cambios se ven en todos los celulares' : 'Para quienes viven con vos'),
      compartida() && [D.estado.error && el('p', { className: 'alerta' }, D.estado.error), boton('Mandar el link', mandarLink, 'principal'), el('p', { className: 'nota' }, 'Código, por si el link no abre: ', el('b', { className: 'llave' }, D.estado.codigo))],
      otros().length > 0 && el('ul', { className: 'gente' }, otros().map((p) => el('li', {}, el('span', {}, el('b', {}, p.nombre), el('small', {}, comeAsi(p))), p.sinCelular && boton('Editar', () => ventana(p.nombre, perfil(p.id)), 'simple'), boton('Quitar', () => { if (confirm(`¿Quitar a ${p.nombre} de la lista?`)) D.guardar({ ['p:' + p.id]: null }); }, 'simple')))),
      boton('Sumar a alguien sin celular', () => D.guardar({ ['p:' + Date.now().toString(36)]: { nombre: 'Invitado', veg: false, evita: [], sinCelular: true } }), 'simple')),
    !I.instalada() && el('section', { className: 'tarjeta' }, el('h2', {}, 'Instalar la app'), el('p', { className: 'nota' }, 'Con su ícono, a pantalla completa y sin internet.'), boton('Instalar', instalar, 'segundo')),
    el('section', { className: 'tarjeta' }, el('h2', {}, 'Qué hay para cocinar'), el('div', { className: 'grupo' }, ['horno', 'microondas', 'licuadora'].map((e) => ficha(mayus(e), !a.sin.includes(e), () => guardarA({ sin: a.sin.includes(e) ? a.sin.filter((x) => x !== e) : [...a.sin, e] }))))),
    el('section', { className: 'tarjeta' }, el('h2', {}, 'Siempre hay en casa'), el('p', { className: 'nota' }, 'No hace falta cargarlos. Tocá uno para sacarlo.'),
      el('div', { className: 'grupo' }, a.basicos.map((n) => ficha(mayus(n), true, () => guardarA({ basicos: a.basicos.filter((x) => x !== n) })))),
      el('form', { className: 'agregar', onsubmit: (e) => { e.preventDefault(); const n = nuevo.value.trim() && clave(nuevo.value); if (n && !a.basicos.includes(n)) guardarA({ basicos: [...a.basicos, n] }); } }, nuevo, el('button', { className: 'segundo' }, 'Agregar'))),
    el('section', { className: 'tarjeta' }, el('h2', {}, 'IA y búsqueda'), el('p', { className: 'nota' }, D.estado.codigo ? 'Usan internet. Tu heladera tiene una copia en la nube.' : 'Usan internet. La primera vez se guarda una copia privada de tu heladera en la nube.'),
      el('button', { type: 'button', className: 'simple', onclick: (e) => conCarga(e, async () => { await D.pedir('probar'); aviso('La IA y la búsqueda están conectadas'); }) }, 'Probar la conexión')),
    el('section', { className: 'tarjeta' }, el('h2', {}, 'Créditos'), el('p', { className: 'nota' }, 'Las recetas de internet son de Paulina Cocina y El Gourmet, con enlace a cada original.'),
      el('button', { type: 'button', className: 'simple', onclick: async () => { const c = await fetch('img/creditos.json').then((r) => r.json()).catch(() => ({})); ventana('Fotos', el('ul', { className: 'creditos' }, Object.entries(c).map(([id, f]) => el('li', {}, (receta(id)?.nombre ?? id) + ': ', el('a', { href: f.url, target: '_blank', rel: 'noopener' }, f.autor || 'autor sin datos'), `, ${f.lic}, recortada`)))); } }, 'Ver autores de las fotos')));
}

/* ---------- arranque ---------- */
barra.append(...PESTANAS.map(([h, t, i]) => el('a', { href: h, svg: ICONOS[i] }, t)));
barraRelojes(document.getElementById('relojes'));
// El link de invitación trae el código; se saca de la dirección apenas se usa.
function revisarLink() {
  const m = location.hash.match(/^#cocina=(.+)/);
  if (!m) return false;
  history.replaceState(null, '', '#/'); navegar(); aceptarInvitacion(decodeURIComponent(m[1]));
  return true;
}
addEventListener('hashchange', (e) => { if (revisarLink()) e.stopImmediatePropagation(); }, true);
I.alPoder(() => navegar());
if (!revisarLink()) navegar();
D.sincronizar();
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
