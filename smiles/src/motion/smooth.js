// Lenis + ScrollTrigger en un solo reloj (el de GSAP). Sin Lenis con movimiento reducido.
// En táctil el scroll es el nativo (sin syncTouch): Lenis solo suaviza la rueda y el trackpad.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

export const toque = matchMedia('(hover: none)').matches;

export function criaScroll({ reduzido }) {
  ScrollTrigger.config({ ignoreMobileResize: true });
  if (reduzido) return null;
  const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, syncTouch: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

/**
 * Lleva la página hasta un destino (selector, elemento o y). Con el mouse, por Lenis (el mismo tope de la rueda); en táctil,
 * por el scroll nativo del navegador, que no pelea con el dedo.
 */
export function rolaPara(lenis, alvo, { duracao = 1.4 } = {}) {
  const el = typeof alvo === 'string' ? document.querySelector(alvo) : alvo;
  const y = typeof alvo === 'number' ? alvo : el ? el.getBoundingClientRect().top + scrollY : null;
  if (y === null) return;
  if (lenis && !toque) lenis.scrollTo(y, { duration: duracao });
  else scrollTo({ top: y, behavior: lenis ? 'smooth' : 'auto' });
}
