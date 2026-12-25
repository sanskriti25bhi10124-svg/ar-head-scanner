import * as THREE from 'three';
import { createGestures } from './gestures.js';
import { createHold } from './hold.js';
import { createLabels } from './labels.js';
import { createSound } from './sound.js';
import { createSlice } from './slice.js';
import { createSkull } from './skull.js';
import { startCamera, createFaceTracker, createHandTracker } from './tracking.js';

const $ = id => document.getElementById(id);
const video = $('cam'), canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000); // 1 unit = 1 screen px
const skull = createSkull();
scene.add(skull);
renderer.localClippingEnabled = true;
const slice = createSlice(skull);
const slider = $('slider');
const setDepth = v => { slider.value = v; };
const gestures = createGestures(slider, setDepth, {
  get active() { return hold.active; },
  hit: p => hold.hit(p), grab: p => hold.grab(p), move: p => hold.move(p),
  release: () => hold.release(), rotate: (x, y) => hold.rotate(x, y)
});
let hands = null, frame = 0;

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const labels = createLabels();
const sound = createSound($('mute'));
const lastPos = new THREE.Vector3(), lastQuat = new THREE.Quaternion();
let wasHeld = false;
// Target pose, written by face tracking or manual controls
const target = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), size: 260 };
let manual = false, seen = false, tracker = null, size = 260;
const hold = createHold(scene, skull, target);
const euler = new THREE.Euler();

function reset() {
  manual = false; seen = false; setDepth(0); gestures.clear(); hold.exit();
  euler.set(0, 0, 0);
  target.pos.set(0, 0, 0); target.quat.identity(); target.size = size = 260;
  skull.position.copy(target.pos); skull.quaternion.copy(target.quat);
}

// Landmark -> mirrored screen space, matching the video's object-fit: cover
function point(l) {
  const s = Math.max(innerWidth / video.videoWidth, innerHeight / video.videoHeight);
  const w = video.videoWidth * s, h = video.videoHeight * s;
  return new THREE.Vector3((.5 - l.x) * w, (.5 - l.y) * h, -l.z * w);
}

function readFace(lm) {
  const a = point(lm[234]), b = point(lm[454]);       // face sides
  const top = point(lm[10]), chin = point(lm[152]);
  const right = a.clone().sub(b);
  const width = right.length();
  right.normalize();
  const up = top.sub(chin);
  up.addScaledVector(right, -up.dot(right)).normalize();
  const fwd = new THREE.Vector3().crossVectors(right, up);
  target.quat.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, fwd));
  target.pos.copy(a.add(b).multiplyScalar(.5))
    .addScaledVector(up, width * .1).addScaledVector(fwd, -width * .12);
  target.size = width;
}

// Controls for testing
function setManual(on) { manual = on; if (on) euler.setFromQuaternion(target.quat); }
const rotate = (dx, dy) => { if (hold.active) return hold.rotate(dx * 100, dy * 100); setManual(true); euler.y += dx; euler.x += dy; target.quat.setFromEuler(euler); };
const zoom = f => { setManual(true); target.size = THREE.MathUtils.clamp(target.size * f, 80, 900); };

