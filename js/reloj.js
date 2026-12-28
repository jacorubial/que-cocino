// Temporizadores: siguen andando al cambiar de pantalla o recargar.
import { recordar, recuerdo } from './datos.js';
let lista = recuerdo('relojes', []), audio, sonando, ultimo = '';
const oyentes = new Set();
export const alTic = (f) => { oyentes.add(f); return () => oyentes.delete(f); };
export const relojes = () => lista.map((r) => ({ ...r, queda: Math.max(0, r.pausa ?? Math.ceil((r.fin - Date.now()) / 1000)), listo: r.pausa == null && Date.now() >= r.fin }));
export const mmss = (s) => (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + String(Math.floor(s / 60) % 60).padStart(s >= 3600 ? 2 : 1, '0') + ':' + String(s % 60).padStart(2, '0');
const anotar = () => { recordar('relojes', lista); tic(); };

// Los celulares solo dejan sonar si el audio se abrió con un toque.
export function abrirAudio() {
  try { audio ??= new (window.AudioContext ?? window.webkitAudioContext)(); audio.resume(); } catch (e) { console.error(e); }
}
export function poner(nombre, minutos) {
  abrirAudio();
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  lista.push({ id: Date.now() + Math.random(), nombre, fin: Date.now() + minutos * 6e4 });
  anotar();
}
export const quitar = (id) => { lista = lista.filter((r) => r.id !== id); anotar(); };
export const sumar = (id, min) => { lista = lista.map((r) => (r.id !== id ? r : r.pausa != null ? { ...r, pausa: r.pausa + min * 60 } : { ...r, avisado: false, fin: Math.max(Date.now(), r.fin) + min * 6e4 })); anotar(); };
export const pausar = (id) => { lista = lista.map((r) => (r.id !== id ? r : r.pausa != null ? { ...r, fin: Date.now() + r.pausa * 1000, pausa: undefined } : { ...r, pausa: Math.ceil((r.fin - Date.now()) / 1000) })); anotar(); };

function campana() {
  navigator.vibrate?.([300, 150, 300]);
  if (!audio) return;
  [0, 0.22, 0.44].forEach((t, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), a = audio.currentTime + t;
    o.frequency.value = [880, 1108, 1318][i]; o.connect(g).connect(audio.destination);
    g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(0.35, a + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.5);
    o.start(a); o.stop(a + 0.55);
  });
}
function tic() {
  const ahora = relojes();
  for (const r of ahora) if (r.listo && !r.avisado) {
    lista.find((x) => x.id === r.id).avisado = true; recordar('relojes', lista);
    if (document.visibilityState !== 'visible' && 'Notification' in window && Notification.permission === 'granted') {
      navigator.serviceWorker?.ready.then((s) => s.showNotification('¡Listo! ' + r.nombre, { body: 'Terminó el temporizador', icon: 'img/icono-192.png', tag: String(r.id) })).catch(() => {});
    }
  }
  const hayListo = ahora.some((r) => r.listo);
  if (hayListo && !sonando) { campana(); sonando = setInterval(campana, 2500); }
  if (!hayListo && sonando) { clearInterval(sonando); sonando = null; }
  const firma = JSON.stringify(ahora);
  if (firma !== ultimo) { ultimo = firma; oyentes.forEach((f) => f(ahora)); }
}
setInterval(tic, 500);
