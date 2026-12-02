// Runs the Civilisation in its own thread, alongside the Cosmos. Reads Earth's conditions and disasters
// from the Cosmos for each year it reaches — and waits if the Cosmos hasn't simulated that year yet.
'use strict';
const RU = Rules.make(Vocab.HUMANITY);
let h = null, rules = [], running = false, speed = 60, port = null, tHs = 0;
let samples = [], si = 0, cosmicNow = -Infinity, Lref = null, waiting = false;
let sent = { hist: 0, ev: 0 }, lastPost = 0, acc = 0, lastTime = 0, timer = null, lastStatus = 0;
const yearOf = t => Humanity.START_YEAR + (t - tHs);
const tOf = y => tHs + (y - Humanity.START_YEAR);
const compileRules = list => list.map(t => { const r = RU.compile(t); return { statements: r.ok ? r.statements : null }; });

onmessage = e => {
  const m = e.data;
  if (m.type === 'init') {
    tHs = m.tHs; Humanity.usePlanet(m.planet);
    Humanity.calibrateRef(m.constants, m.seed, m.lore.names);       // this world's own 'normal' pace of history
    h = Humanity.create(m.constants, m.seed, m.lore.names);
    rules = compileRules(m.rules); running = !!m.play; speed = m.speed || speed;
    port = e.ports[0]; port.onmessage = fromCosmos;
    post(true); schedule();
  }
  else if (m.type === 'play') { running = true; schedule(); }
  else if (m.type === 'pause') { running = false; post(true); }
  else if (m.type === 'speed') speed = m.speed;
  else if (m.type === 'rules') rules = compileRules(m.rules);
};

function fromCosmos(e) {
  const m = e.data;
  if (m.env && m.env.length) samples.push(...m.env);
  for (const x of m.events || []) h.cosmicEvents.push({ ...x, year: yearOf(x.t) });
  h.cosmicEvents.sort((a, b) => a.year - b.year);
  cosmicNow = m.now;
  if (m.starsOut) h.cosmicStarsOut = yearOf(m.starsOut);
  if (m.end) h.cosmicEnd = { year: yearOf(m.end.t), cause: m.end.cause === 'Heat death' ? 'the heat death of the universe' : 'the ' + m.end.cause };
  if (waiting) { waiting = false; schedule(); }
}

function setEnv() {
  const t = tOf(h.year);
  while (si < samples.length - 1 && samples[si + 1].t <= t) si++;
  const s = samples[si];
  if (!s) return;
  if (Lref == null && s.L) Lref = s.L;
  const last = samples[samples.length - 1];
  h.env = last && last.gone && t >= last.t ? { gone: true, Ts: 3000 } : s;
  if (s.L && Lref) h.sunlight = s.L / Lref;
}

function schedule() { if (!timer) timer = setTimeout(loop, 0); }
function loop() {
  timer = null;
  if (!h || !running || !h.alive) { post(true); return; }
  const now = performance.now(), budget = now + 14;
  if (!lastTime || now - lastTime > 500) lastTime = now;
  acc += speed >= 1e6 ? 1e9 : speed * (now - lastTime) / 1000; lastTime = now;
  const hook = (w, a, b) => RU.apply(w, rules, a, b, {
    log: (t, x) => Humanity.ev(w, '📜', t, x && (x.def ? x.id : null)),
    stop: () => { running = false; Humanity.ev(w, '⏸', 'Paused by a rule'); },
  });
  while (acc >= 1 && performance.now() < budget && h.alive && running) {
    setEnv();
    const ok = Humanity.step(h, cosmicNow === Infinity ? Infinity : yearOf(cosmicNow), hook);
    if (!ok) { if (h.alive) waiting = true; break; }
    waiting = false;
    acc -= 1;
  }
  if (speed >= 1e6) acc = 0; else acc = Math.min(acc, speed);
  status(false);
  post(false);
  if (running && h.alive && !waiting) timer = setTimeout(loop, speed >= 1e6 ? 0 : 16);
  else { status(true); post(true); }
}

function status(force) {
  const now = performance.now();
  if (!force && now - lastStatus < 400) return;
  lastStatus = now;
  port.postMessage({ type: 'status', people: h.people, alive: h.alive, year: h.year, cause: h.cause, t: tOf(h.year), span: Humanity.fmtSpan(h.year - Humanity.START_YEAR) });
}

function post(force) {
  const now = performance.now();
  if (!force && now - lastPost < 120) return;
  lastPost = now;
  const s = {
    year: h.year, era: h.era, phase: h.phase, people: h.people, popWorld: h.popWorld, tech: h.techLevel, warming: h.warming, co2: h.co2,
    sea: h.seaLevel, ice: h.ice, colonies: h.colonies, inSpace: h.spacePeople, sunlight: h.sunlight, alive: h.alive, cause: h.cause,
    waiting, running, settled: h.settledCount, belief: h.belief, falseShare: h.falseShare, demons: Math.round(h.demonCount), warCount: h.warCount || 0, warDead: h.warDead || 0, wars: (h.wars || []).slice(-40), line: h.line ? { demon: h.line.demon, mother: h.line.mother, start: h.line.start, gen: h.line.gen, region: h.line.region, bound: h.line.bound, daughters: h.line.daughters.slice(-3), kael: h.line.kael, kaelMother: h.line.kaelMother } : null, claimed: h.claimed, faiths: h.faiths.slice(-60), heaven: h.heaven, hell: h.hell, dead: h.dead, fallenGods: h.fallenGods,
    regions: h.regions.map(r => ({ id: r.id, name: r.name, belief: r.belief, faiths: r.faiths, pop: r.pop, tech: r.tech, farming: r.farming, settled: r.settled, industrial: r.industrial, income: r.income, area: r.area })),
  };
  const hist = h.history.slice(sent.hist).map(x => ({ year: x.year, falseShare: x.falseShare, demons: x.demons, belief: x.belief, heaven: x.heaven, hell: x.hell, pop: x.pop, earth: x.earth, tech: x.tech, warming: x.warming, co2: x.co2, sea: x.sea, ice: x.ice, space: x.space })); sent.hist = h.history.length;
  const events = h.events.slice(sent.ev); sent.ev = h.events.length;
  postMessage({ type: 'state', s, hist, events });
}
