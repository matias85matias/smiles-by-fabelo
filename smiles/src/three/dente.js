// La corona del implante: un molar inferior, esculpido por un campo implícito:
// - las paredes tienen un lóbulo por cúspide, y los surcos de la cara vestibular y de la lingual nacen donde dos lóbulos se
//   encuentran (con la fosita al final del surco vestibular);
// - la mesa oclusal es un relieve de cinco cúspides cónicas y dos crestas marginales, con fisuras estrechas en los valles
//   entre ellas;
// - el borde entre pared y mesa lo redondea el propio campo.
// La malla es una grilla (ángulo × perfil) de revolución: cada punto se lleva, por el rayo que sale del centro de la corona,
// hasta la superficie del campo. Así la carilla, el alineador y la nube de puntos, que nacen de la misma grilla, siguen
// la forma nueva. El color (marfil, más cálido en el cuello, más frío en las puntas, pigmento en las fisuras) y la sombra de contacto
// quedan en los vértices; el material suma la textura fina del esmalte y la luz que atraviesa el borde.
import * as THREE from 'three';
import { clamp, suave, lerp, distAng, superficie, perfilLiso } from './malha.js';

// ---------------------------------------------------------------- mesa oclusal
// x es mesio-distal, z es vestíbulo-lingual (+z es la vestibular, la cara del frente)
const CUSPIDES = [
  { x: -2.5, z: 2.05, y: 9.9, s: 0.66, lobo: 0.2 }, // mesiovestibular
  { x: 0.62, z: 2.42, y: 9.8, s: 0.66, lobo: 0.2 }, // distovestibular
  { x: 3.08, z: 1.12, y: 9.42, s: 0.72, lobo: 0.12 }, // distal
  { x: -2.32, z: -2.2, y: 10.3, s: 0.6, lobo: 0.16 }, // mesiolingual
  { x: 1.88, z: -2.16, y: 10.16, s: 0.6, lobo: 0.16 }, // distolingual
].map((c) => {
  const d = Math.hypot(c.x, c.z);
  return { ...c, ox: c.x / d, oz: c.z / d, a: Math.atan2(c.z, c.x) };
});
const RHO = 0.72; // redondea la punta de las cúspides
// crestas marginales: los bordes mesial y distal de la mesa
const CRISTAS = [
  { x: -3.85, z0: -1.75, z1: 1.55, y: 9.16, s: 0.95 },
  { x: 3.98, z0: -1.45, z1: 0.5, y: 8.92, s: 0.95 },
];

const smax = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};

/** Una cúspide: cono de punta redondeada, más empinado hacia afuera (la ladera que se vuelve pared) que hacia adentro. */
function cuspide(c, x, z) {
  const dx = x - c.x, dz = z - c.z;
  const fora = dx * c.ox + dz * c.oz;
  const lado = dz * c.ox - dx * c.oz;
  const f = fora > 0 ? fora * 1.6 : fora * 0.92;
  return c.y - c.s * (Math.sqrt(f * f + lado * lado * 1.2 + RHO * RHO) - RHO);
}
/** Cresta marginal: cono a lo largo de un segmento en el borde de la mesa. */
function crista(k, x, z) {
  const dz = z - clamp(z, k.z0, k.z1);
  const dx = x - k.x;
  const fx = dx * Math.sign(k.x) > 0 ? dx * 1.8 : dx;
  return k.y - k.s * (Math.sqrt(fx * fx + dz * dz + 0.25) - 0.5);
}

