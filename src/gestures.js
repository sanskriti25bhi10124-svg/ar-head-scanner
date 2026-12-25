// Pinch input, the scan window, and their mouse/keyboard equivalents
export function createGestures(slider, setDepth, holder) {
  const add = (tag, parent = document.body) => parent.appendChild(document.createElement(tag));
  const box = add('div'); box.id = 'window';
  const handles = [0, 1, 2, 3].map(() => add('i', box));
  const dots = [0, 1].map(() => { const d = add('div'); d.className = 'pinch'; d.hidden = true; return d; });
  let rect = null, grab = null, prev = [], misses = 0;

  const corner = i => ({ x: i & 1 ? rect.x2 : rect.x1, y: i & 2 ? rect.y2 : rect.y1 });
  function draw(a, b) {
    rect = a && { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
    box.hidden = !rect;
    if (!rect) return;
    Object.assign(box.style, {
      left: Math.min(a.x, b.x) + 'px', top: Math.min(a.y, b.y) + 'px',
      width: Math.abs(a.x - b.x) + 'px', height: Math.abs(a.y - b.y) + 'px'
    });
    const w = Math.abs(a.x - b.x), h = Math.abs(a.y - b.y);
    handles.forEach((el, i) => { el.style.left = (i & 1 ? w : 0) + 'px'; el.style.top = (i & 2 ? h : 0) + 'px'; });
  }
  draw(null);

  // What did a single pinch start on?
  function pick(p) {
    const s = slider.getBoundingClientRect();
    if (Math.abs(p.x - (s.left + s.width / 2)) < 70 && p.y > s.top - 40 && p.y < s.bottom + 40) return { type: 'slider' };
    for (let i = 0; rect && i < 4; i++) {
      const c = corner(i);
      if (Math.hypot(c.x - p.x, c.y - p.y) < 55) return { type: 'corner', anchor: corner(i ^ 3) };
    }
    if (holder.hit(p)) { holder.grab(p); return { type: 'hold' }; }
    return { type: 'none' };
  }

  function hands(list) {
    const now = list.map(h => {
      const old = prev.find(o => Math.hypot(o.x - h.x, o.y - h.y) < 200);
      const pinch = h.ratio < (old?.pinch ? .5 : .32); // easier to hold than to start
      return { x: old ? old.x + (h.x - old.x) * .6 : h.x, y: old ? old.y + (h.y - old.y) * .6 : h.y, pinch, angle: h.angle };
    });
    prev = now;
    dots.forEach((d, i) => {
      d.hidden = !now[i];
      if (now[i]) { d.style.left = now[i].x + 'px'; d.style.top = now[i].y + 'px'; d.classList.toggle('on', now[i].pinch); }
    });
    const p = now.filter(h => h.pinch);
    if (holder.active) return inHold(p);
    if (!p.length) { if (++misses > 1) grab = null; return; } // forgive one dropped frame
    misses = 0;
    if (p.length === 2) {
      grab = { type: 'draw' };
      if (Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) > 60) draw(p[0], p[1]);
      return;
    }
    grab ??= pick(p[0]);
    if (grab.type === 'hold') carry = p[0];
    if (grab.type === 'corner') draw(grab.anchor, p[0]);
    if (grab.type === 'slider') {
      const s = slider.getBoundingClientRect();
      setDepth(Math.round(Math.min(1, Math.max(0, (p[0].y - s.top) / s.height)) * 100));
    }
  }

  // Hold mode: one hand carries, the other slices or turns
  let carry = null, turn = null, lost = 0;
  function inHold(p) {
    const near = (q, h) => h && Math.hypot(h.x - q.x, h.y - q.y) < 220;
    let mine = carry && p.find(h => near(carry, h));
    if (!carry) mine = p.find(h => holder.hit(h) && pick(h).type === 'hold');
    if (mine) { carry = mine; lost = 0; holder.move(mine); }
    else if (carry && ++lost > 2) { carry = grab = null; holder.release(); }
    const other = p.find(h => h !== mine && !(carry && near(carry, h)));
    if (!other) { turn = null; return; }
    const s = slider.getBoundingClientRect();
    if (Math.abs(other.x - (s.left + s.width / 2)) < 70) setDepth(Math.round(Math.min(1, Math.max(0, (other.y - s.top) / s.height)) * 100));
    else if (turn && near(turn, other)) holder.rotate(other.x - turn.x, other.y - turn.y);
    turn = other;
  }

  // Mouse: drag a handle, or Ctrl+drag a new window
  let anchor = null;
  addEventListener('pointerdown', e => {
    const i = handles.indexOf(e.target);
    if (i >= 0) anchor = corner(i ^ 3);
    else if (e.ctrlKey) anchor = { x: e.clientX, y: e.clientY };
  });
  addEventListener('pointermove', e => { if (anchor) draw(anchor, { x: e.clientX, y: e.clientY }); });
  addEventListener('pointerup', () => { anchor = null; });
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (k === 'escape' || (k === 'w' && rect && !e.ctrlKey)) draw(null);
    else if (k === 'w' && !e.ctrlKey) draw({ x: innerWidth * .3, y: innerHeight * .2 }, { x: innerWidth * .7, y: innerHeight * .75 });
  });

  return { hands, carry: h => { carry = h; }, clear: () => { grab = carry = turn = null; draw(null); } };
}
