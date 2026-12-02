// CORE — what all three simulations share: keyed dice, the event graph (cause and effect), and the
// butterfly effect (divergence from the real record).
//
// ANCHOR. Each simulation carries the real record: dated events and measured series. Left alone, a run
// replays that record exactly.
// CAUSE AND EFFECT. Every event is either CHANCE (an impact, an eruption, a plague: it happened, but did not
// have to) or CAUSED (it follows from earlier events after some gap, once its conditions hold). A caused
// event whose cause comes late comes late; one whose cause never comes never happens.
// BUTTERFLY EFFECT. The moment anything differs from the record (a changed setting, a rule, or a "butterfly"
// placed by hand), the simulation has DIVERGED. Chance is only predictable for a while (the horizon: tens of
// millions of years for asteroid orbits, a generation for human affairs). Beyond the horizon every chance
// event of the real record is dropped and chance is re-rolled from real-world rates, and the gaps between
// causes and effects (which depend on particulars) are re-rolled too.
(function (G) {
'use strict';
function h32(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 16; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489909) >>> 0; h ^= h >>> 16; return h >>> 0; }
function Dice(seed) {
  const u = (key, i = 0) => (h32(seed + '|' + key + '|' + i) + 0.5) / 4294967296;
  const normal = (key, i = 0) => Math.sqrt(-2 * Math.log(u(key + '~a', i))) * Math.cos(2 * Math.PI * u(key + '~b', i));
  return { u, normal, lognormal: (key, sigma, i = 0) => Math.exp(sigma * normal(key, i) - sigma * sigma / 2), pick: (key, arr, i = 0) => arr[Math.floor(u(key, i) * arr.length)] };
}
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
  const g = { defs: [], by: {}, fired: {}, gone: {}, plan: {}, delay: {}, log: [], div: null, horizon: o.horizon, dice: Dice(o.seed + ':' + o.name), prevented: new Set((o.prevent || []).map(s => s.toLowerCase())), name: o.name, lastT: o.start ?? 0 };
  for (const d of defs) { g.defs.push(d); g.by[d.id] = d; }
  g.diverge = (t, cause) => { if (!g.div || t < g.div.at) { g.div = { at: t, cause }; if (o.onDiverge) o.onDiverge(g.div); } };
  g.free = t => !!g.div && t > g.div.at + g.horizon;          // is chance at time t no longer the record's?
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
        if (g.free(d.t)) { g.drop(id, 'chance fell differently'); continue; }
        if (d.t >= t1) continue;
        if (needs.some(n => g.fired[n] == null) || (d.cond && !d.cond(state))) { g.drop(id, 'the conditions for it never arose'); continue; }
        g.fire(id, d.t >= g.lastT ? d.t : t0);
      } else {
        if (needs.some(n => g.fired[n] == null)) continue;
        // the real gap is kept; only the part of it that lies beyond the butterfly horizon is re-rolled
        const base = d.after ? g.fired[d.after] : 0, gap = d.after ? d.t - g.by[d.after].t : d.t;
        let plan = base + gap + (g.delay[id] || 0);
        if (g.div && d.after && (d.sigma ?? 0.25) > 0) { const freePart = Math.max(0, plan - Math.max(base, g.div.at + g.horizon)); plan += (g.dice.lognormal('gap:' + id, d.sigma ?? 0.25) - 1) * freePart; }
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

G.Core = { Dice, Graph, interp, dip, h32 };
})(typeof window !== 'undefined' ? window : self);
