// El escenario: un canvas fijo encima de la página, con el implante. Cada sección marca en el HTML un hueco ([data-vaga]) donde el
// implante debe quedar; el escenario mide el hueco en vivo y lleva el implante de uno al otro con el scroll. Ninguna sección
// traba la página: en las escenas, el hueco queda en un bloque sticky y el texto sigue desplazándose; el progreso de la escena (cuánto
// se ha desplazado) dirige lo que le pasa al implante ahí dentro.
//
// Cámara en píxeles: 1 unidad de mundo = 1 px en el plano z = 0. El implante se mide en mm; la escala (px por mm) sale
// de la altura del hueco.
import * as THREE from 'three';
import { criaImplante, CORTE, BORDA, COBALTO, ESCALA, silhuetaCortada } from './implante.js';
import { criaAmbiente } from './ambiente.js';
import { criaFundoVidro } from './vidro.js';
import { criaSombra } from './sombra.js';
import { trechoDoPasso } from '../motion/troca.js';

const FOV = 20;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const DOIS_PI = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const trecho = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
const suave = (t) => t * t * (3 - 2 * t);
const io = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const sai = (t) => 1 - (1 - t) ** 3;

// las piezas de los tratamientos (carilla, escala de color, alineador) van de 0 a 2: de 0 a 1 llegan, de 1 a 2 se van
// (encogiéndose y desvaneciéndose, con la sombra junto). Antes de la escena valen 0; después, 2.
const FORA = { faceta: 2, escala: 2, alinhador: 2 };

// cuánto se separan las piezas en la vista explosionada (mm)
const E_COROA = 4.6, E_ROSCA = 4.2;

// todo lo que el implante puede hacer; el escenario interpola cada campo entre los huecos
const CAMPOS = ['x', 'y', 's', 'rx', 'ry', 'rz', 'e1', 'e2', 'giroRosca', 'rxCoroa', 'vidro', 'partes', 'faceta',
  'amarelo', 'escala', 'alinhador', 'corte', 'sombra', 'visivel'];
const BASE = { rx: 0, ry: 0, rz: 0, e1: 0, e2: 0, giroRosca: 0, rxCoroa: 0, vidro: 0, partes: 1, faceta: 0, amarelo: 0,
  escala: 0, alinhador: 0, corte: 0, sombra: 1, visivel: 1 };

/**
 * El guion. `ancora`: qué parte cabe en el hueco (la corona, el implante entero o abierto). `interno(p, m)`: lo que
 * cambia mientras la escena se desplaza (p de 0 a 1; m = dónde cada bloque de texto [data-passo] pasa por el centro de la pantalla).
 * `gira`: cuánto gira mientras el hueco avanza con la página. `chegada`: medias vueltas en el pasaje hasta este hueco.
 */
