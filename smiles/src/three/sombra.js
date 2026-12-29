// La sombra del implante, hecha en el propio WebGL: el escenario se dibuja de nuevo en baja resolución (solo importa
// el alfa), desenfocado en dos pasadas y puesto debajo del dibujo, desplazado hacia abajo. Es el mismo drop-shadow
// (desplazado hacia abajo y desenfocado) que haría un filtro CSS, sin rehacer un desenfoque a pantalla completa en cada cuadro.
// Son dos capas, como un drop-shadow doble: una amplia y caída (el peso en el piso) y una corta y ajustada, que dibuja el
// contorno y despega el blanco de la corona del fondo blanco.
// Cada pieza entra en la silueta con su opacidad: una pieza que se desvanece hace que la sombra se desvanezca junto, una pieza que se encoge
// encoge la sombra (userData.sombra ajusta la fuerza de una pieza, como la cáscara casi transparente del alineador).
import * as THREE from 'three';

const SIGMA = 3; // el desenfoque, en px de la baja resolución (su tamaño se elige para dar el desenfoque pedido)
const RAIO = 6;
const pesos = Array.from({ length: RAIO + 1 }, (_, i) => Math.exp(-(i * i) / (2 * SIGMA * SIGMA)));
const soma = pesos.reduce((s, p, i) => s + (i ? 2 * p : p), 0);
const PESOS = pesos.map((p) => (p / soma).toFixed(6));

const VERTICE = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// desenfoque gaussiano separable, solo en el alfa
const DESFOCA = `
uniform sampler2D tMapa;
uniform vec2 uPasso;
varying vec2 vUv;
void main() {
  float a = texture2D(tMapa, vUv).a * ${PESOS[0]};
  ${PESOS.slice(1).map((p, k) => `a += (texture2D(tMapa, vUv + uPasso * ${k + 1}.0).a + texture2D(tMapa, vUv - uPasso * ${k + 1}.0).a) * ${p};`).join('\n  ')}
  gl_FragColor = vec4(0.0, 0.0, 0.0, a);
}`;
// la sombra en el color y la fuerza del drop-shadow, desplazada hacia abajo
const COMPOE = `
uniform sampler2D tMapa;
uniform float uDesloca;
uniform vec3 uCor;
uniform float uForca;
varying vec2 vUv;
void main() {
  float a = texture2D(tMapa, vUv + vec2(0.0, uDesloca)).a;
  gl_FragColor = vec4(uCor, a * uForca);
}`;

const CAMADAS = [
  { forca: 0.26, deslocaU: 26, desfocaU: 34 }, // amplia, caída
  { forca: 0.34, deslocaU: 4, desfocaU: 10 }, // ajustada: el contorno
];

