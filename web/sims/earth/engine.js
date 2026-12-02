// ENGINE — runs the three simulations together.
//   The Universe leads. When the Earth forms it calls on the World; when Homo sapiens evolves the World calls on
//   People. A child never runs ahead of its parent, and a parent waits for its child to catch up, so that what
//   people do to the air can reach the World and what the World does can reach people.
(function (G) {
'use strict';
function create(o) {
  o = o || {};
  const E = { o, seed: o.seed ?? 1, U: null, W: null, P: null, rules: {}, ruleLog: [], done: false };
  const u = o.universe || {};
  E.U = G.Universe.create(u.settings || {}, { seed: E.seed, prevent: u.prevent, butterfly: u.butterfly });
  for (const k of ['universe', 'world', 'people']) {
    const text = (o.rules || {})[k]; if (!text || !text.trim() || !G.Rules) continue;
    const R = G.Rules.make(G.Vocab[k.toUpperCase()]), c = R.compile(text);
    E.rules[k] = { R, rule: c.ok ? { statements: c.statements } : null, error: c.ok ? null : `line ${c.line}: ${c.error}`, count: c.ok ? c.statements.length : 0 };
  }
  return E;
}
// which simulation steps next?
function peek(E) {
  const { U, W, P } = E;
  if (P && P.alive && W && P.tOf(P.y + 1) <= W.t) return 'people';
  if (W && !W.ended && W.t + G.World.STEP <= U.t) return 'world';
  if (!U.ended) return 'universe';
  return null;
}
function applyRules(E, k, sim, t0, t1) {
  const r = E.rules[k]; if (!r || !r.rule) return;
  r.R.apply(sim, [r.rule], t0, t1, { log: text => sim.g.note(k === 'people' ? sim.y : sim.t, '📝', String(text), { kind: 'rule' }), stop: () => { E.stopped = true; } });
}
function step(E) {
  const who = peek(E), { U } = E;
  if (!who) {
    // the Universe is over: so is everything in it
    if (E.W && !E.W.ended) { E.W.ended = 'the universe ended'; }
    if (E.P && E.P.alive) G.People.end(E.P, E.P.y, 'The universe ends, and people with it');
    E.done = true; return null;
  }
  if (who === 'universe') {
    const t0 = U.t; G.Universe.step(U); applyRules(E, 'universe', U, t0, U.t);
    if (U.callWorld != null && !E.W) {
      const w = E.o.world || {};
      E.W = G.World.create(U, U.callWorld, { seed: E.seed, prevent: w.prevent, parentDiv: U.g.div });
      if (w.butterflyMa != null && w.butterflyMa !== '') E.W.butterfly = U.NOW - w.butterflyMa * 1e6;
    }
  } else if (who === 'world') {
    const W = E.W, t0 = W.t; G.World.step(W); applyRules(E, 'world', W, t0 - W.NOW, W.t - W.NOW);
    if (W.callPeople != null && !E.P) { const p = E.o.people || {}; E.P = G.People.create(W, { seed: E.seed, prevent: p.prevent, butterfly: p.butterfly === '' ? null : p.butterfly, settings: p.settings, parentDiv: W.g.div }); }
  } else {
    const P = E.P, y0 = P.y; G.People.step(P); applyRules(E, 'people', P, y0, P.y);
  }
  return who;
}
// the pace each simulation keeps when left on "auto" (steps per second): slow where the record is dense
function autoRate(E, who) {
  if (who === 'universe') return E.U.t < 2e11 ? 400 : 120;
  if (who === 'world') return 10 * Math.max(1.5, Math.abs(E.W.ma(E.W.t)) / 4);
  return Math.min(1e5, Math.max(4, Math.abs(E.P.y - G.People.TODAY) / 3));
}
G.Engine = { create, peek, step, autoRate };
})(typeof window !== 'undefined' ? window : self);
