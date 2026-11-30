// Shared helpers for simulation pages.
// Usage: const s = Sim.canvas(); s.ctx, s.w, s.h (CSS px), s.dpr ; Sim.loop(dt => {...})
window.Sim = {
  canvas(el) {
    const c = el || document.querySelector('canvas');
    const ctx = c.getContext('2d');
    const s = { c, ctx, w: 0, h: 0, dpr: 1, onResize: null };
    const fit = () => {
      s.dpr = Math.min(window.devicePixelRatio || 1, 2);
      s.w = innerWidth; s.h = innerHeight;
      c.width = Math.round(s.w * s.dpr); c.height = Math.round(s.h * s.dpr);
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      s.onResize && s.onResize();
    };
    addEventListener('resize', fit); fit();
    return s;
  },
  loop(fn) {
    let last = performance.now(), paused = false;
    const ctl = { get paused() { return paused; }, set paused(v) { paused = v; } };
    const tick = t => {
      const dt = Math.min((t - last) / 1000, 1 / 20); last = t;
      fn(paused ? 0 : dt, t);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return ctl;
  },
  // Collapsible bottom control panel
  panel(el) {
    const p = el || document.querySelector('.panel');
    const b = document.createElement('button');
    b.className = 'toggle'; b.textContent = 'Hide';
    b.onclick = () => { p.classList.toggle('collapsed'); b.textContent = p.classList.contains('collapsed') ? 'Controls' : 'Hide'; };
    p.prepend(b);
    ['pointerdown', 'touchstart'].forEach(ev => p.addEventListener(ev, e => e.stopPropagation()));
    return p;
  },
  slider(id, cb) { const i = document.getElementById(id); const f = () => cb(+i.value); i.addEventListener('input', f); f(); return i; }
};
