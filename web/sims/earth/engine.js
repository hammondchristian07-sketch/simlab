// ENGINE — runs the three simulations together.
//   The Universe leads. When the Earth forms it calls on the World; when Homo sapiens evolves the World calls on
//   People. A child never runs ahead of its parent, and a parent waits for its child to catch up, so that what
//   people do to the air can reach the World and what the World does can reach people.
(function (G) {
'use strict';
function create(o) {
  o = o || {};
  const E = { o, U: null, W: null, P: null, rules: {}, ruleLog: [], done: false };
  E.cycles = [];                       // the cycles this run has been through
  bang(E, null, null);
  E.sea = E.U.sea; E.watched = E.U.watched;
  return E;
}
// one bang: a new Universe from the first moment. Time is born with it; the World and People come later, as before
function bang(E, sea, last) {
  const o = E.o, u = o.universe || {};
  E.U = G.Universe.create(u.settings || {}, { prevent: u.prevent, sea, last }); E.W = null; E.P = null;
  if (E.U.life > 0) E.U.g.diverge(0, 'life power and mana exist in this universe');
  E.rules = {};
  for (const k of ['universe', 'world', 'people']) {
    const text = (o.rules || {})[k]; if (!text || !text.trim() || !G.Rules) continue;
    const R = G.Rules.make(G.Vocab[k.toUpperCase()]), c = R.compile(text);
    E.rules[k] = { R, rule: c.ok ? { statements: c.statements } : null, error: c.ok ? null : `line ${c.line}: ${c.error}`, count: c.ok ? c.statements.length : 0 };
  }
}
// THE WATCHER. It watches one world, for its story. The story is over when the last people are gone, or, on a
// world that never had people, when its last life is gone or the world itself is. (Later rules will give the
// story its own ending; until then this is it.)
function storyOver(E) {
  const { U, W, P } = E; if (!E.watched || !W) return false;
  return P ? !P.alive : !!(W.ended || W.sterile || U.ended);
}
const pc = x => (x * 100).toFixed(1) + '%';
// the story is over: the Watcher resets the world if the skin can take it, and lets it go if not
function turn(E) {
  const { U, W, P } = E, S = G.Universe, sea = { ...E.sea, skin: E.sea.skin - U.eaten }, next = S.seaTurn(sea);
  const lasted = P ? Math.round(P.y - G.People.START) : 0;
  const told = `Cycle ${sea.cycle} ran for ${S.fmtAge(U.t)}. ` + (P ? `People lasted ${lasted.toLocaleString('en-US')} years and were ${G.People.fmtPop(P.peak)} at their most` : 'No people ever lived in it');
  E.cycles.push({ cycle: sea.cycle, age: U.t, ageText: S.fmtAge(U.t), people: lasted, peak: P ? P.peak : 0, how: P ? P.ended : (W.ended || 'its last life died'), skin: sea.skin, gaze: sea.gaze });
  if (!W.ended) W.ended = 'the story ended';
  if (!next) {
    U.g.note(U.t, '🕳️', `The story is over, and the Watcher has no reset left to give: the skin is at ${pc(sea.skin)} and its gaze at ${pc(sea.gaze)}, and one more bang would tear it open. It takes up the husk of this world and carries it away across the dark sea. With no gaze to hold it, the skin gives way, and everything inside dissolves back into potential`, { kind: 'caused', big: true, src: 'the dark sea (written canon)' });
    U.ended = 'Unmade'; E.done = true; return 'universe';
  }
  const left = S.seaLeft(next);
  const cost = `While it ran the skin healed ${pc(next.healed)} and the drops of the sea wore away ${(U.eaten * 100).toFixed(2)}%; the new bang tore ${pc(S.SEA.TEAR)}. The skin is now at ${pc(next.skin)} of its first thickness and the Watcher's gaze at ${pc(next.gaze)}. ${left ? `It can do this ${left} more time${left === 1 ? '' : 's'}` : 'It cannot do this again'}`;
  if (E.o.cycles && E.cycles.length >= E.o.cycles) {
    U.g.note(U.t, '👁️', `The story is over, but the Watcher wants to see how it could end. It blinks: the eye closes, and the whole cosmos will bang again from a copy of the first moment. ${told}`, { kind: 'caused', big: true, src: 'the dark sea (written canon)' });
    U.ended = 'Reset by the Watcher'; E.next = next; E.done = true; return 'universe';
  }
  if (P && P.souls) E.souls = { hist: P.souls.hist.slice(), total: P.souls.total };      // souls come through the blink
  E.sea = next;
  bang(E, next, `A blink. The eye closed on a finished story and has opened on the first moment again: cycle ${next.cycle}. ${told}. ${cost}. The copy is not exact (${pc(next.drift)} of what chance decides will fall differently this time)`);
  return 'universe';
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
  if (E.done) return null;
  if (storyOver(E)) return turn(E);
  const who = peek(E), { U } = E;
  if (!who) {
    // the Universe is over: so is everything in it
    if (E.P && E.P.alive) G.People.end(E.P, E.P.y, 'The universe ends, and people with it');
    if (E.watched && E.W) return turn(E);
    if (E.W && !E.W.ended) { E.W.ended = 'the universe ended'; }
    E.done = true; return null;
  }
  if (who === 'universe') {
    const t0 = U.t; G.Universe.step(U); applyRules(E, 'universe', U, t0, U.t);
    if (U.callWorld != null && !E.W) {
      const w = E.o.world || {};
      E.W = G.World.create(U, U.callWorld, { prevent: w.prevent, parentDiv: U.g.div, seed: E.o.seed ?? 1, sea: E.sea });
    }
  } else if (who === 'world') {
    const W = E.W, t0 = W.t; G.World.step(W); applyRules(E, 'world', W, t0 - W.NOW, W.t - W.NOW);
    if (W.callPeople != null && !E.P) { const p = E.o.people || {}; E.P = G.People.create(W, { prevent: p.prevent, parentDiv: W.g.div, lands: E.o.lands, races: E.o.races, seed: E.o.seed, sea: E.sea, souls: E.souls }); }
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
G.Engine = { create, peek, step, autoRate, storyOver };
})(typeof window !== 'undefined' ? window : self);
