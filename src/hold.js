import * as THREE from 'three';

// The skull off your face: in your hand, inside a wireframe cube
export function createHold(scene, skull, head) {
  const pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), size: 260 };
  const cube = new THREE.Group();
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.7, 1.7, 1.7)),
    new THREE.LineBasicMaterial({ color: 0xa98bff }));
  const floor = new THREE.GridHelper(1.7, 8, 0xa98bff, 0x6d55b0);
  floor.position.y = -.85;
  cube.add(edges, floor);
  cube.rotation.set(.3, .45, 0); // tilted so depth shows
  cube.visible = false;
  scene.add(cube);

  const turned = new THREE.Quaternion(), step = new THREE.Quaternion();
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  let active = false, start = null;
  const local = p => new THREE.Vector3(p.x - innerWidth / 2, innerHeight / 2 - p.y, 0);
  const apply = roll => pose.quat.setFromAxisAngle(Z, roll).multiply(turned);

  return {
    pose,
    get active() { return active; },
    hit(p) {
      const q = local(p);
      return skull.visible && Math.hypot(q.x - skull.position.x, q.y - skull.position.y) < skull.scale.x * .65;
    },
    grab(p) {
      if (!active) { turned.copy(skull.quaternion); pose.quat.copy(turned); pose.size = skull.scale.x * .9; }
      else turned.copy(pose.quat);
      active = true; start = p.angle ?? null;
      pose.pos.copy(local(p));
    },
    move(p) {
      pose.pos.copy(local(p));
      if (p.angle === undefined) return;
      start ??= p.angle;
      apply(Math.atan2(Math.sin(p.angle - start), Math.cos(p.angle - start))); // tilt your hand to roll
    },
    rotate(dx, dy) {
      turned.premultiply(step.setFromAxisAngle(Y, dx * .01)).premultiply(step.setFromAxisAngle(X, dy * .01));
      pose.quat.premultiply(step.setFromAxisAngle(Y, dx * .01)).premultiply(step.setFromAxisAngle(X, dy * .01));
    },
    release() { // near your head? snap back
      if (Math.hypot(pose.pos.x - head.pos.x, pose.pos.y - head.pos.y) < head.size * .8) active = false;
    },
    exit() { active = false; },
    update(size) {
      cube.visible = active;
      cube.position.copy(skull.position);
      cube.scale.setScalar(size);
    }
  };
}
