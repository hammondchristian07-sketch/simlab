// Runs the Cosmos in its own thread. Calls on Humanity (via the page) when Homo sapiens evolves,
// then streams Earth's conditions and natural disasters to Humanity over a direct channel.
'use strict';
const RU = Rules.make(Vocab.COSMOS);
let mythData = null, c = null, rules = [], running = false, speed = 120, port = null, spawned = false, tHs = null;
let sent = { hist: 0, ev: 0, env: 0, evt: 0 }, lastPost = 0, acc = 0, lastTime = 0, timer = null;

const compileRules = list => list.map(t => { const r = RU.compile(t); return { statements: r.ok ? r.statements : null }; });

onmessage = e => {
  const m = e.data;
  if (m.type === 'init') { c = Cosmos.create(m.constants); if (mythData) Cosmos.setMyth(c, mythData); rules = compileRules(m.rules); running = !!m.play; speed = m.speed || speed; post(true); schedule(); }
  else if (m.type === 'port') { port = e.ports[0]; port.onmessage = fromHumanity; tHs = m.tHs; feedHumanity(); }
  else if (m.type === 'play') { running = true; schedule(); }
  else if (m.type === 'pause') { running = false; post(true); }
  else if (m.type === 'speed') speed = m.speed;
  else if (m.type === 'rules') rules = compileRules(m.rules);
  else if (m.type === 'myth') { mythData = m; if (c) { Cosmos.setMyth(c, m); schedule(); } }
};

function fromHumanity(e) {
  const m = e.data;
  if (m.type === 'status') {
    const was = c.humanity && c.humanity.alive;
    c.humanity = m;
    if (was && !m.alive) Cosmos.event(c, '🪦', `Humanity ends (${m.cause}) — it lasted ${m.span}`, 'milestone', m.t);
  }
}

function schedule() { if (!timer) timer = setTimeout(loop, 0); }
function loop() {
  timer = null;
  if (!c || !running || c.ended) { post(true); return; }
  const now = performance.now(), budget = now + 14;
  if (!lastTime || now - lastTime > 500) lastTime = now;
  acc += speed >= 1e6 ? 1e9 : speed * (now - lastTime) / 1000; lastTime = now;
  while (acc >= 1 && performance.now() < budget && !c.ended && running) {
    if (!c.myth && c.t >= 8e8) { c.waitMyth = true; break; }   // the gods' history must be known before they forge the world
    c.waitMyth = false;
    const t0 = c.t;
    Cosmos.step(c);
    RU.apply(c, rules, t0, c.t, { log: t => Cosmos.event(c, '📜', t, 'rule'), stop: () => { running = false; Cosmos.event(c, '⏸', 'Paused by a rule', 'rule'); } });
    acc -= 1;
    if (c.humanityCall && !spawned) { spawned = true; tHs = c.humanityCall.t; postMessage({ type: 'spawnHumanity', tHs }); }
  }
  if (speed >= 1e6) acc = 0; else acc = Math.min(acc, speed);
  feedHumanity();
  post(false);
  if (running && !c.ended) timer = setTimeout(loop, c.waitMyth ? 200 : speed >= 1e6 ? 0 : 16);
  else post(true);
}

function feedHumanity() {
  if (!port || tHs == null) return;
  const env = c.envOut.slice(sent.env).filter(x => x.t >= tHs - 2e6); sent.env = c.envOut.length;
  const evts = c.evtOut.slice(sent.evt).filter(x => x.t >= tHs); sent.evt = c.evtOut.length;
  const ends = {};
  const lastStar = c.flags.lastStar && c.events.find(x => /last star fades/.test(x.text));
  if (lastStar) ends.starsOut = lastStar.t;
  if (c.ended) ends.end = { t: c.t, cause: c.ended };
  port.postMessage({ type: 'cosmos', now: c.ended ? Infinity : c.t, env, events: evts, ...ends });
}

function post(force) {
  const now = performance.now();
  if (!force && now - lastPost < 120) return;
  lastPost = now;
  const E = c.earth;
  const s = {
    t: c.t, era: c.era, T: c.T, a: c.a, lna: c.lna, Hkm: c.Hkm, stars: c.stars, sfr: c.sfr, ended: c.ended, running,
    galaxyFactor: c.galaxyFactor, waitMyth: !!c.waitMyth, manaLevel: c.manaLevel, manaFrac: c.manaFrac, manaFree: c.manaFree, hasMana: c.oMr > 0, lum: c.lumDensity, baryonFrac: c.baryonFrac, flags: c.flags, tHs,
    sun: c.sun ? { L: c.sun.L, R: c.sun.R, phase: c.sun.phase, age: c.sun.age, M: c.sun.M } : null,
    earth: E && c.t >= E.born ? { Ts: E.Ts, co2: E.co2, oxygen: E.oxygen, stage: E.stage, biodiversity: E.biodiversity, oceans: E.oceans,
      alive: E.alive, gone: !!E.gone, snowball: E.snowball, orbit: E.orbit, ageGyr: E.ageGyr, habitable: E.habitable } : null,
    humanity: c.humanity || null,
  };
  const hist = c.history.slice(sent.hist); sent.hist = c.history.length;
  const events = c.events.slice(sent.ev); sent.ev = c.events.length;
  postMessage({ type: 'state', s, hist, events });
}