const saida = { fissura: 0 };
/** Altura de la mesa oclusal en (x, z): el máximo suave de las piezas, menos la fisura en el valle entre las dos más altas. */
function relevo(x0, z0) {
  // el plano levemente torcido: un diente esculpido no tiene línea recta
  const x = x0 + 0.1 * Math.sin(1.9 * z0 + 0.4) + 0.05 * Math.sin(4.1 * z0 + 1.1);
  const z = z0 + 0.1 * Math.sin(1.7 * x0 + 1.2) + 0.05 * Math.sin(3.7 * x0 + 0.3);
  const r = Math.hypot(x0, z0), th = Math.atan2(z0, x0);
  // los valles entre las piezas son nítidos dentro de la mesa y lisos cerca del borde (por fuera, cúspide y cresta marginal
  // se vuelven un solo borde, sin pliegue)
  const k = lerp(0.3, 1.5, suave(3.0, 4.6, r));
  let h = -1e9, a1 = -1e9, a2 = -1e9;
  for (let i = 0; i < CUSPIDES.length; i++) {
    const v = cuspide(CUSPIDES[i], x, z);
    h = smax(h, v, k);
    if (v > a1) { a2 = a1; a1 = v; } else if (v > a2) a2 = v;
  }
  for (let i = 0; i < CRISTAS.length; i++) {
    const v = crista(CRISTAS[i], x, z);
    h = smax(h, v, k);
    if (v > a1) { a2 = a1; a1 = v; } else if (v > a2) a2 = v;
  }
  // la fisura desaparece antes del borde de la mesa, salvo donde baja por la pared (los surcos vestibular y lingual)
  let dentro = 1 - suave(3.2, 4.1, r);
  if (dentro < 1) {
    for (const g of SULCOS) {
      const d = distAng(th, g.a);
      if (d < 0.45) dentro = Math.max(dentro, Math.exp(-((d / 0.12) ** 2)));
    }
  }
  const fiss = Math.exp(-(((a1 - a2) / 0.34) ** 2)) * dentro;
  saida.fissura = fiss;
  return h - 0.2 * fiss;
}

// ---------------------------------------------------------------- paredes
const A_MD = 5.3, B_VL = 4.85, N_SUP = 2.25; // contorno en el plano: rectángulo redondeado
const Y_MARGEM = 2.4, R_MARGEM = 3.66; // donde se asienta en el pilar

// los surcos de las paredes quedan donde los valles de la mesa llegan al borde (calculado una vez, abajo)
const SULCOS = [];
{
  const ordem = [...CUSPIDES].sort((a, b) => a.a - b.a);
  // pares vecinos en la vuelta: solo los que comparten la misma cara (vestibular o lingual)
  const pares = [];
  for (let i = 0; i < ordem.length; i++) {
    const a = ordem[i], b = ordem[(i + 1) % ordem.length];
    if (Math.sign(a.z) === Math.sign(b.z)) pares.push([a, b]);
  }
  for (const [a, b] of pares) {
    let t0 = a.a, t1 = b.a;
    if (t1 < t0) t1 += Math.PI * 2;
    const dif = (t) => cuspide(a, 4.3 * Math.cos(t), 4.3 * Math.sin(t)) - cuspide(b, 4.3 * Math.cos(t), 4.3 * Math.sin(t));
    for (let k = 0; k < 40; k++) {
      const m = (t0 + t1) / 2;
      if (Math.sign(dif(m)) === Math.sign(dif(t0))) t0 = m; else t1 = m;
    }
    const vest = a.z > 0;
    // el surco del medio de la vestibular es el más largo y termina en una fosita
    const meio = vest && Math.min(a.lobo, b.lobo) >= 0.2;
    SULCOS.push({ a: (t0 + t1) / 2, ate: meio ? 6.3 : 7.5, fundo: meio ? 0.2 : 0.14, poco: meio });
  }
}

