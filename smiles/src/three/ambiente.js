// Luz de estudio para cerámica y metal pulido: una sala virtual con cajas de luz (planos que emiten), pasada
// por el PMREM para volverse el reflejo del material. Las franjas verticales dibujan los trazos claros en el titanio; el techo
// grande da el brillo suave de la corona; el piso oscuro da el contraste debajo del metal. Todo en un azul hielo frío,
// como la sala clara y desenfocada del hero.
import * as THREE from 'three';

function caixaDeLuz(cena, { w, h, pos, alvo, cor = '#ffffff', forca = 1 }) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca), side: THREE.DoubleSide, toneMapped: false }),
  );
  m.position.set(...pos);
  m.lookAt(new THREE.Vector3(...alvo));
  cena.add(m);
  return m;
}

export function criaAmbiente(renderer) {
  const sala = new THREE.Scene();
  sala.background = new THREE.Color('#aeb8c6').multiplyScalar(0.55);

  // paredes: un cubo grande con degradado vertical (claro arriba, oscuro abajo)
  const paredes = new THREE.Mesh(
    new THREE.BoxGeometry(30, 20, 30),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      toneMapped: false,
      uniforms: {},
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 vP;
        void main(){
          float t = clamp((vP.y + 10.) / 20., 0., 1.);
          vec3 baixo = vec3(0.34, 0.37, 0.42);
          vec3 meio = vec3(0.5, 0.55, 0.62);
          vec3 cima = vec3(0.92, 0.95, 1.0);
          vec3 c = mix(baixo, meio, smoothstep(0.15, 0.5, t));
          c = mix(c, cima, smoothstep(0.55, 0.95, t));
          gl_FragColor = vec4(c, 1.);
        }`,
    }),
  );
  sala.add(paredes);

  // techo: la caja grande que da el brillo amplio de la cerámica
  caixaDeLuz(sala, { w: 12, h: 9, pos: [0, 9.5, 1], alvo: [0, 0, 0], cor: '#f4f8ff', forca: 3.2 });
  // franjas altas a los lados: los trazos verticales en el metal
  caixaDeLuz(sala, { w: 1.6, h: 12, pos: [-9, 1.5, 3], alvo: [0, 1.5, 0], cor: '#ffffff', forca: 6.0 });
  caixaDeLuz(sala, { w: 1.0, h: 12, pos: [9, 1.5, 4], alvo: [0, 1.5, 0], cor: '#f7f3ee', forca: 4.2 });
  // contraluz detrás, a la derecha, para dibujar el borde
  caixaDeLuz(sala, { w: 3, h: 10, pos: [6, 2, -9], alvo: [0, 1, 0], cor: '#e9f0ff', forca: 3.0 });
  // frente baja: rellena la cara de abajo de la corona y el collar
  caixaDeLuz(sala, { w: 14, h: 3, pos: [0, -2.5, 10], alvo: [0, 0.5, 0], cor: '#dfe6f1', forca: 1.1 });
  // tarjeta clara en el piso, al frente: el collar pulido y la base de la corona reflejan hacia abajo
  caixaDeLuz(sala, { w: 18, h: 9, pos: [0, -7.5, 7], alvo: [0, 0, 0], cor: '#f2f5fa', forca: 2.4 });
  // dos franjas oscuras al frente, a los lados: el contraste que hace que el metal parezca cromado
  caixaDeLuz(sala, { w: 2.2, h: 14, pos: [-5, 0, 9], alvo: [0, 0, 0], cor: '#000000', forca: 0 });
  caixaDeLuz(sala, { w: 1.6, h: 14, pos: [5.5, 0, 9], alvo: [0, 0, 0], cor: '#000000', forca: 0 });
  // panel frío grande a la izquierda, suave (el tono hielo del reflejo)
  caixaDeLuz(sala, { w: 8, h: 8, pos: [-8, 3, -6], alvo: [0, 0, 0], cor: '#cfdcf0', forca: 1.2 });

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(sala, 0.02, 0.1, 100).texture;
  pmrem.dispose();
  sala.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return env;
}
