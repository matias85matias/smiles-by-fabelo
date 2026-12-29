// Herramientas de malla que comparten las piezas del implante: grilla de superficie de revolución, perfil liso y cáscara.
import * as THREE from 'three';

export const DOIS_PI = Math.PI * 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const suave = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const distAng = (a, b) => { let d = Math.abs(a - b) % DOIS_PI; return d > Math.PI ? DOIS_PI - d : d; };

/** Grilla (u × v) con índices en la misma orientación que la corona (cara hacia afuera). */
export function indices(nU, nV, fechaU) {
  const idx = [];
  const ultimo = fechaU ? nU : nU - 1;
  for (let i = 0; i < ultimo; i++) {
    const a0 = i * nV, b0 = ((i + 1) % nU) * nV;
    for (let j = 0; j < nV - 1; j++) {
      const a = a0 + j, b = b0 + j;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return idx;
}

/** Superficie de revolución con deformación por ángulo: grilla (ángulo × muestra del perfil) cerrada en la unión y en los polos. */
export function superficie(nTheta, perfil, deforma) {
  const m = perfil.length;
  const pos = new Float32Array(nTheta * m * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < nTheta; i++) {
    const theta = (i / nTheta) * DOIS_PI;
    for (let j = 0; j < m; j++) {
      deforma(p, theta, perfil[j], j);
      const k = (i * m + j) * 3;
      pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z;
    }
  }
  // suelda los polos: en una fila en la que todos los ángulos caen en el mismo punto, queda un solo vértice (normales lisas ahí
  // también). La unión del ángulo ya se cierra por los índices. Es lo que haría mergeVertices, sin su costo.
  const novo = new Int32Array(nTheta * m);
  const polo = [];
  for (let j = 0; j < m; j++) {
    let igual = true;
    for (let i = 1; i < nTheta && igual; i++) {
      const a = j * 3, b = (i * m + j) * 3;
      igual = Math.abs(pos[a] - pos[b]) < 1e-5 && Math.abs(pos[a + 1] - pos[b + 1]) < 1e-5 && Math.abs(pos[a + 2] - pos[b + 2]) < 1e-5;
    }
    polo.push(igual);
  }
  let n = 0;
  for (let i = 0; i < nTheta; i++) {
    for (let j = 0; j < m; j++) novo[i * m + j] = polo[j] && i > 0 ? novo[j] : n++;
  }
  const final = new Float32Array(n * 3);
  for (let k = 0; k < nTheta * m; k++) {
    const d = novo[k] * 3;
    final[d] = pos[k * 3]; final[d + 1] = pos[k * 3 + 1]; final[d + 2] = pos[k * 3 + 2];
  }
  const idx = indices(nTheta, m, true).map((k) => novo[k]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(final, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Curva lisa por los puntos de control, remuestreada por longitud de arco. */
export function perfilLiso(pontos, n) {
  const curva = new THREE.SplineCurve(pontos.map(([r, y]) => new THREE.Vector2(r, y)));
  curva.arcLengthDivisions = 2000;
  const pts = curva.getSpacedPoints(n - 1);
  const comp = [0];
  for (let i = 1; i < pts.length; i++) comp.push(comp[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return pts.map((v, i) => ({ r: Math.max(0, v.x), y: v.y, s: comp[i] / comp[comp.length - 1] }));
}

/** Empuja cada vértice por la normal (cáscara por fuera de otra superficie). */
export function afasta(g, d) {
  const pos = g.attributes.position, nor = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const k = typeof d === 'function' ? d(i) : d;
    pos.setXYZ(i, pos.getX(i) + nor.getX(i) * k, pos.getY(i) + nor.getY(i) * k, pos.getZ(i) + nor.getZ(i) * k);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}