const ROTEIRO = {
  hero: { ancora: 'coroa', rx: 0.1, ry: -0.42 },
  pecas: {
    ancora: 'explodido', sombra: 0.8,
    interno: (p, m) => {
      const C = m.coroa ?? 0.3, P = m.pilar ?? 0.55, R = m.rosca ?? 0.8;
      const abre = io(trecho(p, 0.0, C));
      const c = io(trecho(p, C - 0.16, C + 0.02));
      const r = io(trecho(p, P - 0.16, P + 0.02));
      return {
        // se inclina mientras se abre, como en una vista explosionada: se ve la parte de arriba del pilar y el hueco de la corona
        rx: 0.06 + 0.26 * abre,
        rz: -0.2 * abre,
        ry: 0.2 + 1.3 * p,
        e1: E_COROA * c,
        e2: E_ROSCA * r,
        rxCoroa: -0.62 * c,
        giroRosca: DOIS_PI * io(trecho(p, R - 0.2, R + 0.1)),
      };
    },
  },
  tratamentos: {
    ancora: 'coroa', partes: 0, rx: 0.16, sombra: 0.9,
    interno: (p, m) => {
      const L = m.lente ?? 0.3, C = m.clareamento ?? 0.55;
      return {
        ry: -0.3 + 0.9 * p,
        amarelo: 1 - io(trecho(p, C - 0.1, C + 0.12)),
        faceta: io(trecho(p, L - 0.2, L - 0.02)) + io(trecho(p, C - 0.22, C - 0.08)),
        escala: io(trecho(p, C - 0.2, C - 0.06)),
      };
    },
  },
  planejamento: {
    ancora: 'inteiro', rx: 0.08, sombra: 0.8, ...FORA,
    interno: (p, m) => {
      const T = m.tomografia ?? 0.2, E = m.escaneamento ?? 0.42, G = m.cirurgia ?? 0.62, K = m.coroa ?? 0.84;
      const separa = io(trecho(p, E, G)) * (1 - io(trecho(p, G + 0.1, K)));
      return {
        ry: 0.5 + 2.2 * p,
        // el anillo del escáner baja volviendo el implante puntos; en la corona a medida, sube y devuelve la pieza
        corte: io(trecho(p, T - 0.02, E + 0.04)) * (1 - io(trecho(p, G + 0.1, K + 0.04))),
        e1: 1.4 * separa,
        e2: 1.2 * separa,
      };
    },
  },
  claras: {
    ancora: 'coroa', rx: 0.04, ...FORA,
    interno: (p) => ({
      ry: 0.35 + 1.8 * p,
      vidro: suave(trecho(p, 0.04, 0.2)) * (1 - suave(trecho(p, 0.86, 0.99))),
      sombra: 0.25,
    }),
  },
  // equipo y preguntas: el implante no tiene nada que hacer ahí; sale con la página y vuelve en la sección siguiente
  equipe: { some: true, ...FORA },
  agendar: { ancora: 'coroa', partes: 0, rx: 0.12, ry: -0.3, gira: 0.25, ...FORA },
  perguntas: { some: true, ...FORA },
  rodape: { ancora: 'inteiro', rx: 0, ry: 0, chegada: 3, sombra: 0.5, ...FORA },
};