export function criaSombra(renderer, { cor = [40, 56, 84], camadas = CAMADAS, camada = 1, cortada = null } = {}) {
  // la silueta: negro con la opacidad de cada pieza, sin prueba de profundidad (el alfa solo se suma, en cualquier orden).
  // Pieza con corte (material.userData.corte === 'acima'): la silueta pasa por el mismo corte (`cortada` prepara el
  // material), y lo que se volvió nube de puntos en el escaneo no hace sombra.
  const chapado = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, depthTest: false, depthWrite: false });
  const chapadoCorte = cortada ? cortada(chapado.clone()) : chapado;
  const daPeca = new WeakMap();
  const trocados = [];
  function poeSilhueta(scene) {
    scene.traverseVisible((o) => {
      if (!o.isMesh || !o.layers.isEnabled(camada)) return;
      let m = daPeca.get(o);
      const orig = o.material;
      if (!m) {
        // clone() no lleva el onBeforeCompile: el corte va a mano (el mismo programa para todas las piezas)
        const molde = orig.userData.corte === 'acima' ? chapadoCorte : chapado;
        m = molde.clone();
        m.onBeforeCompile = molde.onBeforeCompile;
        m.customProgramCacheKey = molde.customProgramCacheKey;
        daPeca.set(o, m);
      }
      m.opacity = (orig.transparent ? orig.opacity : 1) * (o.userData.sombra ?? 1);
      trocados.push(o, orig);
      o.material = m;
    });
  }
  function tiraSilhueta() {
    for (let i = 0; i < trocados.length; i += 2) trocados[i].material = trocados[i + 1];
    trocados.length = 0;
  }

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const desfoca = new THREE.ShaderMaterial({
    uniforms: { tMapa: { value: null }, uPasso: { value: new THREE.Vector2() } },
    vertexShader: VERTICE, fragmentShader: DESFOCA, depthTest: false, depthWrite: false,
  });
  const corV = new THREE.Vector3(cor[0] / 255, cor[1] / 255, cor[2] / 255);
  const C = camadas.map((c) => {
    const rtCena = new THREE.WebGLRenderTarget(16, 16);
    const rtA = new THREE.WebGLRenderTarget(16, 16, { depthBuffer: false });
    const rtB = new THREE.WebGLRenderTarget(16, 16, { depthBuffer: false });
    const compoe = new THREE.ShaderMaterial({
      uniforms: { tMapa: { value: rtB.texture }, uDesloca: { value: 0 }, uCor: { value: corV }, uForca: { value: c.forca } },
      vertexShader: VERTICE, fragmentShader: COMPOE, transparent: true, depthTest: false, depthWrite: false,
    });
    return { ...c, rtCena, rtA, rtB, compoe, rw: 16, rh: 16 };
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), desfoca);
  quad.frustumCulled = false;
  const cena = new THREE.Scene();
  cena.add(quad);

  /** w y h: el canvas en px CSS; u: la escala de escena (--u) */
  function tamanho(w, h, u) {
    for (const c of C) {
      // el desenfoque del CSS (radio desfocaU·u, sigma la mitad) cae en SIGMA px en esta resolución
      const f = Math.min(1, SIGMA / ((c.desfocaU / 2) * u));
      c.rw = Math.max(16, Math.round(w * f));
      c.rh = Math.max(16, Math.round(h * f));
      c.rtCena.setSize(c.rw, c.rh);
      c.rtA.setSize(c.rw, c.rh);
      c.rtB.setSize(c.rw, c.rh);
      c.compoe.uniforms.uDesloca.value = (c.deslocaU * u) / h; // en uv: la sombra cae hacia abajo en la pantalla
    }
  }

  /** dibuja la sombra en el canvas (limpiando antes); el escenario va encima, sin limpiar */
  const camSombra = new THREE.PerspectiveCamera();
  function desenha(scene, cam, forcaAgora = 1) {
    camSombra.copy(cam);
    camSombra.layers.set(camada);
    poeSilhueta(scene);
    for (const c of C) {
      renderer.setRenderTarget(c.rtCena);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camSombra);
    }
    tiraSilhueta();
    renderer.setRenderTarget(null);
    renderer.clear();
    for (const c of C) {
      quad.material = desfoca;
      desfoca.uniforms.tMapa.value = c.rtCena.texture;
      desfoca.uniforms.uPasso.value.set(1 / c.rw, 0);
      renderer.setRenderTarget(c.rtA);
      renderer.render(cena, camera);
      desfoca.uniforms.tMapa.value = c.rtA.texture;
      desfoca.uniforms.uPasso.value.set(0, 1 / c.rh);
      renderer.setRenderTarget(c.rtB);
      renderer.render(cena, camera);
      renderer.setRenderTarget(null);
      quad.material = c.compoe;
      c.compoe.uniforms.uForca.value = c.forca * forcaAgora;
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(cena, camera);
      renderer.autoClear = auto;
    }
  }

  /**
   * Los shaders compilan en paralelo, sin trabar la página: el desenfoque, la composición y la variante de la silueta para la
   * baja resolución (dibujar en un destino fuera de pantalla pide otro programa que el de la pantalla).
   */
  function compila(scene, cam) {
    const prontos = [];
    renderer.setRenderTarget(C[0].rtCena);
    const antes = scene.overrideMaterial;
    for (const m of new Set([chapado, chapadoCorte])) {
      scene.overrideMaterial = m;
      prontos.push(renderer.compileAsync(scene, cam));
    }
    scene.overrideMaterial = antes;
    renderer.setRenderTarget(C[0].rtA);
    quad.material = desfoca;
    prontos.push(renderer.compileAsync(cena, camera));
    renderer.setRenderTarget(null);
    quad.material = C[0].compoe;
    prontos.push(renderer.compileAsync(cena, camera));
    quad.material = desfoca;
    return Promise.all(prontos);
  }

  return { tamanho, desenha, compila };
}
