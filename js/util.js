export function el(tag, props = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'svg') n.insertAdjacentHTML('afterbegin', v); // solo dibujos propios
    else if (k in n && k !== 'list') n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...hijos.flat(9).filter((h) => h != null && h !== false));
  return n;
}
export const boton = (txt, onclick, className = '', svg) => el('button', { type: 'button', onclick, className, svg }, txt);
export const ficha = (txt, activa, onclick, svg) => el('button', { type: 'button', className: 'ficha', 'aria-pressed': String(!!activa), onclick, svg }, txt);

// Ventana que sube desde abajo. Se cierra con el botón, tocando afuera o con "atrás".
export function ventana(titulo, dentro, { clase = '', alCerrar } = {}) {
  const d = el('dialog', { className: 'ventana ' + clase, 'aria-label': titulo },
    el('header', {}, el('h2', {}, titulo), el('button', { type: 'button', className: 'cerrar', 'aria-label': 'Cerrar', onclick: () => d.close() }, '×')), el('div', { className: 'cuerpo' }, dentro));
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => { d.remove(); alCerrar?.(); });
  document.body.append(d); d.showModal();
  return d;
}
let tapa;
export function aviso(texto, accion) {
  tapa?.remove();
  const mio = tapa = el('div', { className: 'aviso', role: 'status' }, el('span', {}, texto), accion && boton(accion[0], () => { mio.remove(); accion[1](); }));
  (document.querySelector('dialog[open]:last-of-type') ?? document.body).append(mio);
  setTimeout(() => mio.remove(), accion ? 6000 : 3500);
}
export const mayus = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
export const juntar = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l.at(-1));
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
