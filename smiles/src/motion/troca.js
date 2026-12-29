// Escenas en el celular: el implante queda fijo en la mitad de abajo de la pantalla y los textos (la apertura y cada paso) quedan
// apilados arriba, en el mismo lugar. La escena se divide en tramos iguales de scroll, uno por bloque; cuando el scroll
// pasa de un tramo al otro, el bloque activo cambia con un fundido, sin moverse. El escenario usa los mismos
// tramos para los hitos del 3D (trechoDoPasso), así el diente cambia junto con el texto.
// La escena del vidrio (.cena--meio) queda fuera: ahí el efecto es que el texto pase por detrás del vidrio.

const MQ = matchMedia('(max-width: 760px)');

/** Dónde ocurre el paso j (1 = el primero después de la apertura) en el progreso de la escena, con n bloques en total. */
export const trechoDoPasso = (j, n) => (j + 0.55) / n;

export function trocaTextos() {
  const cenas = [...document.querySelectorAll('.cena:not(.cena--meio)')].map((cena) => {
    const blocos = [...cena.querySelectorAll('.cena__abre, .passo')];
    cena.style.setProperty('--blocos', blocos.length);
    return { cena, blocos, topo: 0, curso: 1, atual: -1 };
  });
  if (!cenas.length) return;

  // la altura de la pantalla en 100lvh, la misma que usa el escenario (en iOS el innerHeight cambia con la barra de Safari): texto y
  // 3D cambian en el mismo punto
  const sonda = document.createElement('div');
  sonda.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none';
  document.body.append(sonda);

  function mede() {
    const H = sonda.offsetHeight || innerHeight;
    for (const c of cenas) {
      c.topo = c.cena.getBoundingClientRect().top + scrollY;
      c.curso = Math.max(1, c.cena.offsetHeight - H);
    }
  }

  function confere() {
    if (!MQ.matches) return;
    for (const c of cenas) {
      const p = Math.min(1, Math.max(0, (scrollY - c.topo) / c.curso));
      const i = Math.min(c.blocos.length - 1, Math.floor(p * c.blocos.length));
      if (i === c.atual) continue;
      c.atual = i;
      c.blocos.forEach((b, k) => b.classList.toggle('is-atual', k === i));
    }
  }

  function liga() {
    for (const c of cenas) {
      c.cena.classList.toggle('cena--troca', MQ.matches);
      c.atual = -1;
      if (!MQ.matches) c.blocos.forEach((b) => b.classList.remove('is-atual'));
    }
    mede();
    confere();
  }

  let agendado = false;
  addEventListener('scroll', () => {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => { agendado = false; confere(); });
  }, { passive: true });
  MQ.addEventListener('change', liga);
  liga();
  // la altura de la página cambia con las fuentes, las imágenes y el refresh de ScrollTrigger: mide de nuevo
  return { mede: () => { mede(); confere(); } };
}
