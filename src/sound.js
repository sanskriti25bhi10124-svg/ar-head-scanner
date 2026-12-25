// Small synthesised sounds, so there are no audio files to download
export function createSound(button) {
  let ctx, hum, level, muted = false;

  // Browsers only allow sound after a click or key press
  function start() {
    if (ctx) return ctx.resume();
    ctx = new AudioContext();
    hum = ctx.createOscillator(); level = ctx.createGain();
    hum.type = 'triangle'; level.gain.value = 0;
    hum.connect(level).connect(ctx.destination);
    hum.start();
  }
  addEventListener('pointerdown', start);
  addEventListener('keydown', start);

  function toggle() {
    muted = !muted;
    button.textContent = muted ? 'Sound off' : 'Sound on';
  }
  button.onclick = toggle;
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'n') toggle(); });

  return {
    move(speed) { // pixels per second
      if (!ctx) return;
      const v = muted || speed < 40 ? 0 : Math.min(speed / 1200, 1);
      level.gain.setTargetAtTime(v * .12, ctx.currentTime, .06);
      hum.frequency.setTargetAtTime(180 + v * 320, ctx.currentTime, .06);
    },
    chime(up) { // rising on pick up, falling on snap back
      if (!ctx || muted) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(up ? 440 : 880, t);
      o.frequency.exponentialRampToValueAtTime(up ? 880 : 440, t + .18);
      g.gain.setValueAtTime(.18, t);
      g.gain.exponentialRampToValueAtTime(.001, t + .25);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + .26);
    }
  };
}
