// CORE — what all three simulations share: the event graph (cause and effect) and divergence from the record.
//
// ANCHOR. Each simulation carries the real record: dated events and measured series. Left alone, a run
// replays that record exactly.
// CAUSE AND EFFECT. Every event follows from earlier events after the real gap of time,
// once its conditions hold. A cause that comes late makes its effects late; a cause that never comes takes
// its effects with it. A few events have causes that lie outside what is simulated (an asteroid's orbit, a
// plume rising in the mantle): those keep their real dates, because nothing inside the simulation moves them.
// BUTTERFLY EFFECT. Change one thing (a setting, a prevented event, a rule) and the change travels down
// every chain of causes that leads from it, and nowhere else.
(function (G) {
'use strict';
// piecewise-linear table lookup; rows [x, y]; log=true interpolates y geometrically
function interp(tab, x, log) {
  if (x <= tab[0][0]) return tab[0][1]; const n = tab.length - 1; if (x >= tab[n][0]) return tab[n][1];
  let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m][0] <= x) lo = m; else hi = m; }
  const [x0, y0] = tab[lo], [x1, y1] = tab[hi], f = (x - x0) / (x1 - x0);
  return log && y0 > 0 && y1 > 0 ? y0 * Math.pow(y1 / y0, f) : y0 + (y1 - y0) * f;
}

// The event graph. defs: [{ id, t, kind:'chance'|'caused', after, needs:[], cond(state), sigma, icon, text, fx(sim, t, def), src }]
//   t      real date (in the simulation's own time)
//   after  the main cause; the real gap (t - t[after]) is kept, so a late cause makes a late effect
//   needs  other events that must have happened first
//   open   an id the simulation itself fires when its conditions arise (dependents wait for it)
function Graph(sim, defs, o) {
  const g = { defs: [], by: {}, fired: {}, gone: {}, plan: {}, delay: {}, log: [], div: null, horizon: o.horizon, prevented: new Set((o.prevent || []).map(s => s.toLowerCase())), name: o.name, lastT: o.start ?? 0 };
  for (const d of defs) { g.defs.push(d); g.by[d.id] = d; }
  g.diverge = (t, cause) => { if (!g.div || t < g.div.at) { g.div = { at: t, cause }; if (o.onDiverge) o.onDiverge(g.div); } };
  g.prog = {}; g.progT = {};
  g.note = (t, icon, text, extra) => { const e = { t, icon, text, ...extra }; g.log.push(e); return e; };
  g.fire = (id, t, extra) => { if (g.fired[id] != null) return; g.fired[id] = t; const d = g.by[id]; if (d) { g.note(t, d.icon, typeof d.text === 'function' ? d.text(sim, t) : d.text, { id, kind: d.kind, causes: [d.after, ...(d.needs || [])].filter(Boolean), real: d.t, late: d.open ? 0 : t - d.t, src: d.src, big: d.big, ...extra }); if (d.fx) d.fx(sim, t, d); } };
  g.drop = (id, why) => { if (g.fired[id] == null && !g.gone[id]) g.gone[id] = why || 'never happened'; };
  // advance over [t0, t1): fire what is due
  g.step = (t0, t1, state) => {
    if (!g.pend) g.pend = g.defs.filter(d => !d.open);
    for (let pass = 0; pass < 3; pass++) { const n0 = g.log.length; for (const d of g.pend) {
      const id = d.id; if (g.fired[id] != null || g.gone[id]) continue;
      const needs = [d.after, ...(d.needs || [])].filter(Boolean);
      const lost = needs.find(n => g.gone[n]);
      if (lost) { g.drop(id, `its cause never happened (${(g.by[lost] || {}).name || lost})`); continue; }
      if (d.kind === 'chance') {
        const named = g.prevented.has(String(d.name || d.id).toLowerCase());
        if (named) { if (d.t < t1) { g.drop(id, 'prevented'); g.diverge(d.t, `"${d.name || d.id}" never happened`); } continue; }
        if (d.t >= t1) continue;
        if (needs.some(n => g.fired[n] == null) || (d.cond && !d.cond(state))) { g.drop(id, 'the conditions for it never arose'); continue; }
        g.fire(id, d.t >= g.lastT ? d.t : t0);
      } else {
        if (needs.some(n => g.fired[n] == null)) continue;
        // the real gap between cause and effect is kept
        const base = d.after ? g.fired[d.after] : 0, gap = (d.after ? d.t - g.by[d.after].t : d.t) + (g.delay[id] || 0);
        let plan = base + gap;
        if (o.rate && d.after) {
          // ...measured in work done, not years, where the simulation says how fast work is going (1 = as it really went)
          const from = Math.max(base, g.progT[id] ?? base), r = o.rate(state, d); if (from < t1) { g.prog[id] = (g.prog[id] || 0) + r * (t1 - from); g.progT[id] = t1; }
          plan = g.prog[id] >= gap ? t1 - (g.prog[id] - gap) / Math.max(r, 1e-9) - 1e-9 : Infinity;
        }
        g.plan[id] = Math.max(plan, ...needs.map(n => g.fired[n]));
        if (g.plan[id] < t1 && g.prevented.has(String(d.name || d.id).toLowerCase())) { g.drop(id, 'prevented'); g.diverge(Math.max(g.plan[id], t0), `"${d.name || d.id}" never happened`); continue; }
        if (g.plan[id] < t1 && (!d.cond || d.cond(state))) g.fire(id, g.plan[id] >= g.lastT ? g.plan[id] : t0);
      }
    } if (g.log.length === n0) break; }
    if (g.pend.some(d => g.fired[d.id] != null || g.gone[d.id])) g.pend = g.pend.filter(d => g.fired[d.id] == null && !g.gone[d.id]);
    g.lastT = t1;
  };
  return g;
}
// a dip that recovers: 1 before the event, falling by `depth` over `onset`, recovering with time constant `rec`
function dip(dt, depth, onset, rec) { if (dt < 0) return 1; const down = Math.min(1, dt / Math.max(1e-9, onset)); return 1 - depth * down * Math.exp(-Math.max(0, dt - onset) / rec); }

// A LITTLE CHANCE. Causes still decide what happens; the dice only add the small differences that no cause explains:
// one person's temper, a good or bad summer, which way an even fight falls. The same dice number always gives the
// same history.
// DRIFT. A reset copies the first moment, not quite exactly. `drift` (0 to 1) is how far this cycle's dice stand
// from the first cycle's: most throws fall as they first fell, a few fall their own way.
function Dice(seed, cycle, drift) {
  const h = s => { let x = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } x ^= x >>> 15; x = Math.imul(x, 2246822519); x ^= x >>> 13; return (x >>> 0) / 4294967296; };
  const mk = sd => { const u = (k, i) => h(sd + '|' + k + '|' + i); return { u, n: (k, i) => (u(k, i) + u(k + '~', i) + u(k + '^', i) - 1.5) * 2 }; };      // n: roughly bell-shaped, about -3..3, mostly within 1
  const base = mk(seed); if (!(drift > 0)) return base;
  const own = mk(seed + '#' + cycle), keep = Math.sqrt(1 - drift * drift);
  return { u: (k, i) => own.u(k + '?', i) < drift ? own.u(k, i) : base.u(k, i), n: (k, i) => keep * base.n(k, i) + drift * own.n(k, i) };
}
G.Core = { Graph, interp, dip, Dice };
})(typeof window !== 'undefined' ? window : self);
