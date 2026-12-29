// .is-scrolling: al desplazarse con el cursor quieto, el hover no se enciende debajo de él (así se graba la vista previa).
// Se quita con el primer movimiento real del mouse (Safari pone movementX en cero, así que compara la posición).
export function rolando() {
  const html = document.documentElement;
  let px = -1, py = -1;
  addEventListener('scroll', () => html.classList.add('is-scrolling'), { passive: true });
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (px >= 0 && Math.abs(e.clientX - px) + Math.abs(e.clientY - py) > 2) html.classList.remove('is-scrolling');
    px = e.clientX;
    py = e.clientY;
  }, { passive: true });
}
