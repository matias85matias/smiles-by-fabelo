// La guía: el freno del scroll. La página siempre se desplaza pegada al gesto y nunca se detiene sola, pero tiene un tope de
// velocidad para la rueda y el trackpad (teclado, barra de desplazamiento y enlaces siguen libres): el destino del scroll nunca
// queda más de AVANCO pantallas por delante de donde está la página. Por fuerte que sea el gesto, la película avanza como máximo
// ~0.9 pantallas por segundo y cada pasaje tiene tiempo de reproducirse.
// El táctil pasa directo: en el celular el scroll es el nativo, y ningún script lo toca en medio del dedo o de la inercia.

const AVANCO = 0.21; // pantallas de holgura entre el destino y la página (con el lerp 0.1 de Lenis: ~0.9 pantallas/s como máximo)

export function criarGuia({ lenis }) {
  if (!lenis) return null;

  // rueda (mouse y trackpad): el destino avanza junto, pero nunca se aleja más de AVANCO de la página
  function roda(data) {
    const { deltaY, event } = data;
    if (event.ctrlKey || !deltaY) return true;
    const alvo = lenis.targetScroll;
    const dir = Math.sign(deltaY);
    const lim = lenis.animatedScroll + dir * AVANCO * innerHeight;
    const novo = dir > 0 ? Math.max(alvo, Math.min(alvo + deltaY, lim)) : Math.min(alvo, Math.max(alvo + deltaY, lim));
    data.deltaY = novo - alvo;
    if (Math.abs(data.deltaY) < 0.5) { if (event.cancelable) event.preventDefault(); return false; }
    return true;
  }

  lenis.options.virtualScroll = (data) => (data.event.type.includes('touch') ? true : roda(data));
  return {};
}