/** La parte de la pared que solo depende del ángulo (en un rayo que sale del eje, el ángulo no cambia: se calcula una sola vez). */
function angulo(th, o = {}) {
  const c = Math.cos(th), s = Math.sin(th);
  o.rc = Math.pow(Math.pow(Math.abs(c) / A_MD, N_SUP) + Math.pow(Math.abs(s) / B_VL, N_SUP), -1 / N_SUP);
  let lob = 0;
  for (const cu of CUSPIDES) lob += cu.lobo * Math.exp(-((distAng(th, cu.a) / 0.5) ** 2));
  o.lob = lob - 0.1;
  o.sulcos = [];
  for (const g of SULCOS) {
    const d = distAng(th, g.a);
    if (d > 0.4) continue;
    o.sulcos.push({ ate: g.ate, fundo: g.fundo * Math.exp(-((d / 0.06) ** 2)), poco: g.poco ? 0.12 * Math.exp(-((d / 0.09) ** 2)) : 0 });
  }
  // altura del contorno (donde la cara es más ancha): alta en las caras mesial y distal (los puntos de contacto), baja en la
  // vestibular, intermedia en la lingual
  const wMD = c * c, wV = s > 0 ? s * s : 0, wLi = s < 0 ? s * s : 0;
  o.yhc = 7.9 * wMD + 4.9 * wV + 6.1 * wLi;
  o.conv = 0.03 * wMD + 0.17 * wV + 0.12 * wLi;
  return o;
}

/** Radio de la pared en la altura y, en el ángulo ya medido. */
function parede(o, y) {
  let rc = o.rc + o.lob * suave(4.6, 8.8, y);
  for (const g of o.sulcos) {
    rc -= g.fundo * suave(g.ate, g.ate + 1.6, y);
    if (g.poco) rc -= g.poco * Math.exp(-(((y - g.ate - 0.2) / 0.3) ** 2));
  }
  if (y <= o.yhc) {
    // del cuello al abultamiento: empieza casi recto en el margen y se abre en curva (la corona sale del pilar como un tulipán)
    const t = clamp((y - Y_MARGEM) / (o.yhc - Y_MARGEM), 0, 1);
    const e = lerp(t * t * (3 - 2 * t), 1 - (1 - t) * (1 - t), 0.32);
    return R_MARGEM + (rc - R_MARGEM) * e;
  }
  // por encima, las caras convergen hacia la mesa (más la vestibular)
  const q = Math.pow(clamp((y - o.yhc) / (10.4 - o.yhc), 0, 1), 1.5);
  return rc * (1 - o.conv * q);
}

const K_BORDA = 0.75; // radio del borde entre pared y mesa
// el punto más bajo de la mesa (medido una vez): por debajo, solo cuenta la pared y la mesa ni se calcula
let H_MIN = Infinity;
for (let x = -6; x <= 6; x += 0.1) {
  for (let z = -6; z <= 6; z += 0.1) if (x * x + z * z < 36) H_MIN = Math.min(H_MIN, relevo(x, z));
}
H_MIN -= 0.05;
const angTmp = {};
/** El campo: negativo dentro de la corona. `o`: el ángulo ya medido (opcional). */
function campo(x, y, z, o = angulo(Math.atan2(z, x), angTmp)) {
  const fl = Math.hypot(x, z) - parede(o, y);
  if (y - H_MIN < fl - K_BORDA) return fl; // la mesa está lejos: el máximo suave daría la pared de todos modos
  const ft = y - relevo(x, z);
  return smax(fl, ft, K_BORDA);
}

// ---------------------------------------------------------------- la grilla llevada hasta el campo
const CY = 5.6; // centro de la corona: de donde salen los rayos
const raio = {};
function projeta(p) {
  const dy0 = p.y - CY;
  const L = Math.hypot(p.x, dy0, p.z);
  const ux = p.x / L, uy = dy0 / L, uz = p.z / L;
  const o = angulo(Math.atan2(uz, ux), raio); // el rayo sale del eje: el ángulo es el mismo en todo él
  let t = L;
  for (let i = 0; i < 12; i++) {
    const x = ux * t, y = CY + uy * t, z = uz * t;
    const f0 = campo(x, y, z, o);
    if (Math.abs(f0) < 2e-4) break;
    const f1 = campo(x + ux * 0.005, y + uy * 0.005, z + uz * 0.005, o);
    const g = Math.max(0.2, (f1 - f0) / 0.005);
    t -= clamp(f0 / g, -0.6, 0.6);
  }
  p.set(ux * t, CY + uy * t, uz * t);
}

