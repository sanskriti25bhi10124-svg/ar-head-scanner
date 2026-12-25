import * as THREE from 'three';
import { cut } from './skull.js';

// A drawn, illustrative coronal slice. Units match the skull (1 = face width).
const fragment = `
  uniform float z; varying vec2 p;
  float noise(vec2 q) { return fract(sin(dot(q, vec2(12.99, 78.23))) * 43758.5); }
  void main() {
    // cerebrum: an ellipsoid cut at depth z, with a folded edge
    vec3 q = (vec3(p, z) - vec3(0.0, 0.22, -0.1)) / vec3(0.47, 0.40, 0.55);
    float a = atan(q.y, q.x);
    float fold = 0.035 * sin(a * 19.0) + 0.02 * sin(a * 31.0 + z * 20.0);
    float r = length(q) - fold;
    // cerebellum: low and at the back
    float c = length((vec3(p, z) - vec3(0.0, -0.08, -0.4)) / vec3(0.32, 0.17, 0.24));
    if (r > 1.0 && c > 1.0) discard;

    float g;
    if (c <= 1.0) {
      g = 0.46 + 0.09 * sin(c * 34.0 + 2.0 * sin(p.x * 30.0));     // curved folia
    } else {
      float w = a + 0.09 * sin(r * 17.0 + a * 4.0) + 0.04 * sin(r * 41.0 - a * 7.0); // bend the folds
      float fissure = pow(abs(cos(w * 9.0)), 14.0);
      float inner = r + 0.17 * fissure;
      g = mix(0.70, 0.47, smoothstep(0.76, 0.84, inner));          // white, then grey matter
      float depth = 0.80 - 0.07 * sin(a * 5.0 + z * 9.0);
      g = mix(g, 0.2, smoothstep(0.55, 0.9, fissure) * smoothstep(depth, depth + 0.08, r));
      vec2 s = vec2(abs(p.x), p.y - 0.23);
      float nuclei = length((s - vec2(0.11, -0.03)) / vec2(0.055, 0.09));
      g = mix(0.54, g, smoothstep(0.7, 1.2, nuclei));              // deep grey matter
      float x = s.x - 0.055;                                       // butterfly ventricles
      float v = length(vec2(x / 0.055, (s.y - 0.03 - x * 0.8 - x * x * 6.0) / (0.016 + x * 0.12)));
      if (abs(z + 0.1) < 0.28) g = mix(0.12, g, smoothstep(0.85, 1.15, v));
      if (s.x < 0.004 && p.y > 0.31) g = 0.18;                     // midline
    }
    g += (noise(floor(p * 260.0)) - 0.5) * 0.08;
    gl_FragColor = vec4(vec3(g), 1.0);
  }`;

export function createSlice(skull) {
  const uniforms = { z: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.ShaderMaterial({
    uniforms, fragmentShader: fragment, side: THREE.DoubleSide,
    vertexShader: `varying vec2 p;
      void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
  }));
  skull.add(mesh);
  const point = new THREE.Vector3(), normal = new THREE.Vector3();

  return {
    update(depth) { // 0 = no cut, 1 = back of the head
      mesh.visible = depth > 0;
      if (!depth) { cut.constant = 1e6; return; }
      const z = .6 - depth * 1.3;
      mesh.position.z = uniforms.z.value = z;
      skull.updateMatrixWorld();
      normal.set(0, 0, -1).applyQuaternion(skull.quaternion); // keep what is behind the cut
      cut.setFromNormalAndCoplanarPoint(normal, skull.localToWorld(point.set(0, 0, z)));
    }
  };
}
