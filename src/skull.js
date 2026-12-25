import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Fresnel glow: edges bright, centre see-through
// World-space cutting plane, moved from main.js
export const cut = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6);

export const xray = new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color(0xb9a2ff) } },
  vertexShader: `
    #include <clipping_planes_pars_vertex>
    varying vec3 n; varying vec3 v;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vec4 p = mvPosition;
      #include <clipping_planes_vertex>
      n = normalize(normalMatrix * normal); v = normalize(-p.xyz);
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    #include <clipping_planes_pars_fragment>
    uniform vec3 color; varying vec3 n; varying vec3 v;
    void main() {
      #include <clipping_planes_fragment>
      float rim = pow(1.0 - abs(dot(normalize(n), v)), 2.0);
      gl_FragColor = vec4(mix(color, vec3(1.0), rim), 0.02 + rim * 0.25);
    }`,
  clipping: true, clippingPlanes: [cut],
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
});

// Model units: 1 = face width. +Y up, +Z towards the viewer.
function placeholder() {
  const g = new THREE.Group();
  const add = (geo, pos, scale = [1, 1, 1]) => {
    const m = new THREE.Mesh(geo, xray);
    m.position.set(...pos); m.scale.set(...scale); g.add(m); return m;
  };
  const ball = new THREE.SphereGeometry(1, 24, 18);
  add(ball, [0, .2, -.08], [.57, .56, .65]);                    // cranium
  add(ball, [0, -.2, .2], [.38, .26, .32]);                     // upper jaw
  const ring = new THREE.TorusGeometry(.13, .025, 8, 24);
  add(ring, [-.2, .04, .52]); add(ring, [.2, .04, .52]);        // eye sockets
  add(new THREE.ConeGeometry(.07, .17, 3), [0, -.15, .53]);     // nose opening
  const jaw = add(new THREE.TorusGeometry(.33, .06, 8, 24, Math.PI), [0, -.47, .08]);
  jaw.rotation.x = Math.PI / 2;                                 // mandible
  return g;
}

// Loads a GLB over a group, centred at `at` and scaled to `width`
function load(url, group, material, width, at) {
  new GLTFLoader().load(url, ({ scene }) => {
    if (url.includes('skull')) scene.rotation.y += Math.PI / 2; scene.traverse(o => { if (o.isMesh) o.material = material; });
    const box = new THREE.Box3().setFromObject(scene);
    const s = width / box.getSize(new THREE.Vector3()).x;
    scene.scale.multiplyScalar(s);
    scene.position.sub(box.getCenter(new THREE.Vector3()).multiplyScalar(s)).add(at);
    group.clear(); group.add(scene);
  }, undefined, () => console.info(`No ${url} yet`));
}

export function createSkull() {
  const root = new THREE.Group(), bone = new THREE.Group(), brain = new THREE.Group();
  bone.add(placeholder());
  root.add(bone, brain);
  load('/models/skull.glb', bone, xray, 1.15, new THREE.Vector3());
  const grey = new THREE.MeshBasicMaterial({
    color: 0x8d8d99, transparent: true, opacity: .12, depthWrite: false, clippingPlanes: [cut]
  });
  load('/models/brain.glb', brain, grey, .9, new THREE.Vector3(0, .22, -.1));
  return root;
}
