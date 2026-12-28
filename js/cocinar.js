// Modo cocina: un paso por vez, letra grande, temporizadores y pantalla que no se apaga.
import { el, boton, ventana, mayus, aviso } from './util.js';
import * as R from './reloj.js';

const fichaReloj = (r) => el('div', { className: 'reloj' + (r.listo ? ' listo' : r.pausa != null ? ' pausado' : '') },
  el('span', {}, r.nombre), el('b', { role: 'timer' }, r.listo ? '¡Listo!' : R.mmss(r.queda)),
  r.listo ? boton('+1 min', () => R.sumar(r.id, 1)) : boton(r.pausa != null ? 'Seguir' : 'Pausar', () => R.pausar(r.id)), boton(r.listo ? 'Apagar' : 'Quitar', () => R.quitar(r.id)));

export function barraRelojes(caja) {
  const pintar = (l) => { caja.replaceChildren(...l.map(fichaReloj)); document.body.classList.toggle('con-relojes', l.length > 0); };
  R.alTic(pintar); pintar(R.relojes());
}

function ponerOtro() {
  const min = el('input', { type: 'number', min: 1, max: 600, value: 10, inputMode: 'numeric', 'aria-label': 'Minutos' }), que = el('input', { maxLength: 30, placeholder: 'Ej.: el arroz', 'aria-label': 'Para qué' });
  const d = ventana('Nuevo temporizador', el('form', { className: 'apilado', onsubmit: (e) => { e.preventDefault(); const m = Number(min.value); if (m > 0 && m <= 600) { R.poner(que.value.trim() || (m === 1 ? '1 minuto' : `${m} minutos`), m); d.close(); } } },
    el('label', {}, 'Para qué', que), el('label', {}, 'Minutos', min), el('div', { className: 'grupo' }, [1, 3, 5, 10, 15, 30].map((m) => boton(String(m), () => (min.value = m), 'ficha'))), el('button', { className: 'principal' }, 'Empezar')));
}

export function cocinar(r, preguntar, { foto, usa }) {
  let n = -1, candado;
  R.abrirAudio();
  const despierta = async () => { try { if (document.visibilityState === 'visible') candado = await navigator.wakeLock?.request('screen'); } catch { /* batería baja o sin permiso */ } };
  despierta(); document.addEventListener('visibilitychange', despierta);
  const d = el('dialog', { className: 'modo-cocina', 'aria-label': 'Modo cocina' }), relojes = el('div', { className: 'relojes' }), cuerpo = el('div', { className: 'paso' }), avance = el('div', { className: 'avance' }), pie = el('footer');
  const parar = R.alTic((l) => relojes.replaceChildren(...l.map(fichaReloj)));
  relojes.append(...R.relojes().map(fichaReloj));
  const ir = (a) => { n = a; pintar(); cuerpo.scrollTop = 0; };
  const pintar = () => {
    const p = r.pasos[n], fin = n >= r.pasos.length;
    avance.replaceChildren(...r.pasos.map((_, i) => el('i', { className: i <= n ? 'si' : '' })));
    avance.setAttribute('aria-label', n < 0 ? 'Antes de empezar' : `Paso ${Math.min(n + 1, r.pasos.length)} de ${r.pasos.length}`);
    cuerpo.replaceChildren(...(n < 0
      ? [foto(), el('h2', {}, 'Antes de empezar'), el('p', { className: 'chica' }, 'Poné todo esto a mano:'), el('ul', { className: 'a-mano' }, r.ingredientes.map((i) => el('li', {}, el('label', {}, el('input', { type: 'checkbox' }), el('span', {}, mayus(i.n), i.c && el('small', {}, ' ' + i.c), i.op ? el('small', {}, i.soloCarne ? ' (solo para quien come carne)' : ' (opcional)') : i.esVeggie ? el('small', {}, ' (versión veggie)') : ''))))), r.usaVeggie && el('p', { className: 'chica cuadro' }, 'Versión veggie: ' + r.veggie.como)]
      : fin ? [foto(), el('h2', {}, '¡A comer!'), el('p', {}, `${r.nombre}, listo. Si querés acordarte de algo para la próxima, anotalo en la receta.`)]
        : [el('h2', {}, `Paso ${n + 1} de ${r.pasos.length}`), el('p', {}, p.t), p.ojo && el('strong', { className: 'ojo' }, p.ojo), usa[n]?.(), p.m && boton(`Poner ${p.m === 1 ? '1 minuto' : `${String(p.m).replace('.', ',')} minutos`}`, () => { R.poner(`Paso ${n + 1}`, p.m); aviso('Temporizador en marcha'); }, 'poner')]).filter(Boolean));
    pie.replaceChildren(n >= 0 ? boton('Atrás', () => ir(n - 1), 'segundo') : '', fin ? boton('Terminar', () => d.close(), 'principal') : boton(n < 0 ? 'Empezar' : n === r.pasos.length - 1 ? 'Listo' : 'Siguiente', () => ir(n + 1), 'principal'));
  };
  d.append(el('header', {}, el('strong', {}, r.nombre), el('button', { type: 'button', className: 'cerrar', 'aria-label': 'Salir del modo cocina', onclick: () => d.close() }, '×')), avance, relojes, cuerpo,
    el('div', { className: 'ayudas' }, boton('Otro temporizador', ponerOtro, 'simple'), boton('Tengo una duda', () => preguntar(r.pasos[n]?.t ?? ''), 'simple')), pie);
  d.addEventListener('keydown', (e) => { if (e.target.matches('input,textarea')) return; if (e.key === 'ArrowRight' && n < r.pasos.length) ir(n + 1); if (e.key === 'ArrowLeft' && n >= 0) ir(n - 1); });
  d.addEventListener('close', () => { parar(); document.removeEventListener('visibilitychange', despierta); candado?.release().catch(() => {}); d.remove(); });
  document.body.append(d); d.showModal(); pintar();
}
