// Entrada animada. Se saltea con un toque y, si algo falla, el CSS la levanta igual.
import { dibujo } from './dibujos.js';

const caja = document.getElementById('intro');
const suelto = (n) => dibujo(n).replace(/^<svg[^>]*>|<\/svg>$/g, '');
const CAEN = [['tomate', 74, -70, -160], ['zanahoria', 112, 60, 200], ['huevo', 92, -20, -120], ['champiñones', 70, 80, 180], ['queso cremoso', 104, -50, 140]];
const CUERPO = 'M12 27h40v18c0 7-5 11-11 11H23c-6 0-11-4-11-11z';
caja.innerHTML = `<h1>¿Qué cocino?</h1>
<svg class="escena" viewBox="20 90 200 175" fill="none" stroke="#20332b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
  <g class="i-olla">
    <g transform="translate(37 110) scale(2.6)"><ellipse cx="32" cy="27.500" rx="20" ry="4" fill="#20332b"/></g>
    ${CAEN.map(([n, x, desde, giro], i) => `<g transform="translate(${x} 186) scale(.9)"><g class="i-cae" style="--n:${i};--x:${desde}px;--g:${giro}deg">${suelto(n)}</g></g>`).join('')}
    <g transform="translate(37 110) scale(2.6)">
      <path d="${CUERPO}" fill="#fff" stroke="none"/><path d="${CUERPO}" fill="#ffc93c" stroke="none" transform="translate(1.500 1)"/>
      <path d="${CUERPO}M12 33H7v6h5M52 33h5v6h-5M25 38v2M39 38v2M27 46c3 3 7 3 10 0"/>
    </g>
    <g class="i-tapa"><g transform="translate(37 110) scale(2.6)"><path d="M10 27c0-5 10-9 22-9s22 4 22 9z" fill="#fff"/><path d="M32 18v-3.500"/></g></g>
    <g class="i-humo"><g transform="translate(37 110) scale(2.6)"><path d="M21 12c0-3 3-3 3-6M40 12c0-3 3-3 3-6"/></g></g>
  </g>
</svg>`;
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const irse = () => { if (quieto) return caja.remove(); caja.classList.add('chau'); setTimeout(() => caja.remove(), 550); };
const espera = setTimeout(irse, quieto ? 700 : 2500);
caja.addEventListener('click', () => { clearTimeout(espera); irse(); }, { once: true });
