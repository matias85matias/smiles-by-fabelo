// Las interacciones de las secciones: testimonios (la tarjeta activa cambia la frase), preguntas (acordeón) y el
// formulario de cita (valida y, si hay WhatsApp configurado, arma el mensaje y lo abre; si no, llama al consultorio).
import { rolaPara } from './smooth.js';

export const WHATSAPP = '13058216388'; // +1 (305) 821-6388
export const TELEFONO = '+13058216388'; // (305) 821-6388

const idioma = () => (document.documentElement.lang === 'en' ? 'en' : 'es');

export function perguntas(raiz) {
  if (!raiz) return;
  const itens = [...raiz.querySelectorAll('.pergunta')];
  itens.forEach((li) => {
    const b = li.querySelector('.pergunta__q');
    b.addEventListener('click', () => {
      const abrir = !li.classList.contains('is-aberta');
      itens.forEach((o) => { o.classList.remove('is-aberta'); o.querySelector('.pergunta__q').setAttribute('aria-expanded', 'false'); });
      if (abrir) { li.classList.add('is-aberta'); b.setAttribute('aria-expanded', 'true'); }
    });
  });
}

const digitos = (s) => s.replace(/\D/g, '');
function mascara(v) {
  let d = digitos(v);
  d = d.slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

const TXT = {
  es: {
    enviando: 'Enviando…',
    whatsapp: 'Mensaje listo en WhatsApp',
    llamada: 'Abrimos el teléfono con el número del consultorio',
    okWhats: 'Abrimos WhatsApp con tu mensaje. Solo tienes que enviarlo.',
    okTel: 'Si no se abrió el marcador, llámanos al (305) 821-6388.',
  },
  en: {
    enviando: 'Sending…',
    whatsapp: 'Message ready on WhatsApp',
    llamada: 'We opened your phone with the practice number',
    okWhats: 'We opened WhatsApp with your message. Just hit send.',
    okTel: "If your dialer didn't open, call us at (305) 821-6388.",
  },
};

export function formulario(form, { lenis } = {}) {
  if (!form) return;
  const nome = form.querySelector('#f-nome');
  const whats = form.querySelector('#f-whats');
  const ok = form.querySelector('.form__ok');
  const com = form.querySelector('.form__com');
  let dentista = '';
  const erro = (input, sim) => input.closest('.campo').classList.toggle('is-erro', sim);
  const valido = {
    nome: () => nome.value.trim().length >= 2,
    whats: () => digitos(whats.value).length >= 10,
  };
  whats.addEventListener('input', () => { whats.value = mascara(whats.value); if (valido.whats()) erro(whats, false); });
  nome.addEventListener('input', () => { if (valido.nome()) erro(nome, false); });
  nome.addEventListener('blur', () => { if (nome.value) erro(nome, !valido.nome()); });
  whats.addEventListener('blur', () => { if (whats.value) erro(whats, !valido.whats()); });

  // las tarjetas del equipo eligen al dentista y llevan al formulario
  document.querySelectorAll('[data-dentista]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    dentista = a.dataset.dentista;
    com.querySelector('b').textContent = dentista;
    com.hidden = false;
    rolaPara(lenis, '#agendar');
    setTimeout(() => nome.focus({ preventScroll: true }), 1300);
  }));
  com.querySelector('button').addEventListener('click', () => { dentista = ''; com.hidden = true; });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const n = valido.nome(), w = valido.whats();
    erro(nome, !n);
    erro(whats, !w);
    if (!n || !w) { (n ? whats : nome).focus(); return; }
    const t = TXT[idioma()];
    const dados = new FormData(form);
    if (WHATSAPP) {
      const msg = idioma() === 'en'
        ? `Hi! My name is ${nome.value.trim()}. I'd like to schedule a ${dados.get('tratamento').toLowerCase()} visit`
          + `${dentista ? ` with ${dentista}` : ''}, preferably in the ${dados.get('periodo')}. My phone: ${whats.value}.`
        : `¡Hola! Me llamo ${nome.value.trim()}. Quiero agendar una cita de ${dados.get('tratamento').toLowerCase()}`
          + `${dentista ? ` con ${dentista}` : ''}, de preferencia en la ${dados.get('periodo')}. Mi teléfono: ${whats.value}.`;
      window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
      form.querySelector('.form__enviar span').textContent = t.whatsapp;
      ok.textContent = t.okWhats;
    } else {
      window.open(`tel:${TELEFONO}`, '_self');
      form.querySelector('.form__enviar span').textContent = t.llamada;
      ok.textContent = t.okTel;
    }
    form.classList.add('form--enviado');
  });
}

/** nav: la píldora blanca después del hero y el punto en la sección activa */
export function nav(navEl) {
  const links = [...navEl.querySelectorAll('.nav__links a')];
  const alvos = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const hero = document.querySelector('.hero');
  new IntersectionObserver(([en]) => navEl.classList.toggle('nav--solta', !en.isIntersecting || en.intersectionRatio < 0.12), { threshold: [0, 0.12, 0.3] }).observe(hero);
  const vis = new Map();
  const io = new IntersectionObserver((ens) => {
    ens.forEach((en) => vis.set(en.target, en.isIntersecting ? en.intersectionRect.height : 0));
    let melhor = null, h = 0;
    vis.forEach((v, k) => { if (v > h) { h = v; melhor = k; } });
    links.forEach((a) => a.classList.toggle('is-atual', h > innerHeight * 0.3 && document.querySelector(a.getAttribute('href')) === melhor));
  }, { threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] });
  alvos.forEach((s) => io.observe(s));

  // al desplazarse hacia abajo después del hero, la barra sube y sale; un poco hacia arriba, vuelve. En el hero, siempre visible.
  let ultimoY = scrollY, acumulado = 0, agendado = false;
  const confere = () => {
    agendado = false;
    const y = scrollY, d = y - ultimoY;
    ultimoY = y;
    if (y < innerHeight * 0.6) { acumulado = 0; navEl.classList.remove('nav--escondida'); return; }
    // el gesto necesita algunos px en la misma dirección: un temblor del scroll no hace parpadear la barra
    acumulado = Math.sign(d) === Math.sign(acumulado) ? acumulado + d : d;
    if (acumulado > 24) navEl.classList.add('nav--escondida');
    else if (acumulado < -12) navEl.classList.remove('nav--escondida');
  };
  addEventListener('scroll', () => { if (!agendado) { agendado = true; requestAnimationFrame(confere); } }, { passive: true });
}
