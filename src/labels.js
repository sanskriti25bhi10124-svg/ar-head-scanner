import * as THREE from 'three';

// at: point on the model (1 = face width). back: how far back the part reaches.
// side and drop place the text. Positions are approximate.
const PARTS = [
  { name: 'Parietal lobe', at: [0.18, 0.55, -0.25], back: -0.45, side: 1, drop: -0.8 },
  { name: 'Frontal lobe', at: [0.15, 0.45, 0.28], back: 0.02, side: 1, drop: -0.55 },
  { name: 'Occipital lobe', at: [0.15, 0.25, -0.58], back: -0.65, side: 1, drop: -0.28 },
  { name: 'Cerebellum', at: [0.18, -0.04, -0.4], back: -0.6, side: 1, drop: 0.0 },
  { name: 'Brainstem', at: [0.03, -0.1, -0.18], back: -0.3, side: 1, drop: 0.26 },
  { name: 'Temporal lobe', at: [-0.38, 0.08, 0.02], back: -0.35, side: -1, drop: -0.3 },
  { name: 'Eye socket', at: [-0.2, 0.02, 0.46], back: 0.28, side: -1, drop: -0.07 },
  { name: 'Sinuses', at: [-0.04, -0.07, 0.42], back: 0.2, side: -1, drop: 0.16 },
  { name: 'Maxilla (upper jaw)', at: [-0.14, -0.22, 0.45], back: 0.15, side: -1, drop: 0.39 },
  { name: 'Mandible (lower jaw)', at: [-0.2, -0.48, 0.25], back: -0.1, side: -1, drop: 0.62 }
];

export function createLabels() {
  const make = (tag, parent) => parent.appendChild(document.createElementNS('http://www.w3.org/2000/svg', tag));
  const svg = make('svg', document.body);
  svg.id = 'labels';
  const items = PARTS.map(part => {
    const g = make('g', svg);
    const line = make('line', g), dot = make('circle', g), text = make('text', g);
    text.textContent = part.name;
    text.setAttribute('text-anchor', part.side > 0 ? 'start' : 'end');
    dot.setAttribute('r', 3);
    return { ...part, g, line, dot, text };
  });
  const v = new THREE.Vector3();
  let on = true;
  const set = (el, attrs) => { for (const k in attrs) el.setAttribute(k, attrs[k]); };

  return {
    toggle() { on = !on; },
    update(skull, size, depth) {
      svg.style.display = on && skull.visible ? '' : 'none';
      const cutZ = depth ? .6 - depth * 1.3 : 1;
      skull.updateMatrixWorld();
      for (const it of items) {
        const shown = cutZ > it.back; // hide parts that are sliced away
        it.g.style.display = shown ? '' : 'none';
        if (!shown) continue;
        skull.localToWorld(v.set(it.at[0], it.at[1], Math.min(it.at[2], cutZ)));
        const x = v.x + innerWidth / 2, y = innerHeight / 2 - v.y;
        const tx = skull.position.x + innerWidth / 2 + it.side * size * .85;
        const ty = innerHeight / 2 - skull.position.y + it.drop * size;
        set(it.dot, { cx: x, cy: y });
        set(it.line, { x1: x, y1: y, x2: tx, y2: ty });
        set(it.text, { x: tx + it.side * 6, y: ty + 4 });
      }
    }
  };
}