// perfil base: la cavidad encaja en el pilar; la pared de afuera y la mesa solo dan la
// dirección de los rayos (la forma viene del campo)
export const CTRL_REAL = [
  [0, 6.32], [1.2, 6.3], [2.2, 6.22], [2.56, 6.0], [2.72, 5.2], [2.95, 3.9], [3.15, 2.8], [3.25, 2.52],
  [3.38, 2.4], [3.58, 2.41], [3.68, 2.47],
  [3.98, 2.72], [4.42, 3.18], [4.82, 3.95], [5.02, 4.85], [5.06, 5.8], [4.98, 6.7], [4.8, 7.6], [4.5, 8.4],
  [4.02, 9.08], [3.42, 9.6], [2.7, 9.8], [1.95, 9.5], [1.2, 9.0], [0.5, 8.7], [0, 8.62],
];

/** El punto de la corona realista en un ángulo y en una muestra del perfil (el mismo cálculo sirve para la carilla y el alineador). */
export function pontoReal(p, theta, { r, y }) {
  p.set(r * Math.cos(theta), y, r * Math.sin(theta));
  if (!(r > 3.3 || y > 6.4)) return; // la cavidad queda como está
  const w = suave(2.42, 2.66, y); // pegado al margen, la forma del perfil (toca el pilar)
  if (w <= 0) return;
  const bx = p.x, by = p.y, bz = p.z;
  projeta(p);
  if (w < 1) p.set(lerp(bx, p.x, w), lerp(by, p.y, w), lerp(bz, p.z, w));
}

function normalCampo(x, y, z, out) {
  const h = 0.003, f0 = campo(x, y, z);
  const gx = campo(x + h, y, z) - f0;
  const gy = campo(x, y + h, z) - f0;
  const gz = campo(x, y, z + h) - f0;
  const L = Math.hypot(gx, gy, gz) || 1;
  return out.set(gx / L, gy / L, gz / L);
}

// colores del esmalte (sRGB; THREE.Color los pasa a lineal)
const COR_CORPO = new THREE.Color('#f6f4f0');
const COR_COLO = new THREE.Color('#eee6d8');
const COR_PONTA = new THREE.Color('#e6ebef');
const COR_FISSURA = new THREE.Color('#a68a69');
const COR_DENTRO = new THREE.Color('#8a8580');
const SONDAS = [[0.16, 0.45], [0.38, 0.32], [0.8, 0.23]];

export function geometriaDenteReal({ nTheta = 256, nPerfil = 210 } = {}) {
  const perfil = perfilLiso(CTRL_REAL, nPerfil);
  const g = superficie(nTheta, perfil, pontoReal);
  const pos = g.attributes.position, nor = g.attributes.normal;
  const cor = new Float32Array(pos.count * 3);
  const transl = new Float32Array(pos.count);
  const n = new THREE.Vector3(), nm = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (Math.hypot(x, z) < 3.3 && y < 6.45) {
      COR_DENTRO.toArray(cor, i * 3);
      continue;
    }
    // normal del campo (más fiel en los surcos que la de la malla); pegada al margen, la de la malla
    const w = suave(2.42, 2.66, y);
    normalCampo(x, y, z, n);
    if (w < 1) n.lerp(nm.fromBufferAttribute(nor, i), 1 - w).normalize();
    nor.setXYZ(i, n.x, n.y, n.z);
    // sombra de contacto: el campo medido hacia afuera, en tres distancias (surco y fosa quedan cerrados)
    let occ = 0;
    for (const [d, peso] of SONDAS) occ += peso * clamp((d - campo(x + n.x * d, y + n.y * d, z + n.z * d)) / d, 0, 1);
    const ao = 1 - 0.85 * occ;
    relevo(x, z);
    const fiss = saida.fissura * suave(8.2, 9.0, y) * (0.35 + 0.65 * suave(0.03, 0.22, occ));
    const ponta = suave(8.9, 10.2, y);
    c.copy(COR_CORPO).lerp(COR_COLO, (1 - suave(3.0, 6.2, y)) * 0.9);
    c.lerp(COR_PONTA, ponta * 0.75);
    c.multiplyScalar(lerp(1, ao, 0.9));
    c.lerp(COR_FISSURA, fiss * fiss * 0.5);
    c.toArray(cor, i * 3);
    transl[i] = ponta * (1 - 0.6 * occ);
  }
  nor.needsUpdate = true;
  g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  g.setAttribute('aTransl', new THREE.BufferAttribute(transl, 1));
  return g;
}

