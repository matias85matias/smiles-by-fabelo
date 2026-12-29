// el CSS entra por el <link> del index.html (src/styles/site.css), antes de la primera pintura

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { criaScroll, rolaPara, toque } from './motion/smooth.js';
import { criarGuia } from './motion/guia.js';
import { scrollbar } from './motion/scrollbar.js';
import { trocaTextos } from './motion/troca.js';
import { rolando } from './motion/rolando.js';
import { perguntas, formulario, nav } from './motion/interacoes.js';
import { criaPalco } from './three/palco.js';
import { iniciaIdioma } from './i18n.js';

gsap.registerPlugin(ScrollTrigger);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
scrollTo(0, 0);

const $ = (q) => document.querySelector(q);
const $$ = (q) => [...document.querySelectorAll(q)];
const reduzido = document.documentElement.classList.contains('is-reduced');
const celular = toque || innerWidth < 760;

// antes que nada, medir: en el celular las escenas con pasos cambian de altura (troca.js)
const troca = trocaTextos();
const lenis = criaScroll({ reduzido });
criarGuia({ lenis });
lenis?.stop();
scrollbar({ lenis });
rolando();
nav($('.nav'));
perguntas($('.perguntas'));
formulario($('#form-agendar'), { lenis });
iniciaIdioma();

// textos por hito (tiempo fijo, nunca atados al scroll): entran cuando llegan, salen al volver
const blocos = '.cena__abre, .passo, .claras__fim, .equipe__topo, .equipe__palco, '
  + '.agendar__titulo, .agendar__grade, .perguntas__lado, .perguntas__lista';
for (const el of $$(blocos)) {
  ScrollTrigger.create({ trigger: el, start: 'top 80%', onEnter: () => el.classList.add('is-in'), onLeaveBack: () => el.classList.remove('is-in') });
}

// enlaces internos: con el mouse pasan por Lenis (el mismo tope de la rueda); en táctil, scroll nativo
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented) return;
  const alvo = document.querySelector(a.getAttribute('href'));
  if (!alvo) return;
  e.preventDefault();
  rolaPara(lenis, alvo);
});

const palco = criaPalco({ canvas: $('.palco'), celular, reduzido });

palco.then((p) => {
  ScrollTrigger.addEventListener('refresh', () => { troca?.mede(); p.layout(); });
  ScrollTrigger.refresh();
  gsap.ticker.add(() => {
    p.atualiza(scrollY);
  });
  let rt, ultW = innerWidth, ultH = innerHeight;
  addEventListener('resize', () => {
    if (toque && innerWidth === ultW && Math.abs(innerHeight - ultH) < 120) return;
    ultW = innerWidth;
    ultH = innerHeight;
    clearTimeout(rt);
    rt = setTimeout(() => ScrollTrigger.refresh(), 150);
  });
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  addEventListener('load', () => ScrollTrigger.refresh());

  // apertura: el título sube por línea y el implante sube girando hasta asentarse
  requestAnimationFrame(() => {
    $('.hero').classList.add('is-in');
    lenis?.start();
    gsap.to(p.entrada, { t: 1, duration: reduzido ? 0 : 2.1, ease: 'none', delay: 0.15, onComplete: () => { document.body.dataset.pronto = '1'; } });
  });
}).catch((erro) => {
  console.error(erro);
  $('.hero').classList.add('is-in');
  lenis?.start();
  document.body.dataset.pronto = '1';
});

if (import.meta.env.DEV) Object.assign(window, { __lenis: lenis, __palco: palco, gsap, ScrollTrigger });
