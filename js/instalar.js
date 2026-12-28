// Instalar la app: Android ofrece un cuadro propio; en iPhone se hace desde Safari.
let oferta = null;
const oyentes = new Set();
export const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const puedePreguntar = () => !!oferta;
export const alPoder = (f) => oyentes.add(f);
export async function preguntar() {
  const o = oferta; oferta = null;
  o.prompt();
  return (await o.userChoice).outcome === 'accepted';
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); oferta = e; oyentes.forEach((f) => f()); });
addEventListener('appinstalled', () => { oferta = null; oyentes.forEach((f) => f()); });
// Sin el manifiesto, el ícono de iPhone conserva la dirección completa, con la heladera incluida.
if (iphone) document.querySelector('link[rel=manifest]')?.remove();