export async function criaPalco({ canvas, celular, reduzido }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  // en desarrollo, ?dpr=1.5 y ?sombra=0 ayudan a medir el costo de cada cosa
  const opc = import.meta.env.DEV ? new URLSearchParams(location.search) : new URLSearchParams();
  let dpr = Number(opc.get('dpr')) || Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.transmissionResolutionScale = celular ? 0.5 : 0.6; // la refracción del vidrio en menor resolución
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.environment = criaAmbiente(renderer);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 20000);
  const principal = new THREE.DirectionalLight('#fffaf3', 1.7);
  principal.position.set(-0.7, 1, 0.75);
  const recorte = new THREE.DirectionalLight('#e6eeff', 0.8);
  recorte.position.set(0.8, 0.35, -0.7);
  scene.add(principal, recorte);
  const sombra = criaSombra(renderer, { cortada: silhuetaCortada });

  // raíz: posición, escala e inclinación; giro: el giro en el eje del implante
  const imp = criaImplante({ leve: celular });
  const raiz = new THREE.Group();
  const giro = new THREE.Group();
  giro.add(imp.raiz);
  raiz.add(giro);
  scene.add(raiz);

  // medidas reales de las piezas (mm)
  const caixa = new THREE.Box3();
  imp.raiz.updateMatrixWorld(true);
  const bCoroa = caixa.setFromObject(imp.coroa.children[0], true).clone();
  const bRosca = caixa.setFromObject(imp.rosca.children[0], true).clone();
  const TOPO = bCoroa.max.y, APICE = bRosca.min.y, MARGEM = 2.4;
  const ANCORAS = {
    coroa: [TOPO, MARGEM],
    inteiro: [TOPO, APICE],
    explodido: [TOPO + E_COROA, APICE - E_ROSCA],
  };
  const MEIO_COROA = (TOPO + MARGEM) / 2;
  // el centro de la carilla (se encoge alrededor de él) y la cáscara del alineador, casi toda transparente, con sombra suave
  imp.faceta.geometry.computeBoundingBox();
  const MEIO_FACETA = imp.faceta.geometry.boundingBox.getCenter(new THREE.Vector3());
  imp.alinhador.userData.sombra = 0.35;

  // el anillo del escáner (cobalto) y su brillo, sujetos a la raíz (no giran con el implante)
  const anelScan = new THREE.Group();
  const anelGeo = new THREE.TorusGeometry(6.4, 0.05, 8, 240);
  anelGeo.rotateX(Math.PI / 2);
  const brilhoGeo = new THREE.TorusGeometry(6.4, 0.45, 12, 240);
  brilhoGeo.rotateX(Math.PI / 2);
  const anelMat = new THREE.MeshBasicMaterial({ color: COBALTO, transparent: true, toneMapped: false, depthWrite: false });
  const brilhoMat = new THREE.MeshBasicMaterial({ color: COBALTO, transparent: true, opacity: 0.12, toneMapped: false, depthWrite: false });
  anelScan.add(new THREE.Mesh(anelGeo, anelMat), new THREE.Mesh(brilhoGeo, brilhoMat));
  anelScan.children.forEach((m) => { m.renderOrder = 3; });
  anelScan.visible = false;
  raiz.add(anelScan);
  const nuvens = [];
  imp.raiz.traverse((o) => { if (o.isPoints) nuvens.push(o); });

  // ---- materiales: porcelana, titanio, amarillento (antes del blanqueamiento) y vidrio
  const M = imp.mat;
  const base = {};
  for (const k of ['ceramica', 'polido', 'titanio', 'anodizado']) {
    base[k] = { color: M[k].color.clone(), roughness: M[k].roughness, metalness: M[k].metalness, env: M[k].envMapIntensity, iri: M[k].iridescence };
  }
  const BRANCO = new THREE.Color('#ffffff'), AZUL_VIDRO = new THREE.Color('#e6ecff');
  // el tono de antes del blanqueamiento: el color de los vértices del diente ya es marfil, así que el objetivo es un escalón más claro que el A3
  const A3 = new THREE.Color(ESCALA[2][1]);
  const corCoroa = new THREE.Color();
  let ultimaMat = '';
  function materiais(v, amarelo) {
    v = Math.round(v * 400) / 400;
    amarelo = Math.round(amarelo * 400) / 400;
    const k = `${v}|${amarelo}`;
    if (k === ultimaMat) return;
    ultimaMat = k;
    const t = (m, b, cor = BRANCO) => {
      m.transmission = v;
      m.color.copy(b.color).lerp(cor, v);
      m.roughness = lerp(b.roughness, 0.035, v);
      m.dispersion = 0.55 * v;
      m.envMapIntensity = lerp(b.env, 1.25, v);
    };
    corCoroa.copy(base.ceramica.color).lerp(A3, amarelo);
    t(M.ceramica, { ...base.ceramica, color: corCoroa });
    M.ceramica.thickness = 3.2;
    for (const n of ['polido', 'titanio']) { t(M[n], base[n]); M[n].metalness = 1 - v; M[n].thickness = 2.2; }
    t(M.anodizado, base.anodizado, AZUL_VIDRO);
    M.anodizado.metalness = lerp(base.anodizado.metalness, 0, v);
    M.anodizado.iridescence = lerp(base.anodizado.iri, 0, v);
    M.anodizado.thickness = 1.6;
    BORDA.value = v;
    M.escuro.transparent = v > 0;
    M.escuro.opacity = 1 - v;
    M.escuro.visible = v < 0.99;
  }

  // el texto de la sección del vidrio, dibujado en un plano detrás del implante (es lo que el vidrio deforma)
  const secaoVidro = document.querySelector('.claras');
  const fundoVidro = secaoVidro ? criaFundoVidro({ secao: secaoVidro, renderer }) : null;
  if (fundoVidro) scene.add(fundoVidro.malha);

  // ---- huecos
  const vagas = [...document.querySelectorAll('[data-vaga]')]
    .map((el) => ({ el, nome: el.dataset.vaga, cfg: ROTEIRO[el.dataset.vaga], faixa: [0, 0], marcos: {} }))
    .filter((v) => v.cfg);

  let W = 0, H = 0, D = 0;
  const sonda = document.createElement('div');
  sonda.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none';
  document.body.append(sonda);
  const alturaTela = () => (celular ? sonda.offsetHeight || innerHeight : innerHeight);
  let chave = '', pronto = false;

  /**
   * Tramo de scroll de cada hueco. Hueco dentro de una escena (.cena, con el bloque sticky): desde que la escena toca el
   * borde de arriba hasta que su pie llega al pie de la pantalla. Hueco común: el punto en que su centro pasa por el centro
   * de la pantalla. Todo limitado al final de la página.
   */
  function layout() {
    W = innerWidth;
    H = alturaTela();
    renderer.setSize(W, H, false);
    D = H / 2 / TAN;
    camera.aspect = W / H;
    camera.position.set(0, 0, D);
    camera.near = D * 0.2;
    camera.far = D * 4;
    camera.updateProjectionMatrix();
    sombra.tamanho(W, H, W < 760 ? Math.min(W / 390, H / 760) : Math.min(W / 1440, H / 900));
    const fim = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    for (const v of vagas) {
      v.ancora = getComputedStyle(v.el).getPropertyValue('--ancora').trim() || v.cfg.ancora;
      const cena = v.el.closest('.cena');
      v.fixa = v.el.closest('.cena__fixa');
      v.troca = !!cena?.classList.contains('cena--troca');
      if (cena) {
        const r = cena.getBoundingClientRect();
        const topo = r.top + scrollY;
        v.faixa = [clamp(topo, 0, fim), clamp(topo + r.height - H, 0, fim)];
        v.marcos = {};
        // celular: los textos cambian en su lugar, por tramos iguales de scroll; el paso ocurre en su tramo
        if (cena.classList.contains('cena--troca')) {
          const passos = [...cena.querySelectorAll('[data-passo]')];
          passos.forEach((b, j) => { v.marcos[b.dataset.passo] = trechoDoPasso(j + 1, passos.length + 1); });
          continue;
        }
        for (const b of cena.querySelectorAll('[data-passo]')) {
          const rb = b.getBoundingClientRect();
          const y = rb.top + scrollY + rb.height / 2 - H / 2;
          v.marcos[b.dataset.passo] = clamp((y - v.faixa[0]) / Math.max(1, v.faixa[1] - v.faixa[0]), 0, 1);
        }
        continue;
      }
      if (v.nome === 'hero') { v.faixa = [0, 0]; continue; }
      const r = v.el.getBoundingClientRect();
      const y = clamp(r.top + scrollY + r.height / 2 - H / 2, 0, fim);
      v.faixa = [y, y];
    }
    vagas.sort((a, b) => a.faixa[0] - b.faixa[0] || a.faixa[1] - b.faixa[1]);
    fundoVidro?.layout({ W, H, D });
    chave = '';
    pronto = false; // después de medir, el primer cuadro encaja sin suavizar
  }

  // pose de un hueco (en vivo: el hueco avanza con la página)
  function poseDa(v, p, Y) {
    if (v.cfg.some) {
      const pose = { ...BASE, x: W / 2, y: H / 2, s: 1, visivel: 0 };
      for (const c of CAMPOS) if (c in v.cfg) pose[c] = v.cfg[c];
      return pose;
    }
    const r = v.el.getBoundingClientRect();
    // celular, escena con cambio de textos: el hueco vale siempre en la posición fija (el bloque sticky arriba en la pantalla), también
    // antes y después de la escena. Así el implante queda abajo, quieto, incluso en el pasaje de una escena a la otra
    const topo = v.fixa?.isConnected && v.troca ? r.top - v.fixa.getBoundingClientRect().top : r.top;
    const [cima, baixo] = ANCORAS[v.ancora || v.cfg.ancora];
    const s = r.height / (cima - baixo);
    const pose = { ...BASE, x: r.left + r.width / 2, y: topo + cima * s, s };
    for (const c of CAMPOS) if (c in v.cfg) pose[c] = v.cfg[c];
    if (v.cfg.interno) Object.assign(pose, v.cfg.interno(p, v.marcos));
    if (v.cfg.gira) pose.ry += v.cfg.gira * ((Y - v.faixa[0]) / H) * 1.6;
    return pose;
  }

  // mouse: en el hero, el implante se inclina hacia el cursor en un resorte con impulso
  const alvo = { x: 0, y: 0 }, mola = { x: 0, y: 0, vx: 0, vy: 0 };
  if (!celular) {
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      alvo.x = (e.clientX / innerWidth) * 2 - 1;
      alvo.y = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });
  }

  const entrada = { t: reduzido ? 1 : 0 };
  const v3 = new THREE.Vector3();
  let ultimo = performance.now();
  const atual = { ...BASE, x: 0, y: 0, s: 1 };

  function alvoPara(Y) {
    let i = vagas.findIndex((v) => Y <= v.faixa[1]);
    if (i === -1) i = vagas.length - 1;
    const v = vagas[i];
    if (Y >= v.faixa[0] || i === 0) {
      const [a, b] = v.faixa;
      return poseDa(v, b > a ? clamp((Y - a) / (b - a), 0, 1) : 0, Y);
    }
    const ant = vagas[i - 1];
    const t = clamp((Y - ant.faixa[1]) / Math.max(1, v.faixa[0] - ant.faixa[1]), 0, 1);
    let A = poseDa(ant, 1, Y), B = poseDa(v, 0, Y);
    if (ant.cfg.some && v.cfg.some) return A;
    // saliendo hacia una sección sin implante: sube con la página y desaparece; al volver, llega por abajo y crece
    if (v.cfg.some) B = { ...A, y: A.y - H * 0.9, visivel: 0 };
    if (ant.cfg.some) A = { ...B, y: B.y + H * 0.9, visivel: 0 };
    const k = io(t);
    const pose = {};
    for (const c of CAMPOS) pose[c] = lerp(A[c], B[c], k);
    // media vuelta en cada pasaje (la última, la del pie de página, atornilla: varias vueltas)
    pose.ry += Math.PI * (v.cfg.chegada ?? 1) * k;
    // en medio del pasaje el implante se encoge un poco y vuelve: respira entre una escena y otra
    pose.s *= 1 - 0.06 * Math.sin(Math.PI * k);
    return pose;
  }

  const intervalos = [];
  let ultimoDesenho = 0, degrau = 0;
  function mede(agora) {
    const d = agora - ultimoDesenho;
    ultimoDesenho = agora;
    if (d > 70) { intervalos.length = 0; return; } // se detuvo y volvió: no cuenta
    intervalos.push(d);
    if (intervalos.length < 50) return;
    const m = [...intervalos].sort((a, b) => a - b)[25];
    intervalos.length = 0;
    if (m > 19 && dpr > 1 && degrau < 3 && !opc.get('dpr')) {
      degrau++;
      dpr = Math.max(1, dpr - 0.25);
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
      chave = '';
    }
  }

  function atualiza(Y) {
    if (!vagas.length || !W) return;
    const agora = performance.now();
    const dt = Math.min(0.05, (agora - ultimo) / 1000);
    ultimo = agora;
    for (const k of ['x', 'y']) {
      const vk = k === 'x' ? 'vx' : 'vy';
      mola[vk] += ((alvo[k] - mola[k]) * 40 - mola[vk] * 6.5) * dt;
      mola[k] += mola[vk] * dt;
    }

    const alvoPose = alvoPara(Y);
    // suavizado: posición y escala siguen la página casi al instante; el resto (giro, abrir, vidrio...) se desliza
    const kPos = pronto ? 1 - Math.exp(-dt * 26) : 1;
    const kMov = pronto ? 1 - Math.exp(-dt * 7) : 1;
    for (const c of CAMPOS) {
      const k = c === 'x' || c === 'y' || c === 's' ? kPos : kMov;
      atual[c] += (alvoPose[c] - atual[c]) * k;
    }
    pronto = true;
    const pose = { ...atual };

    const noHero = 1 - suave(clamp(Y / (H * 0.5), 0, 1));
    pose.ry += mola.x * 0.34 * noHero;
    pose.rx += mola.y * 0.09 * noHero;
    const e = sai(entrada.t);
    pose.y += (1 - e) * H * 0.55;
    pose.ry += (1 - e) * -2.4;

    const q = (n) => Math.round(n * 1000);
    const visivel = clamp(pose.visivel, 0, 1);
    if (visivel < 0.01 && !(fundoVidro?.naTela())) {
      if (chave !== 'vazio') { renderer.setRenderTarget(null); renderer.clear(); chave = 'vazio'; }
      return;
    }
    const nova = [W, H, ...CAMPOS.map((c) => q(pose[c])), fundoVidro?.chave() ?? ''].join();
    if (nova === chave) return;
    chave = nova;
    mede(agora);

    raiz.position.set(pose.x - W / 2, H / 2 - pose.y, 0);
    raiz.scale.setScalar(pose.s * suave(visivel));
    raiz.visible = visivel > 0.01;
    raiz.rotation.set(pose.rx, 0, pose.rz);
    giro.rotation.y = pose.ry;

    // piezas: abrir (vista explosionada), desaparecer (tratamientos muestra solo la corona)
    const partes = clamp(pose.partes, 0, 1);
    imp.coroa.position.y = pose.e1;
    imp.coroa.rotation.x = pose.rxCoroa;
    imp.pilar.visible = imp.rosca.visible = partes > 0.04;
    const cresce = suave(partes);
    imp.pilar.scale.set(cresce, cresce, cresce);
    imp.pilar.position.y = (1 - cresce) * 2.2;
    imp.rosca.scale.set(cresce, cresce, cresce);
    imp.rosca.position.y = -pose.e2 * cresce + (1 - cresce) * 2.2;
    imp.rosca.rotation.y = pose.giroRosca;

    // la carilla: llega por el frente y encaja; se va soltándose hacia el frente, encogiéndose y desvaneciéndose
    const f = clamp(pose.faceta, 0, 1), fs = clamp(pose.faceta - 1, 0, 1);
    imp.faceta.visible = f > 0.002 && fs < 0.998;
    const kf = 1 - 0.92 * io(fs);
    imp.faceta.scale.setScalar(kf);
    imp.faceta.position.copy(MEIO_FACETA).multiplyScalar(1 - kf);
    imp.faceta.position.x += (1 - f) * 7;
    imp.faceta.position.y += (1 - f) * 2.5;
    imp.faceta.position.z += (1 - f) * 16 + 4 * sai(fs);
    imp.faceta.rotation.set((1 - f) * -0.3, (1 - f) * 0.9, 0);
    M.faceta.opacity = suave(trecho(f, 0, 0.35)) * (1 - suave(trecho(fs, 0.1, 0.9)));

    // el alineador: baja sobre la corona; se va subiendo un poco y desvaneciéndose
    const a = clamp(pose.alinhador, 0, 1), as = clamp(pose.alinhador - 1, 0, 1);
    imp.alinhador.visible = a > 0.002 && as < 0.998;
    imp.alinhador.position.y = (1 - a) * 10 + 3 * sai(as);
    M.alinhador.opacity = suave(trecho(a, 0, 0.3)) * (1 - suave(as));

    // la escala de color: plaquitas en rueda alrededor de la corona; la del frente es el color de la corona ahora
    const esc = clamp(pose.escala, 0, 1), es = clamp(pose.escala - 1, 0, 1);
    imp.escala.visible = esc > 0.002 && es < 0.998;
    if (imp.escala.visible) {
      imp.escala.rotation.y = -pose.ry; // no gira junto con la corona
      imp.escala.position.y = MEIO_COROA;
      const n = imp.placas.length;
      const atualIdx = 1 + (1 - clamp(pose.amarelo, 0, 1)) * (n - 2); // A3 → BL1
      const R = lerp(4, W < 760 ? 8 : 10.5, sai(esc)); // en el celular el abanico se abre menos: cabe en el ancho
      imp.placas.forEach((pl, i) => {
        // abanico detrás y encima de la corona: de -62° a +62° alrededor del eje, en la mitad de atrás
        const u = i / (n - 1) - 0.5;
        const ang = -Math.PI / 2 + u * 2.2;
        const frente = Math.max(0, 1 - Math.abs(i - atualIdx));
        pl.position.set(R * Math.cos(ang), 3.2 + 1.6 * frente - Math.abs(u) * 2.2, R * Math.sin(ang) + 1.2 * frente);
        pl.rotation.set(0, 0, -u * 0.9);
        // a la salida, cada plaquita se encoge hasta desaparecer, del centro del abanico hacia las puntas
        const k = clamp(es * 1.6 - Math.abs(u) * 2 * 0.6, 0, 1);
        pl.visible = k < 0.998;
        pl.scale.setScalar(lerp(0.34, 0.44, frente) * lerp(0.5, 1, esc) * (1 - io(k)));
        pl.userData.mat.opacity = esc * (1 - suave(trecho(k, 0.3, 1)));
      });
    }

    // escaneo: el corte baja en mm desde la raíz (lo de arriba se vuelve puntos), el anillo marca la altura
    const corte = clamp(pose.corte, 0, 1);
    const ligado = corte > 0.003;
    const yCorte = lerp(TOPO + 0.6 + pose.e1, APICE - 0.6 - pose.e2, corte);
    anelScan.visible = ligado && corte < 0.997;
    anelScan.position.y = yCorte;
    anelMat.opacity = suave(trecho(corte, 0, 0.06)) * (1 - suave(trecho(corte, 0.94, 1)));
    brilhoMat.opacity = 0.12 * anelMat.opacity;
    raiz.updateMatrixWorld(true);
    v3.set(0, yCorte, 0);
    raiz.localToWorld(v3);
    CORTE.y.value = v3.y;
    CORTE.ligado.value = ligado ? 1 : 0;
    nuvens.forEach((n) => { n.visible = ligado; });

    materiais(pose.vidro, pose.amarelo);
    fundoVidro?.implante({ x: pose.x, base: pose.y + (-APICE + pose.e2 + 0.6) * pose.s, largura: 7.6 * pose.s });
    fundoVidro?.atualiza();
    raiz.updateMatrixWorld(true);

    // la sombra debajo (desaparece en el vidrio), el escenario encima
    if (opc.get('sombra') === '0') renderer.clear();
    else sombra.desenha(scene, camera, clamp(pose.sombra, 0, 1) * (1 - 0.85 * pose.vidro) * e);
    renderer.autoClear = false;
    renderer.render(scene, camera);
    renderer.autoClear = true;
  }

  layout();
  // compila las variantes (porcelana, vidrio, corte activo) antes del primer cuadro: cambiar en medio del scroll no
  // se traba
  materiais(1, 0);
  CORTE.ligado.value = 1;
  imp.faceta.visible = imp.alinhador.visible = imp.escala.visible = true;
  nuvens.forEach((n) => { n.visible = true; });
  await Promise.all([renderer.compileAsync(scene, camera), sombra.compila(scene, camera)]);
  materiais(0, 0);
  await renderer.compileAsync(scene, camera);
  materiais(1, 0);
  CORTE.ligado.value = 1;
  imp.faceta.visible = imp.alinhador.visible = imp.escala.visible = true;
  nuvens.forEach((n) => { n.visible = true; });
  raiz.position.set(0, 0, 0);
  raiz.scale.setScalar(H / 60);
  raiz.updateMatrixWorld(true);
  renderer.render(scene, camera);
  materiais(0, 0);
  renderer.render(scene, camera);
  renderer.clear();
  CORTE.ligado.value = 0;
  imp.faceta.visible = imp.alinhador.visible = imp.escala.visible = false;
  nuvens.forEach((n) => { n.visible = false; });

  return { layout, atualiza, renderer, entrada, get vagas() { return vagas; } };
}