// ---------------------------------------------------------------- material
export const PARAMS_ESMALTE = {
  color: '#ffffff', vertexColors: true, roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.075,
  ior: 1.6, specularIntensity: 0.75, envMapIntensity: 0.9, thickness: 6, dispersion: 0,
};

// el esmalte en el shader: el color de los vértices desaparece cuando se vuelve vidrio; relieve fino (una ondulación amplia) en las normales de la base y del barniz; la luz que rodea la sombra entra cálida (difusión dentro del diente);
// las puntas translúcidas se encienden apenas en el borde
const LUZ_QUENTE = `{
    float nlW = dot( geometryNormal, directLight.direction );
    float extra = max( 0.0, ( nlW + 0.55 ) / 1.55 - saturate( nlW ) ) * ( 1.0 - uBorda );
    vec3 irrW = irradiance + directLight.color * extra * vec3( 1.0, 0.86, 0.74 ) * 0.6;
    reflectedLight.directDiffuse += irrW * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );
  }`;

export function shaderEsmalte(sh) {
  sh.vertexShader = 'attribute float aTransl;\nvarying float vTransl;\nvarying vec3 vObj;\nvarying vec3 vObjN;\n' + sh.vertexShader
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vObj = transformed; vObjN = objectNormal; vTransl = aTransl;');
  const luz = THREE.ShaderChunk.lights_physical_pars_fragment;
  const alvo = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );';
  if (!luz.includes(alvo)) console.warn('esmalte: trecho de luz mudou no three');
  sh.fragmentShader = `uniform mat3 normalMatrix;
varying float vTransl;
varying vec3 vObj;
varying vec3 vObjN;
// relieve fino (mm): ondas amplias, para que el reflejo no salga perfecto de máquina; devuelve el gradiente
vec3 onda( vec3 p, vec3 k, float fase, float a ) { return a * cos( dot( k, p ) + fase ) * k; }
vec3 gradEsmalte( vec3 p ) {
  vec3 g = onda( p, vec3( 1.3, 0.9, 0.4 ), 0.7, 0.009 ) + onda( p, vec3( -0.6, 1.7, 1.1 ), 2.1, 0.007 )
    + onda( p, vec3( 0.9, -1.2, 1.6 ), 4.0, 0.006 ) + onda( p, vec3( 3.1, 0.6, -2.4 ), 1.3, 0.004 );
  return g;
}
` + sh.fragmentShader
    .replace('#include <lights_physical_pars_fragment>', luz.replace(alvo, LUZ_QUENTE))
    .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix( diffuseColor.rgb, diffuse, uBorda );')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec3 nO = normalize( vObjN );
    vec3 g = gradEsmalte( vObj ) * ( 1.0 - uBorda );
    normal = normalize( normalMatrix * normalize( nO - ( g - dot( g, nO ) * nO ) ) );
    vec3 paraCam = isOrthographic ? vec3( 0.0, 0.0, 1.0 ) : normalize( vViewPosition );
    float nv = dot( normal, paraCam );
    if ( nv < 0.08 ) normal = normalize( normal + ( 0.08 - nv ) * paraCam );
  }`)
    .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n  clearcoatNormal = normal;')
    .replace('#include <opaque_fragment>', `{
    float bordaT = pow( 1.0 - saturate( dot( normal, geometryViewDir ) ), 2.5 );
    outgoingLight += vTransl * ( 1.0 - uBorda ) * ( 0.02 + 0.12 * bordaT ) * vec3( 1.0, 0.93, 0.84 );
  }
  #include <opaque_fragment>`);
}