const mouse = e => ({ x: e.clientX, y: e.clientY });
let carrying = false;
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  if (!manual && !e.ctrlKey && !e.shiftKey && e.button === 0 && hold.hit(mouse(e))) { hold.grab(mouse(e)); carrying = true; }
});
canvas.addEventListener('pointerup', () => { if (carrying) { carrying = false; hold.release(); } });
canvas.addEventListener('pointermove', e => {
  if (!e.buttons || e.ctrlKey) return; // Ctrl+drag draws the scan window
  if (carrying) return hold.move(mouse(e));
  if (e.shiftKey || e.buttons === 2) return rotate(e.movementX * .01, e.movementY * .01);
  setManual(true);
  target.pos.x += e.movementX; target.pos.y -= e.movementY;
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => zoom(e.deltaY < 0 ? 1.08 : .92), { passive: true });
addEventListener('keydown', e => {
  if (e.target === slider && e.key.startsWith('Arrow')) return;
  const k = e.key.toLowerCase();
  if (k === '[') setDepth(+slider.value - 3);
  if (k === ']') setDepth(+slider.value + 3);
  if (k === 'h') { if (hold.active) hold.exit(); else hold.grab({ x: innerWidth * .3, y: innerHeight * .55 }); }
  if (k === 'l') labels.toggle();
  if (k === 'm') setManual(!manual);
  if (k === 'r') reset();
  if (k === 'arrowleft') rotate(-.1, 0);
  if (k === 'arrowright') rotate(.1, 0);
  if (k === 'arrowup') rotate(0, -.1);
  if (k === 'arrowdown') rotate(0, .1);
  if (k === '+' || k === '=') zoom(1.08);
  if (k === '-') zoom(.92);
});
$('reset').onclick = reset;

let lastVideo = -1, lastTime = performance.now(), frames = 0, fpsAt = lastTime, fps = 0, lastSeen = 0;

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - lastTime) / 1000, .1);
  lastTime = now;

  // Face and hands take turns, one model per camera frame
  if (video.readyState >= 2 && video.currentTime !== lastVideo) {
    lastVideo = video.currentTime;
    if (hands && ++frame % 2) {
      gestures.hands(hands.detectForVideo(video, now).landmarks.map(lm => {
        const span = (i, j) => point(lm[i]).distanceTo(point(lm[j]));
        const mid = point(lm[4]).add(point(lm[8])).multiplyScalar(.5);
        return { x: mid.x + innerWidth / 2, y: innerHeight / 2 - mid.y, ratio: span(4, 8) / span(0, 9),
          angle: Math.atan2(point(lm[9]).y - point(lm[0]).y, point(lm[9]).x - point(lm[0]).x) };
      }));
    } else if (tracker && !manual) {
      const lm = tracker.detectForVideo(video, now).faceLandmarks[0];
      if (lm) {
        readFace(lm);
        if (!seen) { skull.position.copy(target.pos); skull.quaternion.copy(target.quat); size = target.size; }
        seen = true; lastSeen = now;
      } else if (now - lastSeen > 500) seen = false;
    }
  }

  // Adaptive smoothing: steady when still, quick when you move
  const goal = hold.active ? hold.pose : target;
  const speed = 10 + Math.min(skull.position.distanceTo(goal.pos) / 4, 20);
  const k = 1 - Math.exp(-speed * dt);
  skull.position.lerp(goal.pos, k);
  skull.quaternion.slerp(goal.quat, k);
  size += (goal.size - size) * k;
  skull.scale.setScalar(size);
  skull.visible = hold.active || manual || seen;
  hold.update(size);
  // Sound follows how fast you carry or turn the skull
  const moved = skull.position.distanceTo(lastPos) + skull.quaternion.angleTo(lastQuat) * size * .5;
  sound.move(hold.active || manual ? moved / Math.max(dt, .001) : 0);
  if (hold.active !== wasHeld) sound.chime(hold.active);
  wasHeld = hold.active;
  lastPos.copy(skull.position); lastQuat.copy(skull.quaternion);
  slice.update(slider.value / 100);
  labels.update(skull, size, slider.value / 100);
  renderer.render(scene, camera);

  frames++;
  if (now - fpsAt >= 500) {
    fps = Math.round(frames * 1000 / (now - fpsAt));
    frames = 0; fpsAt = now;
    const mode = hold.active ? 'hold' : manual ? 'manual' : seen ? 'face' : 'searching';
    $('readout').textContent = `FPS    ${fps}\nMode   ${mode}\nSlice  ${+slider.value ? slider.value + '%' : 'off'}`;
  }
}
requestAnimationFrame(loop);

(async () => {
  try {
    await startCamera(video);
    $('status').textContent = 'Loading face tracking…';
    tracker = await createFaceTracker();
    $('status').textContent = 'Loading hand tracking…';
    hands = await createHandTracker();
    $('status').textContent = '';
  } catch (err) {
    console.error(err);
    $('status').textContent = 'Camera or tracking failed. Check permission and internet, then reload. Press M for manual mode.';
  }
})();
