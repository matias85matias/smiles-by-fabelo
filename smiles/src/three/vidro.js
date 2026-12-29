// El texto que deforma el vidrio: el vidrio de three.js (transmission) solo refracta lo que está dentro del WebGL. Por eso la
// palabra gigante y la frase entre corchetes de la sección se dibujan de nuevo en un canvas, en el lugar exacto en que el
// navegador pone cada línea (misma fuente, tamaño, peso y espaciado), y ese dibujo se vuelve un plano detrás del
// implante. El plano sigue a la sección en pantalla en cada cuadro. El texto del HTML sigue ahí, transparente.
import * as THREE from 'three';

const Z = 900; // distancia (px) del plano detrás del implante

export function criaFundoVidro({ secao, renderer }) {
  const tela = document.createElement('canvas');
  const ctx = tela.getContext('2d');
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.minFilter = THREE.LinearFilter;
  textura.generateMipmaps = false;
  const malha = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    // color 2× : en pantalla se satura en el mismo blanco de la sección; dentro del vidrio (que pasa por el tone mapping) llega blanco
    new THREE.MeshBasicMaterial({ map: textura, toneMapped: false, color: new THREE.Color(2, 2, 2) }),
  );
  malha.visible = false;
  malha.renderOrder = -1;
  // columna blanca detrás del implante, de la franja del texto hasta el pie de la sección: sin ella, el perno de vidrio debajo de la franja
  // veía el vacío del canvas y desaparecía (vidrio medio transparente sobre blanco)
  const coluna = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ toneMapped: false, color: new THREE.Color(2, 2, 2) }),
  );
  coluna.visible = false;
  coluna.renderOrder = -1;
  const grupo = new THREE.Group();
  grupo.add(malha, coluna);
  let coluna0 = 0, coluna1 = 0, larguraColuna = 0; // la columna sigue al implante (el escenario dice dónde está)

  let faixa = { top: 0, h: 0, w: 0 }, k = 1, W = 0, H = 0, pronto = false, ultima = '';

  function desenha() {
    const r0 = secao.getBoundingClientRect();
    const linhas = [...secao.querySelectorAll('[data-vidro] .vl')];
    if (!linhas.length || !r0.width) return;
    const caixas = linhas.map((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return r.getBoundingClientRect();
    });
    const pad = 0.3 * innerHeight; // la franja va un poco más allá del texto: el vidrio ve blanco alrededor
    const top = Math.max(0, Math.min(...caixas.map((c) => c.top)) - r0.top - pad);
    const bottom = Math.min(r0.height, Math.max(...caixas.map((c) => c.bottom)) - r0.top + pad);
    faixa = { top, h: bottom - top, w: r0.width };
    const dpr = Math.min(devicePixelRatio, 1.5);
    tela.width = Math.round(faixa.w * dpr);
    tela.height = Math.round(faixa.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = getComputedStyle(secao).backgroundColor || '#fcfcfd';
    ctx.fillRect(0, 0, faixa.w, faixa.h);
    linhas.forEach((el, i) => {
      const cs = getComputedStyle(el);
      const c = caixas[i];
      let texto = el.textContent;
      if (cs.textTransform === 'uppercase') texto = texto.toLocaleUpperCase('es');
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      ctx.fillStyle = getComputedStyle(el.closest('[data-vidro]')).getPropertyValue('--cor-texto').trim() || '#0e1013';
      ctx.textBaseline = 'alphabetic';
      const m = ctx.measureText(texto);
      const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
      // la línea base dentro de la caja de la línea (media interlínea arriba y abajo)
      const base = c.top - r0.top - top + (c.height - (asc + desc)) / 2 + asc;
      ctx.fillText(texto, c.left - r0.left, base);
    });
    textura.needsUpdate = true;
    renderer.initTexture(textura);
    pronto = true;
    secao.classList.add('vidro-pronto');
  }

  return {
    malha: grupo,
    layout({ W: w, H: h, D }) {
      W = w; H = h;
      k = (D + Z) / D; // el plano está detrás del plano de la página: crece para cubrir lo mismo de la pantalla
      document.fonts.ready.then(desenha);
    },
    /** dónde está el implante en la pantalla: la columna blanca va del centro de la franja hasta su punta */
    implante({ x, base, largura }) { coluna0 = x; coluna1 = base; larguraColuna = largura; },
    atualiza() {
      if (!pronto) { malha.visible = false; return; }
      const r = secao.getBoundingClientRect();
      const top = r.top + faixa.top;
      const visivel = top < H && r.bottom > 0;
      malha.visible = coluna.visible = visivel;
      if (!visivel) return;
      const cx = r.left + faixa.w / 2, cy = top + faixa.h / 2;
      malha.position.set((cx - W / 2) * k, (H / 2 - cy) * k, -Z);
      malha.scale.set(faixa.w * k, faixa.h * k, 1);
      // la columna: blanco detrás del implante entero, desde arriba de la sección (o de la pantalla) hasta su punta
      const c0 = Math.max(r.top, -H * 0.2), c1 = Math.min(r.bottom, coluna1);
      coluna.visible = c1 > c0;
      coluna.position.set((coluna0 - W / 2) * k, (H / 2 - (c0 + c1) / 2) * k, -Z - 1);
      coluna.scale.set(larguraColuna * k, Math.max(1, c1 - c0) * k, 1);
    },
    /** ¿la sección del vidrio está en pantalla? */
    naTela() {
      if (!pronto) return false;
      const r = secao.getBoundingClientRect();
      return r.top < H && r.bottom > 0;
    },
    /** cambia cuando el plano se mueve en la pantalla (el escenario solo redibuja si algo cambió) */
    chave() {
      if (!pronto) return '0';
      const r = secao.getBoundingClientRect();
      return `${Math.round(r.top)}|${Math.round(r.left)}`;
    },
  };
}
