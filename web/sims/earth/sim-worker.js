// Runs the engine off the main thread and reports to the screen about ten times a second.
'use strict';
let E = null, playing = false, last = 0, lastPost = 0, cur = null, allow = 0;
const speeds = { universe: 'auto', world: 'auto', people: 'auto' }, carry = { universe: 0, world: 0, people: 0 };
let sent = {}, hsent = {}, turnSeen = 0, lastTree = 0, treeOf = null;
const MULT = { slow: 0.2, auto: 1, fast: 10, max: Infinity };
const span = y => { const a = Math.abs(y); return a >= 1e9 ? (a / 1e9).toFixed(2) + ' billion years' : a >= 1e6 ? (a / 1e6).toFixed(1) + ' million years' : a >= 1e4 ? Math.round(a / 1e3) + ',000 years' : Math.round(a) + ' years'; };
const short = s => { s = String(s).split(/[:.(]/)[0]; return s.length > 60 ? s.slice(0, 57) + '…' : s; };
function meta() {
  const U0 = Universe.create({}, {}), names = defs => defs.filter(d => d.name && (d.kind === 'chance' || d.kind === 'caused')).map(d => ({ name: d.name, kind: d.kind, text: short(typeof d.text === 'function' ? d.name : d.text) }));
  const voc = v => ({ timeVar: v.timeVar, timeHelp: v.timeHelp, globals: Object.entries(v.globals).map(([k, d]) => [k, d[0], !!d[2]]), scopes: Object.entries(v.scopes || {}).map(([s, o]) => [s, Object.entries(o.vars).map(([k, d]) => [k, d[0], !!d[2]])]) });
  postMessage({ type: 'meta', NOW: Universe.NOW, uSettings: Universe.SETTINGS, pSettings: People.SETTINGS, regions: People.REGIONS,
    names: { universe: names(U0.g.defs), world: names(World.REC), people: names(People.REC) },
    counts: { universe: U0.g.defs.length, world: World.REC.length, people: People.REC.length },
    sources: { universe: ['Cosmology: Planck Collaboration 2018 (H₀, matter, dark energy)', 'Star formation history: Madau & Dickinson 2014', 'Milky Way: Xiang & Rix 2022; Helmi et al. 2018 (Gaia)', 'The Sun\'s life: Sackmann, Boothroyd & Kraemer 1993; Schröder & Smith 2008', 'Andromeda: van der Marel et al. 2019', 'The far future: Adams & Laughlin 1997'], world: World.SOURCES, people: People.SOURCES },
    vocab: { universe: voc(Vocab.UNIVERSE), world: voc(Vocab.WORLD), people: voc(Vocab.PEOPLE) } });
}
function evs(k, sim, when) {
  const log = sim.g.log, out = [];
  for (let i = sent[k] || 0; i < log.length; i++) { const e = log[i];
    out.push({ t: e.t, when: when(e.t), icon: e.icon, text: e.text, big: !!e.big, kind: e.kind, why2: e.why2 || '', reading: e.reading || '', late: e.late && Math.abs(e.late) >= (k === 'people' ? 0.5 : 5e4) ? (e.late > 0 ? span(e.late) + ' later than' : span(e.late) + ' earlier than') + ' on the real Earth' : '', why: (e.causes || []).map(id => { const d = sim.g.by[id]; if (!d) return null; return short(typeof d.text === 'function' ? (log.find(x => x.id === id) || {}).text || d.name || id : d.text); }).filter(Boolean), src: e.src || '' }); }
  sent[k] = log.length; return out;
}
function hist(k, sim) { const h = sim.history.slice(hsent[k] || 0); hsent[k] = sim.history.length; return h; }
const gone = sim => Object.entries(sim.g.gone).map(([id, why]) => ({ what: sim.g.by[id] ? (sim.g.by[id].name || short(sim.g.by[id].text)) : id, why }));
function post() {
  if (!E) return; if (E.cycles.length !== turnSeen) { turnSeen = E.cycles.length; sent = {}; hsent = {}; }
  const { U, W, P } = E, m = { type: 'snap', turn: E.cycles.length, sea: { cycle: E.sea.cycle, skin: E.sea.skin - E.U.eaten, gaze: E.sea.gaze, drift: E.sea.drift, drops: Universe.drops(E.U, E.U.t), left: Universe.seaLeft({ ...E.sea, skin: E.sea.skin - E.U.eaten }), watched: E.watched, last: Universe.SEA_LAST, past: E.cycles.slice(-12) }, playing, done: E.done, active: E.done ? null : Engine.peek(E), ev: {}, hist: {}, gone: {}, ruleErr: {} };
  for (const k in E.rules) if (E.rules[k].error) m.ruleErr[k] = E.rules[k].error;
  m.U = { t: U.t, age: Universe.fmtAge(U.t), T: U.T, a: U.a, H: U.Hkm, sfr: U.sfr, sunL: U.sun ? U.sun.L : null, sunPhase: U.sun ? U.sun.phase : null, mana: Universe.manaGathered(U), gods: U.gods.length, others: Universe.others(U, U.t), ended: U.ended, div: U.g.div && { when: U.g.div.at > 0 ? Universe.fmtAge(U.g.div.at) : 'from the Big Bang', cause: U.g.div.cause }, step: U.step };
  m.ev.universe = evs('universe', U, t => Universe.fmtAge(t)); m.hist.universe = hist('universe', U); m.gone.universe = gone(U);
  if (W) { m.W = { rot: W.rot || 0, folk: !!W.folk, throne: W.throne || '', pit: !!W.pit, layers: (W.below ? 1 : 0) + 1 + (W.ammaruun ? 1 : 0), name: W.name, shaped: W.shaped.length, finished: !!W.finished, chosen: !!W.chosen, t: W.t, ma: W.ma(W.t), when: World.fmtMa(W.ma(W.t)), T: W.T, co2: W.CO2, o2: W.O2, life: W.life, strange: Math.floor(W.strange), titans: W.titans, titansLeft: !!W.titansLeft, mana: W.mana, vein: W.vein, crystal: W.crystal, core: W.core, day: W.day, L: W.L, stage: World.stage(W), ended: W.ended, alive: W.alive, div: W.g.div && { when: World.fmtMa(W.ma(W.g.div.at)), cause: W.g.div.cause }, step: W.step };
    // the minor simulation: its counts every time, its tree of kinds about once a second
    if (W.evo) { const now = performance.now(), tree = now - lastTree > 1000 || treeOf !== W.evo; if (tree) { lastTree = now; treeOf = W.evo; } m.Evo = Evolution.summary(W.evo, W, tree); }
    m.ev.world = evs('world', W, t => World.fmtMa(W.ma(t))); m.hist.world = hist('world', W); m.gone.world = gone(W); }
  if (P) { m.P = { y: P.y, when: P.label(P.y), pop: P.pop, regions: Object.fromEntries(People.RID.map(r => [r, P.regions[r].pop])), co2: P.co2, temp: P.temp, warming: P.warming, sea: P.sea, gdp: P.gdp, lifeExp: P.lifeExp, cored: P.cored || 0, poolOk: P.poolOk ?? 1, over: P.over || 0, souls: P.souls ? { total: P.souls.total, mean: P.souls.mean, lost: P.souls.lostYear, old: People.soulShare(P, 500) } : null, mana: P.manaShare, manaPower: P.manaPower, ley: Object.fromEntries(People.RID.map(r => [r, [P.regions[r].ley, P.regions[r].blood, P.regions[r].mages, P.regions[r].mana != null]])), form: W.evo && W.evo.mind ? W.evo.mind.desc : '', alive: P.alive, ended: P.ended, shift: P.shift, peak: P.peak, peakWhen: P.peakY != null ? P.label(P.peakY) : '', div: P.g.div && { when: P.label(P.g.div.at), cause: P.g.div.cause }, step: P.step };
    if (P.agents) { m.A = Agents.summary(P); m.A.log = m.A.log.map(e => ({ when: P.label(e.t), icon: e.icon, text: e.text, why: e.why })); }
    m.ev.people = evs('people', P, y => P.label(y)); m.hist.people = hist('people', P); m.gone.people = gone(P); }
  postMessage(m);
}
function tick() {
  const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now;
  if (E && playing && !E.done) {
    cur = null;
    while (performance.now() - now < 24) {
      const who = Engine.peek(E);
      if (!who) { Engine.step(E); break; }
      if (who !== cur) { if (cur) carry[cur] = 0; cur = who; const m = MULT[speeds[who]] ?? 1; allow = m === Infinity ? Infinity : carry[who] + Engine.autoRate(E, who) * m * dt; }
      if (allow < 1) { carry[who] = allow; break; }
      Engine.step(E); allow--; carry[who] = 0;
      if (E.stopped) { playing = false; E.stopped = false; break; }
    }
  }
  if (now - lastPost > 100) { lastPost = now; post(); }
  setTimeout(tick, playing && E && !E.done ? 4 : 60);
}
onmessage = e => { const m = e.data;
  if (m.type === 'start') { E = Engine.create(m.opts); sent = {}; hsent = {}; turnSeen = 0; for (const k in carry) carry[k] = 0; playing = m.play !== false; Object.assign(speeds, m.speeds || {}); post(); }
  else if (m.type === 'play') playing = true; else if (m.type === 'pause') playing = false;
  else if (m.type === 'speed') Object.assign(speeds, m.speeds);
};
meta(); last = performance.now(); tick();
