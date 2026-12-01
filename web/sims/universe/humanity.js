// HUMANITY — from the first Homo sapiens to the last human.
//
// Runs alongside the Cosmos and asks it for conditions (Sun, Earth climate, asteroid
// impacts, super-eruptions, gamma-ray bursts) at whatever moment it has reached.
//
// Phase 1 · Prehistory & history (300,000 years ago → 2025): 11 world regions.
//   Ice ages from orbital cycles (real glacial terminations), sea level opens land bridges,
//   migrations out of Africa, carrying capacity set by technology and climate,
//   idea growth ∝ √population (Kremer 1993), farming where climate allows, contact,
//   pandemics, the Columbian exchange, the industrial revolution and demographic transition.
// Phase 2 · Nations (2025 → +500 yr): 169 real countries (OWID data), scaled to whatever
//   world your history produced. Detailed climate, energy, food, conflict (nations.js).
// Phase 3 · Deep future: one civilisation, space colonies, existential risk, an ageing Sun,
//   and the death of the stars. Ends when the last human dies.
(function (G) {
'use strict';
const L10 = Math.log10;
const START_YEAR = 2025 - 300000;

const CONSTANTS = [
  ['detailYears', 'Years of nation-level detail', 500, 100, 2000, 50, 'yr', 'Humanity', 'After this the future is simulated as one civilisation'],
  ['ideaRate', 'Rate of new ideas', 1, 0.2, 5, 0.05, '×', 'Humanity', 'How fast technology grows with population'],
  ['risk', 'Self-destruction risk', 0.2, 0, 5, 0.01, '% / century', 'Humanity', 'Chance per century that humanity destroys itself (war, engineered pandemic, AI…) while on one planet'],
  ['spaceDrive', 'Drive to settle space', 1, 0, 5, 0.05, '×', 'Humanity', '0 = humanity never leaves Earth'],
  ['techCeiling', 'Technology ceiling', 9, 3, 14, 0.5, 'log₁₀', 'Humanity', 'Highest technology level physically reachable'],
];
const DEFAULTS = Object.fromEntries(CONSTANTS.map(c => [c[0], c[2]]));

// ---------- regions ----------
// area: Mkm² of usable land · fert: farming productivity · ideaEarly / idea: institutions & geography before / after ~1000 CE
// ice: how hard glaciation hits · dom: domesticable-species richness · inst: speed of catching up after industrialisation
const REGIONS = [
  { id: 'AFR', name: 'Africa', area: 26, fert: 0.26, idea: 0.7, ideaEarly: 1.1, ice: 0.25, dom: 0.85, inst: 0.003, subs: ['Northern Africa', 'Western Africa', 'Eastern Africa', 'Middle Africa', 'Southern Africa'] },
  { id: 'MEA', name: 'Middle East', area: 5, fert: 0.7, idea: 1.1, ideaEarly: 1.5, ice: 0.3, dom: 1.35, inst: 0.007, subs: ['Western Asia'] },
  { id: 'EUR', name: 'Europe', area: 10, fert: 0.8, idea: 1.5, ideaEarly: 1.5, ice: 0.65, dom: 0.75, inst: 0.03, subs: ['Northern Europe', 'Western Europe', 'Eastern Europe', 'Central Europe', 'Southeast Europe', 'Southern Europe'] },
  { id: 'CAS', name: 'Central Asia', area: 6, fert: 0.12, idea: 0.8, ideaEarly: 0.8, ice: 0.75, dom: 0.45, inst: 0.006, subs: ['Central Asia'], ids: ['MNG'] },
  { id: 'SAS', name: 'South Asia', area: 4.5, fert: 2.2, idea: 0.8, ideaEarly: 1.2, ice: 0.15, dom: 1.05, inst: 0.0045, subs: ['Southern Asia'] },
  { id: 'EAS', name: 'East Asia', area: 9, fert: 1.3, idea: 1.0, ideaEarly: 1.3, ice: 0.4, dom: 1.15, inst: 0.009, subs: ['Eastern Asia'], not: ['MNG'] },
  { id: 'SEA', name: 'Southeast Asia', area: 4.5, fert: 1.0, idea: 0.8, ideaEarly: 0.8, ice: 0.1, dom: 0.8, inst: 0.006, subs: ['South-Eastern Asia'] },
  { id: 'SAH', name: 'Australia & New Guinea', area: 8, fert: 0.1, idea: 0.8, ideaEarly: 0.8, ice: 0.3, dom: 0.55, inst: 0.03, subs: ['Australia and New Zealand'], ids: ['PNG'], not: ['NZL'] },
  { id: 'PAC', name: 'Pacific Islands', area: 0.4, fert: 0.6, idea: 0.8, ideaEarly: 0.8, ice: 0.05, dom: 0.4, inst: 0.02, subs: ['Melanesia', 'Micronesia', 'Polynesia'], ids: ['NZL'], not: ['PNG'] },
  { id: 'NAM', name: 'North & Central America', area: 20, fert: 0.35, idea: 0.8, ideaEarly: 1.0, ice: 0.85, dom: 0.9, inst: 0.03, subs: ['North America', 'Central America', 'Caribbean'] },
  { id: 'SAM', name: 'South America', area: 17, fert: 0.2, idea: 0.8, ideaEarly: 0.9, ice: 0.2, dom: 0.9, inst: 0.0065, subs: ['South America'] },
];
const RIDX = Object.fromEntries(REGIONS.map((r, i) => [r.id, i]));
// links: [a, b, condition(h, A, B)] — when it can be crossed
const sea = h => h.seaLevel;
const LINKS = [
  ['AFR', 'MEA', (h, a) => (h.greenArabia && a.tech >= 0.15) || a.tech >= 1.2],
  ['MEA', 'SAS', (h, a) => a.tech >= 0.3], ['SAS', 'SEA', (h, a) => a.tech >= 0.3], ['SEA', 'EAS', (h, a) => a.tech >= 0.4],
  ['MEA', 'EUR', (h, a) => a.tech >= 0.7 && h.ice < 0.85], ['MEA', 'CAS', (h, a) => a.tech >= 0.6], ['EUR', 'CAS', (h, a) => a.tech >= 0.6],
  ['EAS', 'CAS', (h, a) => a.tech >= 0.6],
  ['SEA', 'SAH', (h, a) => (a.tech >= 0.45 && sea(h) < -40) || a.tech >= 1.5],
  ['CAS', 'NAM', (h, a) => (sea(h) < -50 && a.tech >= 0.95 && h.ice < 0.93) || a.tech >= 2.3],    // Beringia + an ice-free route
  ['EAS', 'NAM', (h, a) => (sea(h) < -50 && a.tech >= 0.95 && h.ice < 0.93) || a.tech >= 2.3],
  ['NAM', 'SAM', (h, a) => a.tech >= 0.7],
  ['SEA', 'PAC', (h, a) => a.tech >= 1.45 && a.farming], ['SAH', 'PAC', (h, a) => a.tech >= 1.45 && a.farming],
  ['AFR', 'EUR', (h, a) => a.tech >= 1.5], ['AFR', 'SAS', (h, a) => a.tech >= 1.8], ['EUR', 'SAS', (h, a) => a.tech >= 1.8],
];
const OCEAN_TECH = 2.35;
// Real history of the technological frontier: (year, level). The default pace of progress.
const TECH_TRACK = [[-300000, 0], [-70000, 0.3], [-60000, 0.45], [-45000, 0.7], [-20000, 0.95], [-11700, 1.0], [-9500, 1.05],
  [-3200, 1.5], [-1200, 1.8], [1000, 2.15], [1450, 2.35], [1620, 2.6], [1760, 2.8]];
// World population through time in the default run (calendar year, people) — generated by calibration.
let POP_REF = null;
function refPop(y) {
  if (!POP_REF) return 1;
  let i = 1; while (i < POP_REF.length - 1 && POP_REF[i][0] < y) i++;
  const [y0, p0] = POP_REF[i - 1], [y1, p1] = POP_REF[i], f = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
  return Math.exp(Math.log(p0) + (Math.log(p1) - Math.log(p0)) * f);
}
function techAtTau(y) {
  if (y <= TECH_TRACK[0][0]) return 0;
  for (let i = 1; i < TECH_TRACK.length; i++) if (y <= TECH_TRACK[i][0]) { const [y0, l0] = TECH_TRACK[i - 1], [y1, l1] = TECH_TRACK[i]; return l0 + (l1 - l0) * (y - y0) / (y1 - y0); }
  return 2.8;
}

// Glacial cycles: real terminations (years before 2025); growth over ~90 kyr with orbital wiggles
const TERMINATIONS = [-336000, -243000, -130000, -11700];
function iceVolume(y, co2, orb) {
  const ybp = y - 2025;
  let prev = -430000, next = null;
  for (const t of TERMINATIONS) { if (t <= ybp) prev = t; else { next = t; break; } }
  // after an interglacial plateau (~12 kyr) ice builds for ~100 kyr, then collapses at the next termination
  let onset = prev + 12000;
  if (prev === -11700) onset = co2 > 330 ? Infinity : co2 > 290 ? 100000 : 50000;   // CO₂ delays the next ice age
  if (next === null) next = onset + 100000;
  let v = ybp < onset ? 0.04 : 0.04 + 0.92 * Math.pow(Math.min(1, (ybp - onset) / 100000), 1.3);
  if (ybp >= onset) v += 0.1 * Math.sin(orb.prec * 40);                              // precession wiggles
  const until = next - ybp;
  if (until < 9000) v *= Math.max(0.05, until / 9000);                                // rapid melt at terminations
  return Math.max(0.02, Math.min(1, v));
}

const ERAS = [[0, 'Stone Age'], [0.3, 'Upper Paleolithic'], [1.0, 'Neolithic'], [1.5, 'Ancient civilisations'], [2.05, 'Medieval'],
  [2.35, 'Age of Exploration'], [2.8, 'Industrial'], [3.9, 'Modern'], [5.2, 'Spacefaring'], [6.5, 'Interstellar']];
const SPACE_TECH = 5.2, STAR_TECH = 6.5;
const MILESTONES = [[0.3, '🎨', 'Art, symbols and complex language'], [0.45, '🛶', 'First boats'], [0.55, '🧥', 'Sewn clothing for the cold'],
  [1.5, '🏛️', 'Cities and writing'], [1.8, '⚔️', 'Iron working and empires'], [2.15, '⚙️', 'Medieval engineering: mills, compasses and paper'], [2.35, '⛵', 'Ocean-going ships'],
  [2.6, '🔭', 'The Scientific Revolution'], [2.8, '🏭', 'The Industrial Revolution'], [3.55, '💡', 'Electricity'], [3.72, '✈️', 'Powered flight'],
  [4.0, '💻', 'Computers'], [4.3, '🌐', 'The internet'], [4.6, '🤖', 'Advanced AI'], [5.2, '🚀', 'Self-sufficient settlements beyond Earth become possible'],
  [6.5, '🌌', 'Interstellar travel']];

function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function create(constants, seed) {
  const p = { ...DEFAULTS, ...constants };
  const h = {
    p, rand: rng((seed | 0) + 7), year: START_YEAR, phase: 'regions', alive: true, cause: null,
    techGrowth: 1, birthMult: 1, deathMult: 1, risk: +p.risk, spaceDrive: +p.spaceDrive, dust: 0, co2: 280,
    ice: 0.5, seaLevel: -60, warming: 0, sunlight: 1, colonies: 0, spacePeople: 0, events: [], history: [], flags: {},
    contactEra: false, industrialAny: false, cosmicEvents: [], env: null, steps: 0, calib: [], ideaBoost: 1,
    regions: REGIONS.map(r => ({ id: r.id, name: r.name, area: r.area, def: r, pop: r.id === 'AFR' ? 1e5 : 0, tech: 0, farming: 0,
      settled: r.id === 'AFR', industrial: false, tau: START_YEAR, income: 900, contacted: r.id !== 'NAM' && r.id !== 'SAM' && r.id !== 'SAH' && r.id !== 'PAC',
      flags: {} })),
  };
  updateWorld(h);
  return h;
}

const ev = (h, icon, text, region) => h.events.push({ year: h.year, icon, text, region });

// ---------- phase 1: regions ----------
function stepRegions(h, dt) {
  const R = h.rand, orb = Cosmos.orbitalForcing(2025 - h.year);
  if (h.p.calibrate) { h.ideaBoost = 1; const L = h.calib[h.calib.length - 1]; if (!L || h.year - L[0] >= (h.year < -12000 ? 1000 : 25) || Math.abs(Math.log(h.popWorld / L[1])) > 0.01) h.calib.push([h.year, Math.round(h.popWorld)]); }
  else {
    // small differences (±15%) are noise; bigger ones speed up or slow down progress as √(people)
    const f = Math.log(Math.max(1, h.popWorld) / refPop(h.year)), g = Math.sign(f) * Math.max(0, Math.abs(f) - 0.15);
    h.ideaBoost = Math.max(0.1, Math.min(2, Math.exp(0.5 * g)));
  }
  h.ice = iceVolume(h.year, h.co2, orb);
  h.seaLevel = -125 * h.ice + 5 * Math.max(0, h.warming);
  h.greenArabia = orb.prec > 0.012 && h.ice < 0.7;
  const climateT = -6 * h.ice - h.dust * 0.4 + (h.sunlight - 1) * 60;
  h.warming = climateT + (h.co2 > 280 ? 3 * Math.log2(h.co2 / 280) * 0.7 : 0);
  h.dust *= Math.pow(0.6, dt);
  const ocean = Math.max(...h.regions.map(r => r.tech));
  const frontier = h.regions.reduce((a, r) => r.tech > a.tech ? r : a, h.regions[0]);

  // Age of Exploration: first ocean-going ships connect every coast
  if (!h.contactEra && ocean >= OCEAN_TECH) {
    h.contactEra = true; h.contactYear = h.year; ev(h, '⛵', `Age of Exploration: ships from ${frontier.name} link the world's continents`);
    for (const r of h.regions) if (!r.contacted && r.pop > 0) {
      r.contacted = true; r.epidemic = 0.75;                           // Old-World diseases meet unexposed populations
      ev(h, '🦠', `Old-World diseases devastate ${r.name}`, r.id);
    }
  }
  // Pandemics in the connected, crowded Old World
  if (h.year > -3000 && R() < dt / 1500 * Math.min(2, h.popWorld / 2e8)) {
    const sev = 0.08 + R() * 0.3, hit = h.regions.filter(r => r.contacted && r.tech >= 1.5 && R() < 0.6);
    if (hit.length) { for (const r of hit) r.pop *= 1 - sev * (r.industrial ? 0.1 : 1); ev(h, '☠️', `A great pandemic kills ${Math.round(sev * 100)}% across ${hit.map(r => r.name).join(', ')}`); }
  }

  for (const r of h.regions) {
    if (!r.settled) continue;
    const d = r.def;
    // carrying capacity
    const A = Math.pow(10, r.tech);
    const climate = Math.max(0.05, 1 - d.ice * h.ice * 0.75) * Math.max(0, 1 - Math.max(0, h.warming - 3) * 0.06) * Math.max(0.05, 1 - h.dust / 40);
    const dens = r.farming ? 0.11 * Math.pow(A, 0.9) * d.fert * (r.industrial ? 3 : 1) : 0.01 * Math.sqrt(A);
    const green = 1 + 30 * Math.max(0, Math.min(1, (h.year - 1900) / 80)) * (h.industrialAny ? 1 : 0); // modern farming spreads worldwide
    const newCrops = h.contactEra ? 1 + 0.9 * Math.max(0, Math.min(1, (h.year - h.contactYear - 50) / 250)) : 1; // maize, potatoes, cassava spread
    r.K = r.area * 1e6 * dens * climate * green * newCrops;
    // ideas: the real historical pace at this level, faster or slower with √(population in reach / historical)
    let reach = r.pop;
    for (const [a, b] of LINKS) { const o = a === r.id ? b : b === r.id ? a : null; if (o) { const q = h.regions[RIDX[o]]; if (q.settled) reach += 0.3 * q.pop; } }
    if (h.contactEra && r.contacted) reach += 0.1 * h.popWorld;
    if (!r.industrial) {
      // each region runs a "historical clock": 1 year per year when the world has as many people as in the
      // default history at this date; faster with more people (more ideas), slower with fewer
      const boost = h.ideaBoost;
      const inst = r.farming ? (r.tech < 2.05 ? d.ideaEarly : d.idea) / 1.5 : 1;
      r.tau += dt * boost * inst * h.techGrowth * h.p.ideaRate;
      r.tech = techAtTau(r.tau);
    }
    // diffusion of know-how from linked regions
    for (const [a, b, cond] of LINKS) {
      const o = a === r.id ? b : b === r.id ? a : null; if (!o) continue;
      const q = h.regions[RIDX[o]];
      if (q.settled && q.tau > r.tau && !r.industrial) { r.tau += (q.tau - r.tau) * Math.min(1, dt * 0.0004); r.tech = techAtTau(r.tau); }
    }
    // farming
    if (!r.farming && r.tech >= 1.0 + (1.3 - d.dom) * 0.2 && h.ice < 0.15) {
      // plants and animals worth domesticating + a warm, stable climate; or learning from farming neighbours
      let rate = Math.pow(d.dom, 4) / 3000;
      for (const [a, b, cond] of LINKS) { const o = a === r.id ? b : b === r.id ? a : null; const q = o && h.regions[RIDX[o]]; if (q && q.farming && cond(h, q, r)) rate += 1 / 3000; }
      if (R() < 1 - Math.exp(-rate * dt)) { r.farming = 1; ev(h, '🌾', `Farming begins in ${r.name}`, r.id); }
    }
    // industrial revolution and catching up
    if (!r.industrial && r.tau >= 1760) { r.industrial = true; r.irYear = h.year; ev(h, '🏭', h.industrialAny ? `${r.name} industrialises` : `The Industrial Revolution begins in ${r.name}`, r.id); h.industrialAny = true; }
    if (r.industrial) {
      // modern growth: the frontier grows ~1.8%/yr; others converge at an institutional pace
      const g = 0.0152 * h.techGrowth * h.p.ideaRate / Math.LN10;
      const lead = frontier.tech;
      if (r === frontier) r.tech += g * dt; else r.tech += (g + (lead - r.tech) * d.inst * 0.6) * dt;
    } else if (h.industrialAny && r.contacted) {
      // technology transfer from the industrial frontier
      const tauEq = 1760 + (frontier.tech - 2.8) / 0.0066;
      r.tau += Math.max(0, tauEq - r.tau) * Math.min(1, d.inst * 1.5 * dt); r.tech = techAtTau(r.tau);
    }
    r.tech = Math.min(r.tech, h.p.techCeiling);
    // income
    r.income = r.industrial ? 1100 * Math.pow(10, r.tech - 2.8) : 900 + 250 * Math.max(0, r.tech - 1.5);
    // population
    let growth;
    if (!h.industrialAny || (!r.industrial && h.year < 1850)) {
      const rr = (r.farming ? 0.015 : 0.006) * h.birthMult / Math.max(0.3, h.deathMult);
      growth = rr * (1 - r.pop / Math.max(1, r.K));
    } else {
      // demographic transition (same curves as the nation model) + medicine spreading from the frontier
      const y = r.income, med = r.tech + Math.max(0, frontier.tech - r.tech) * Math.max(0, Math.min(1, (h.year - 1900) / 60)); // vaccines & antibiotics spread from ~1920
      const birth = (0.0085 + 0.036 * Math.exp(-y / 11000)) * h.birthMult;
      const death = (0.0068 + 0.006 * Math.exp(-y / 4000) + 0.028 * Math.exp(-Math.max(0, med - 3.1) * 2.2)) * h.deathMult;   // germ theory, vaccines, antibiotics
      growth = birth - death - Math.max(0, r.pop / Math.max(1, r.K) - 1) * 0.05;
    }
    if (r.epidemic) { growth -= r.epidemic * 0.03; r.epidemic = Math.max(0, r.epidemic - dt * 0.012); }
    r.pop = Math.max(0, r.pop * Math.exp(growth * dt));
    if (r.pop < 50 && r.settled && h.year > START_YEAR + 1000) { r.pop = 0; r.settled = false; ev(h, '💀', `Humans vanish from ${r.name}`, r.id); }
    for (const [t, icon, text] of MILESTONES) if (r.tech >= t && !r.flags['m' + t] && t < 4.6 && t !== 2.8) { r.flags['m' + t] = 1; if (!h.flags['m' + t]) { h.flags['m' + t] = 1; ev(h, icon, `${text} — ${r.name}`, r.id); } }
  }
  // migration into empty regions across open links
  for (const [a, b, cond] of LINKS) for (const [from, to] of [[a, b], [b, a]]) {
    const A = h.regions[RIDX[from]], B = h.regions[RIDX[to]];
    if (A.pop > 2000 && !B.settled && cond(h, A, B) && R() < dt / 2000) {
      B.settled = true; B.pop = Math.min(A.pop * 0.05, 2000); B.tau = Math.max(B.tau, A.tau - 500); B.tech = techAtTau(B.tau);
      if (h.contactEra) B.contacted = true;
      ev(h, '👣', `Humans reach ${B.name}` + (to === 'NAM' && h.seaLevel < -50 ? ' across the Bering land bridge' : ''), B.id);
    }
  }
  // colonial migration after contact
  if (h.contactEra) {
    const eur = h.regions[RIDX.EUR];
    for (const id of ['NAM', 'SAM', 'SAH']) { const r = h.regions[RIDX[id]]; if (eur.pop > 1e7 && h.year < 1950) { const m = eur.pop * 0.0006 * dt; r.pop += m; eur.pop -= m; r.settled = true; } }
  }
  // industrial carbon
  const gdp = h.regions.reduce((a, r) => a + r.pop * r.income, 0);
  const intensity = h.industrialAny ? 0.27e-12 * (1 + 1.2 * Math.exp(-(h.year - 1900) / 70)) : 0;   // GtCO2 per $
  h.emissions = gdp * intensity * (h.year > 1700 ? 1 : 0) * Math.min(1, gdp / 5e12);
  h.co2 += (h.emissions / 7.82 - 0.0215 * (h.co2 - 280) * (h.industrialAny ? 1 : 0.02)) * dt;
  h.co2 = Math.max(180, h.co2);
}

// ---------- phase 2: nations ----------
let NATION_DATA = null;
function setNationData(d) { NATION_DATA = d; }
const REF_2025 = { pop: null, income: null }; // filled from the calibrated baseline (see calibrate())
function regionOfCountry(c) {
  for (const r of REGIONS) {
    if (r.not && r.not.includes(c.id)) continue;
    if ((r.ids && r.ids.includes(c.id)) || r.subs.includes(c.sub)) return r.id;
  }
  return null;
}
function startNations(h) {
  const base = h.p.ref || BASELINE_2025;
  const consts = { co2: Math.round(h.co2), birthMult: 1, deathMult: 1, endYear: 2025 + h.p.detailYears };
  const w = Nations.createWorld(NATION_DATA, consts);
  w.solar = 1361 * h.sunlight;
  for (const c of w.countries) {
    const rid = regionOfCountry(c), r = rid && h.regions[RIDX[rid]];
    const b = rid && base[rid];
    if (!r || !b) continue;
    const ps = r.pop / b.pop, ys = r.income / b.income;
    c.pop *= ps; c.pop0 = c.pop;
    const f = Math.max(0.05, Math.min(20, ys));
    c.gdpcap *= f; c.gdpcap0 = c.gdpcap; c.potential = c.gdpcap;
    c.energy *= ps * Math.pow(f, 0.6); c.energy0 = c.energy; c.co2 *= ps * Math.pow(f, 0.6);
    if (r.pop <= 0) c.pop = c.pop0 = 0;
  }
  Nations.recompute(w);
  h.nation = w; h.phase = 'nations';
  ev(h, '🗺️', 'History reaches 2025 — the world splits into 169 nations');
}
function stepNations(h, dt) {
  const w = h.nation;
  w.solar = 1361 * h.sunlight; w.dust = Math.max(w.dust, h.dust); h.dust = 0;
  w.birthMult = h.birthMult; w.deathMult = h.deathMult; w.techGrowth = 0.015 * h.techGrowth * h.p.ideaRate;
  Nations.step(w);
  h.co2 = w.co2; h.warming = w.warming; h.seaLevel = w.seaLevel;
  h.tech2025 = h.tech2025 ?? h.techLevel; h.income2025 = h.income2025 ?? Math.max(1, w.gdp / Math.max(1, w.pop));
  h.techLevel = Math.min(h.p.techCeiling, h.tech2025 + 0.6 * L10(Math.max(1, w.gdp / Math.max(1, w.pop)) / h.income2025));
  for (const e of w.events.splice(0)) h.events.push({ ...e, country: e.country });
  maybeSpace(h, dt);
  extinctionRisk(h, dt);
  if (h.year >= 2025 + h.p.detailYears) toFuture(h);
}

// ---------- phase 3: deep future ----------
function toFuture(h) {
  const w = h.nation;
  h.phase = 'future';
  h.earthPop = w.pop; h.income = w.gdp / Math.max(1, w.pop);
  ev(h, '⏩', 'Nations blur into one global civilisation — simulating the deep future');
}
function stepFuture(h, dt) {
  const env = h.env || {};
  // Earth habitability from the Cosmos (Sun brightening, oceans, destruction) + human climate change
  h.co2 = 280 + (h.co2 - 280) * Math.exp(-dt / 20000);
  const humanWarm = 3 * Math.log2(Math.max(150, h.co2) / 280) * 0.9;
  const cosmicWarm = env.Ts ? env.Ts - 288.6 : 0;
  const orb = Cosmos.orbitalForcing(2025 - h.year);
  h.ice = iceVolume(h.year, h.co2, orb);
  h.warming = humanWarm + cosmicWarm - 6 * h.ice * (cosmicWarm < 5 ? 1 : 0) - Math.min(60, h.dust) * 0.4;
  h.warming = Math.min(h.warming, 80);                                    // beyond this Earth is simply uninhabitable
  h.seaLevel = Math.max(-130, Math.min(70, -125 * h.ice + 8 * Math.max(0, h.warming)));
  h.dust = Math.min(60, h.dust * Math.pow(0.6, Math.min(dt, 50)));
  const habit = env.gone || !env.oceans && env.Ts ? 0 : Math.max(0, Math.min(1, 1 - Math.max(0, h.warming - 4) / 18)) * Math.max(0.2, 1 - Math.max(0, -h.warming - 4) / 10) * Math.max(0.02, 1 - h.dust / 40);
  const K = 9e9 * habit * (h.techLevel > 6 ? 1.5 : 1);
  const r = 0.002 * h.birthMult / Math.max(0.3, h.deathMult);
  h.earthPop = Math.max(0, h.earthPop + (K - h.earthPop) * (1 - Math.exp(-r * dt)) * (K < h.earthPop ? 3 : 1));
  if (habit === 0 && h.earthPop > 0) { h.earthPop = 0; ev(h, env.gone ? '🔥' : '♨️', env.gone ? 'Earth is gone — swallowed by the Sun' : 'Earth becomes uninhabitable'); }
  h.techLevel = Math.min(h.p.techCeiling, h.techLevel + dt * 0.004 * h.techGrowth * h.p.ideaRate * Math.max(0, 1 - h.techLevel / h.p.techCeiling) * (h.earthPop + h.spacePeople > 1e6 ? 1 : 0.1));
  maybeSpace(h, dt);
  extinctionRisk(h, dt);
}

function maybeSpace(h, dt) {
  const L = h.phase === 'regions' ? 0 : h.techLevel;
  for (const [t, icon, text] of MILESTONES) if (t >= 4.6 && L >= t && !h.flags['m' + t]) { h.flags['m' + t] = 1; ev(h, icon, text); }
  if (L >= SPACE_TECH && h.spaceDrive > 0) {
    if (h.colonies < 1 && h.rand() < 1 - Math.exp(-dt * 0.01 * h.spaceDrive)) { h.colonies = 1; h.spacePeople = 1e4; ev(h, '🪐', 'The first self-sufficient colony beyond Earth is founded'); }
    if (h.colonies >= 1) {
      const g = (L >= STAR_TECH ? 2e-4 : 5e-5) * h.spaceDrive;            // colonies multiply; interstellar spreads faster
      h.colonies = Math.min(1e11, h.colonies * Math.exp(g * dt));
      h.spacePeople = Math.min(h.colonies * 1e9, h.spacePeople * Math.exp(Math.min(50, 0.01 * dt)) + h.colonies * 1e3 * dt);
      if (h.colonies > 1e3 && !h.flags.c1e3) { h.flags.c1e3 = 1; ev(h, '✨', 'Humanity spans a thousand star systems'); }
      if (h.colonies > 1e9 && !h.flags.c1e9) { h.flags.c1e9 = 1; ev(h, '🌌', 'Humanity has settled the galaxy'); }
    }
  }
}

function extinctionRisk(h, dt) {
  // Self-inflicted catastrophe while all eggs are in one basket
  const perYear = h.risk / 100 / 100;
  const spread = h.colonies >= 1 ? Math.pow(0.02, Math.min(4, L10(h.colonies + 1) + 1)) : 1;
  if (h.rand() < 1 - Math.exp(-perYear * dt * spread)) {
    const causes = ['nuclear war', 'an engineered pandemic', 'runaway artificial intelligence', 'a technological accident'];
    const c = causes[Math.floor(h.rand() * causes.length)];
    const home = h.phase === 'future' ? h.earthPop : h.popWorld;
    if (home > 1e3 && (!h.lastCat || h.year - h.lastCat > Math.max(500, h.year * 0.001))) { h.lastCat = h.year; ev(h, '☢️', `Global catastrophe: ${c}`); }
    if (h.phase === 'nations') { for (const x of h.nation.countries) x.pop *= 0.002; } else h.earthPop *= 0.002;
    if (h.colonies < 1) h.lastCatastrophe = c;
  }
}

// ---------- cosmic events arriving from the Cosmos ----------
function applyCosmic(h, e) {
  const n = e.count || 1;
  const name = e.type === 'impact' ? `${e.size.toFixed(e.size < 10 ? 1 : 0)} km asteroid` : e.type === 'supervolcano' ? (n > 1 ? `${n} super-eruptions` : 'Super-eruption') : 'Gamma-ray burst';
  let kill = 0;
  if (e.type === 'impact') { if (e.size < 1.5) return; h.dust += Math.min(60, 4 * Math.pow(e.size, 1.6)); kill = Math.min(0.999, 0.01 * Math.pow(e.size, 2)); }
  if (e.type === 'supervolcano') { h.dust += 8 * e.size; kill = 1 - Math.pow(1 - 0.03 * e.size, n); }
  if (e.type === 'gammaRayBurst') { h.dust += 15; kill = 0.3; }
  if (e.size >= 50 && e.type === 'impact') kill = 1;
  h.dust = Math.min(60, h.dust);
  const earthPeople = h.phase === 'regions' ? h.popWorld : h.phase === 'nations' ? h.nation.pop : h.earthPop;
  const loud = h.phase !== 'future' || (kill >= 0.3 && earthPeople > 1e3 && (!h.lastLoud || h.year - h.lastLoud > Math.max(1000, h.year * 0.01)));
  if (loud) { h.lastLoud = h.year; ev(h, e.type === 'impact' ? '☄️' : e.type === 'supervolcano' ? '🌋' : '✴️', `${name} — ${kill >= 1 ? 'Earth is sterilised' : Math.round(kill * 100) + '% of people on Earth die'}`); }
  if (h.phase === 'regions') for (const r of h.regions) r.pop *= 1 - kill;
  else if (h.phase === 'nations') { h.nation.dust = Math.max(h.nation.dust, h.dust); for (const c of h.nation.countries) c.pop *= 1 - kill; }
  else h.earthPop *= 1 - kill;
  if (kill >= 1 && h.colonies < 1) h.lastCatastrophe = name;
}

// ---------- the year loop ----------
function stepSize(h) {
  if (h.phase === 'nations') return 1;
  if (h.phase === 'future') return Math.max(1, Math.min(1e12, (h.year - 2025) * 0.015));
  if (h.year < -12000) return 100;
  if (h.year < 1500) return 10;
  return 1;
}
// Advance one step. `cosmicNow` = how far the Cosmos has got (in calendar years).
// Returns false if Humanity has to wait for the Cosmos.
function step(h, cosmicNow, ruleHook) {
  if (!h.alive) return false;
  const dt = Math.min(stepSize(h), h.phase === 'regions' ? 2025 - h.year : Infinity);
  if (h.year + dt > cosmicNow) return false;                          // the Cosmos hasn't simulated this yet
  h.year += dt; h.steps++;
  ruleHook && ruleHook(h, h.year - dt, h.year);
  // cosmic events up to now
  while (h.cosmicEvents.length && h.cosmicEvents[0].year <= h.year) applyCosmic(h, h.cosmicEvents.shift());
  if (h.phase === 'regions') { stepRegions(h, dt); if (h.year >= 2025) startNations(h); }
  else if (h.phase === 'nations') stepNations(h, dt);
  else stepFuture(h, dt);
  if (h.cosmicEnd && h.year >= h.cosmicEnd.year) { h.earthPop = 0; h.spacePeople = 0; h.colonies = 0; h.endCause = h.cosmicEnd.cause; if (h.nation) for (const c of h.nation.countries) c.pop = 0; }
  if (h.colonies >= 1 && h.cosmicStarsOut && h.year >= h.cosmicStarsOut) { if (h.spacePeople > 0) ev(h, '🕯️', 'The last stars go dark; the last colonies lose their power'); h.spacePeople = 0; h.colonies = 0; h.endCause = h.endCause || 'the stars burned out'; }
  updateWorld(h);
  record(h);
  if (h.people < 2) {
    h.alive = false;
    h.cause = h.endCause || h.lastCatastrophe || (h.phase === 'regions' ? 'a population crash' : 'collapse');
    ev(h, '🪦', `The last human dies (${fmtYear(h.year)}). Cause: ${h.cause}. Humanity lasted ${fmtSpan(h.year - START_YEAR)}.`);
  }
  return true;
}

function updateWorld(h) {
  if (h.phase === 'regions') {
    h.popWorld = h.regions.reduce((a, r) => a + r.pop, 0);
    h.people = h.popWorld;
    h.techLevel = Math.max(...h.regions.map(r => r.tech));
    h.income = h.regions.reduce((a, r) => a + r.pop * r.income, 0) / Math.max(1, h.popWorld);
    h.settledCount = h.regions.filter(r => r.settled).length;
  } else if (h.phase === 'nations') {
    h.popWorld = h.nation.pop; h.people = h.popWorld + h.spacePeople; h.income = h.nation.gdp / Math.max(1, h.nation.pop);
  } else { h.popWorld = h.earthPop; h.people = h.earthPop + h.spacePeople; }
  const L = h.techLevel;
  h.era = ERAS.reduce((a, [t, n]) => L >= t ? n : a, 'Stone Age');
  if (h.phase === 'regions' && !h.industrialAny && h.regions.some(r => r.farming)) h.era = L >= 1.5 ? (L >= 2.05 ? (L >= 2.35 ? 'Age of Exploration' : 'Medieval') : 'Ancient civilisations') : 'Neolithic';
}

function record(h) {
  h.history.push({ year: h.year, pop: h.people, earth: h.popWorld, tech: h.techLevel, warming: h.warming, co2: h.co2, sea: h.seaLevel, ice: h.ice, income: h.income, space: h.spacePeople,
    regions: h.phase === 'regions' ? h.regions.map(r => r.pop) : null });
}

function fmtYear(y) {
  y = Math.round(y);
  if (y < -9999) return Math.round(-y / 1000).toLocaleString('en-US') + ',000 BCE';
  if (y < 1) return (1 - y).toLocaleString('en-US') + ' BCE';
  if (y < 1e5) return y + ' CE';
  if (y < 1e9) return (y / 1e6).toFixed(y < 1e7 ? 2 : 1) + ' million CE';
  if (y < 1e12) return (y / 1e9).toFixed(2) + ' billion CE';
  return '10^' + L10(y).toFixed(1) + ' CE';
}
function fmtSpan(y) {
  if (y < 1e6) return Math.round(y).toLocaleString('en-US') + ' years';
  if (y < 1e9) return (y / 1e6).toFixed(1) + ' million years';
  if (y < 1e12) return (y / 1e9).toFixed(2) + ' billion years';
  return '10^' + L10(y).toFixed(1) + ' years';
}

// Baseline regional totals in 2025 from the calibrated default run (seed 42, no rules).
// Used so the default world lands exactly on real 2025 data; other histories scale from it.
const BASELINE_2025 = {};
function setBaseline(b) { Object.assign(BASELINE_2025, b); }

function setPopRef(a) { POP_REF = a; }
// Rules can set a region's technology directly
function setRegionTech(r, v) {
  v = Math.max(0, v);
  if (v >= 2.8) { if (!r.industrial) { r.industrial = true; r.irYear = r.irYear ?? null; } r.tech = v; return; }
  r.industrial = false; r.tech = v;
  for (let i = 1; i < TECH_TRACK.length; i++) if (v <= TECH_TRACK[i][1]) { const [y0, l0] = TECH_TRACK[i - 1], [y1, l1] = TECH_TRACK[i]; r.tau = y0 + (y1 - y0) * (v - l0) / Math.max(1e-9, l1 - l0); return; }
}
G.Humanity = { setPopRef, setRegionTech, applyCosmic, create, step, CONSTANTS, DEFAULTS, REGIONS, regionOfCountry, setNationData, setBaseline, BASELINE_2025, fmtYear, fmtSpan, START_YEAR, ERAS, ev };
})(typeof window !== 'undefined' ? window : self);


// @@CALIBRATION (generated from the default run — seed 42, no rules)
Humanity.setPopRef([[-297875,100000],[-297775,143314],[-297675,185285],[-297575,216632],[-297475,234948],[-297375,243859],[-297275,247743],[-296875,250278],[-295875,250069],[-294875,249855],[-293875,249722],[-292875,249682],[-291875,249746],[-290875,249926],[-289875,250230],[-288875,250655],[-287875,251189],[-286875,251797],[-285875,252428],[-284875,253020],[-283875,253516],[-282875,253869],[-281875,254053],[-280875,254050],[-279875,253846],[-278875,253420],[-277875,252756],[-276875,251859],[-275875,250779],[-274875,249617],[-273875,248501],[-272875,247549],[-271875,246826],[-270875,246349],[-269875,246108],[-268875,246098],[-267875,246343],[-266875,246878],[-265875,247706],[-264875,248762],[-263875,249897],[-262875,250932],[-261875,251722],[-260875,252205],[-259875,252392],[-258875,252316],[-257875,251990],[-256875,251383],[-255875,250453],[-254875,249199],[-253875,247710],[-252875,246158],[-251875,244742],[-250875,243604],[-249875,242790],[-249075,245469],[-248375,248283],[-247775,250835],[-247175,253501],[-246575,256265],[-245975,259117],[-245375,262039],[-244775,265010],[-244175,268002],[-243575,270985],[-242975,273930],[-242375,276817],[-241775,279637],[-240775,281983],[-239775,282363],[-238775,282787],[-237775,283212],[-236775,283637],[-235775,284064],[-234775,284491],[-233775,284918],[-232775,285346],[-231775,285775],[-230775,286205],[-229775,286635],[-228775,283664],[-227775,282858],[-226775,282901],[-225775,283161],[-224775,283665],[-223775,284498],[-222775,285729],[-221775,287323],[-220775,289095],[-219775,290776],[-218775,292134],[-217775,292949],[-216775,293390],[-215775,293831],[-214775,293867],[-213775,293589],[-212775,292980],[-211775,292004],[-210775,290719],[-209775,289287],[-208775,287922],[-207775,286799],[-206775,285998],[-205775,285516],[-204775,285306],[-203775,285329],[-202775,285572],[-201775,286037],[-200775,286718],[-199775,287575],[-198775,288533],[-197775,289494],[-196775,290367],[-195775,291088],[-194775,291625],[-193775,291972],[-192775,292142],[-191775,292148],[-190775,292003],[-189775,291715],[-188775,291291],[-187775,290735],[-186775,290062],[-185775,289292],[-184775,288458],[-183775,287602],[-182775,286773],[-181775,286017],[-180775,285373],[-179775,284870],[-179375,288276],[-179175,295246],[-179075,301771],[-178975,310387],[-178875,319784],[-178775,327809],[-178675,333092],[-178475,337144],[-177475,337909],[-176475,337967],[-175475,338255],[-174475,338770],[-173475,339484],[-172475,340333],[-171475,341224],[-170475,342050],[-169475,342716],[-168475,343153],[-167475,343330],[-166475,343234],[-165475,342861],[-164475,342209],[-163475,341281],[-162475,340103],[-161475,338737],[-160475,337279],[-159475,335847],[-158475,334551],[-157475,333470],[-156475,332649],[-155475,332104],[-154475,331841],[-153475,331872],[-152475,332205],[-151475,332835],[-150475,333716],[-149475,334749],[-148475,335794],[-147475,336699],[-146475,337346],[-145475,337673],[-144475,337658],[-143475,337297],[-142475,336559],[-141475,335389],[-140475,333740],[-139475,331641],[-138475,329258],[-137475,326874],[-136475,327446],[-135875,331307],[-135375,334796],[-134875,338494],[-134375,342374],[-133875,346405],[-133375,350566],[-132875,354838],[-132375,359209],[-131875,363673],[-131375,368221],[-130875,372843],[-130375,377521],[-129875,382230],[-129375,386939],[-128875,391610],[-128375,396235],[-127375,398466],[-126375,399067],[-125375,399667],[-124375,400268],[-123375,400869],[-122375,401472],[-121375,402075],[-120375,402679],[-119375,403284],[-118375,403890],[-117375,404497],[-116375,405105],[-115675,400635],[-114675,398914],[-113675,398480],[-112675,398608],[-111675,398855],[-110675,399092],[-109675,399578],[-108675,400799],[-107675,403112],[-106675,406367],[-105675,409865],[-104675,412792],[-103675,414511],[-102675,415139],[-101675,415763],[-100675,416253],[-99675,416148],[-98675,415670],[-97675,414613],[-96675,412887],[-95675,410645],[-94675,408242],[-93675,406066],[-92675,404367],[-91675,403210],[-90675,402532],[-89675,402235],[-88675,402250],[-87675,402543],[-86675,403105],[-85675,403919],[-84675,404937],[-83675,406083],[-82675,407263],[-81675,408383],[-80675,409369],[-79675,410172],[-78675,410764],[-77675,411139],[-76675,411296],[-75675,411241],[-74675,410975],[-73675,410499],[-72675,409818],[-71675,408944],[-70675,407909],[-69675,407282],[-68775,411869],[-67975,416138],[-67175,420508],[-66875,425756],[-66675,434118],[-66575,441661],[-66475,451849],[-66375,463601],[-66275,474527],[-66175,484534],[-66075,490942],[-65975,496351],[-65875,502451],[-65775,510550],[-65675,521161],[-65575,533362],[-65475,544792],[-65375,553271],[-65175,561408],[-64675,567227],[-63975,573361],[-63275,579642],[-62575,586100],[-61875,592743],[-61275,600589],[-61075,607032],[-60875,622257],[-60775,636220],[-60675,655471],[-60575,678327],[-60475,700329],[-60375,716991],[-60275,727232],[-60075,736070],[-59575,743978],[-58975,752564],[-58375,763345],[-58075,777179],[-57975,786906],[-57875,801261],[-57775,820782],[-57675,843723],[-57575,865664],[-57475,882289],[-57375,892668],[-57175,902237],[-56675,912392],[-56075,923063],[-55475,933711],[-54875,944329],[-54275,954901],[-53675,965412],[-53075,975849],[-52475,986204],[-51875,996470],[-51275,1006643],[-50575,1018387],[-49875,1029996],[-49175,1041469],[-48675,1053357],[-48475,1064519],[-48275,1087840],[-48175,1105187],[-48075,1124301],[-47975,1142718],[-47875,1160166],[-47775,1179090],[-47675,1202240],[-47575,1229805],[-47475,1257947],[-47375,1280952],[-47275,1296037],[-47075,1309464],[-46375,1323768],[-45575,1337303],[-44675,1351737],[-43675,1358590],[-42675,1365644],[-41675,1373551],[-40675,1382627],[-39675,1393148],[-38675,1405368],[-37675,1419528],[-36775,1434067],[-35875,1450287],[-35075,1465912],[-34275,1482291],[-33475,1498899],[-32675,1515149],[-31875,1530511],[-30975,1546277],[-29975,1561629],[-28975,1574579],[-27975,1584870],[-26975,1591874],[-25975,1594782],[-24975,1593329],[-23975,1588629],[-22975,1583332],[-21975,1580558],[-20975,1582277],[-19975,1590062],[-18975,1602787],[-18175,1619072],[-17875,1640182],[-17575,1662537],[-17275,1685372],[-16975,1708658],[-16675,1732414],[-16375,1756656],[-16175,1775091],[-15975,1796316],[-15775,1828008],[-15675,1852865],[-15575,1888113],[-15475,1937361],[-15375,2001347],[-15275,2073945],[-15175,2142449],[-15075,2196052],[-14975,2233298],[-14875,2259181],[-14675,2295863],[-14475,2326604],[-14275,2359851],[-14075,2397475],[-13875,2452721],[-13775,2495334],[-13675,2554822],[-13575,2635030],[-13475,2732677],[-13375,2833076],[-13275,2916874],[-13175,2975068],[-13075,3012359],[-12875,3056991],[-12675,3089557],[-12375,3134419],[-12075,3177927],[-11975,3192218],[-11945,3208011],[-11915,3210666],[-11885,3213581],[-11855,3216712],[-11825,3220021],[-11795,3223476],[-11765,3227051],[-11735,3230727],[-11705,3234483],[-11675,3238319],[-11645,3242398],[-11615,3246752],[-11585,3251336],[-11555,3256110],[-11525,3261043],[-11495,3266107],[-11465,3271287],[-11435,3276605],[-11405,3282045],[-11375,3287586],[-11345,3293212],[-11315,3298907],[-11285,3304662],[-11255,3310464],[-11225,3316308],[-11195,3322185],[-11165,3328091],[-11135,3334020],[-11105,3339969],[-11075,3345935],[-11045,3351915],[-11015,3357907],[-10985,3363909],[-10955,3369920],[-10925,3375939],[-10895,3381964],[-10865,3387994],[-10835,3394030],[-10805,3400071],[-10775,3406116],[-10745,3412164],[-10715,3418217],[-10685,3424273],[-10655,3430332],[-10625,3436395],[-10595,3442461],[-10565,3448530],[-10535,3454603],[-10505,3460679],[-10475,3466758],[-10445,3472841],[-10415,3478927],[-10385,3485017],[-10355,3491111],[-10325,3497208],[-10295,3503309],[-10265,3509414],[-10235,3515523],[-10205,3521636],[-10175,3527754],[-10145,3533876],[-10115,3540002],[-10085,3545759],[-10055,3551031],[-10025,3555898],[-9995,3560428],[-9965,3564676],[-9935,3568691],[-9905,3572510],[-9875,3576167],[-9845,3579689],[-9815,3583099],[-9785,3586416],[-9755,3589656],[-9725,3592832],[-9695,3595954],[-9665,3599249],[-9635,3602864],[-9605,3606353],[-9575,3609738],[-9545,3613035],[-9515,3616260],[-9485,3619426],[-9455,3622975],[-9425,3627280],[-9395,3657692],[-9375,3723434],[-9365,3763042],[-9355,3807792],[-9345,3858197],[-9335,3914766],[-9325,3977992],[-9315,4048329],[-9305,4126166],[-9295,4211793],[-9285,4305370],[-9275,4406894],[-9265,4516164],[-9255,4632756],[-9245,4756006],[-9235,4885008],[-9225,5018625],[-9215,5155524],[-9205,5294221],[-9195,5433145],[-9185,5570713],[-9175,5705399],[-9165,5835810],[-9155,5960738],[-9145,6079202],[-9135,6190472],[-9125,6294071],[-9115,6389765],[-9105,6477533],[-9095,6557536],[-9085,6630081],[-9065,6754522],[-9045,6854857],[-9025,6935395],[-8995,7027818],[-8965,7096061],[-8935,7148439],[-8905,7190653],[-8875,7226460],[-8845,7258280],[-8815,7287646],[-8785,7315524],[-8755,7342516],[-8725,7368997],[-8695,7395200],[-8665,7421270],[-8635,7447295],[-8605,7473332],[-8575,7499415],[-8545,7525564],[-8515,7551793],[-8485,7578109],[-8455,7604518],[-8425,7631024],[-8395,7657627],[-8365,7685482],[-8355,7825454],[-8345,7980889],[-8335,8152707],[-8325,8341631],[-8315,8548115],[-8305,8772265],[-8295,9013764],[-8285,9271812],[-8275,9545075],[-8265,9831677],[-8255,10129209],[-8245,10434796],[-8235,10745192],[-8225,11056914],[-8215,11366405],[-8205,11670196],[-8195,11965070],[-8185,12248199],[-8175,12517250],[-8165,12770444],[-8155,13006573],[-8145,13224984],[-8135,13425525],[-8125,13608476],[-8115,13774461],[-8105,13924369],[-8085,14180331],[-8065,14385873],[-8045,14550626],[-8015,14740039],[-7985,14880855],[-7955,14990129],[-7925,15079392],[-7895,15156175],[-7865,15225294],[-7835,15289791],[-7805,15351569],[-7775,15412091],[-7745,15555827],[-7715,15712532],[-7685,15873943],[-7655,16029755],[-7625,16171652],[-7595,16295922],[-7565,16403234],[-7535,16496710],[-7505,16580060],[-7475,16783878],[-7455,16999008],[-7435,17263031],[-7415,17588140],[-7405,17777553],[-7395,17986908],[-7385,18217585],[-7375,18470744],[-7365,18747237],[-7355,19047505],[-7345,19371475],[-7335,19718469],[-7325,20087123],[-7315,20475348],[-7305,20880324],[-7295,21298550],[-7285,21725945],[-7275,22158004],[-7265,22589991],[-7255,23017158],[-7245,23434973],[-7235,23839317],[-7225,24226656],[-7215,24594154],[-7205,24939733],[-7195,25262073],[-7185,25560569],[-7175,25835251],[-7155,26344069],[-7135,26810260],[-7115,27226901],[-7095,27612906],[-7075,27987222],[-7055,28367639],[-7035,28769765],[-7015,29205825],[-6995,29683148],[-6975,30202572],[-6955,30757329],[-6935,31333234],[-6915,31910723],[-6895,32468521],[-6875,32987834],[-6855,33455567],[-6835,33865610],[-6815,34218197],[-6785,34650511],[-6755,34989596],[-6725,35261461],[-6695,35487724],[-6665,35684306],[-6635,35862150],[-6605,36028471],[-6575,36187908],[-6545,36343398],[-6515,36496781],[-6485,36649205],[-6455,36801382],[-6425,36953752],[-6395,37106585],[-6365,37260049],[-6335,37414245],[-6305,37569235],[-6275,37725056],[-6245,37881729],[-6215,38039268],[-6185,38197678],[-6155,38356963],[-6125,38517124],[-6095,38678162],[-6065,38840076],[-6035,39002865],[-6005,39166528],[-5975,39464510],[-5945,39915731],[-5915,40514474],[-5895,41025816],[-5875,41651896],[-5855,42415339],[-5845,42855456],[-5835,43368800],[-5825,43931478],[-5815,44671630],[-5805,45479583],[-5795,46356752],[-5785,47303411],[-5775,48318556],[-5765,49399830],[-5755,50543533],[-5745,51744704],[-5735,52997299],[-5725,54294437],[-5715,55628684],[-5705,56992370],[-5695,58377881],[-5685,59777919],[-5675,61185705],[-5665,62595107],[-5655,64000715],[-5645,65397828],[-5635,66782402],[-5625,68150934],[-5615,69500314],[-5605,70827646],[-5595,72130073],[-5585,73404607],[-5575,74648012],[-5565,75856751],[-5555,77027000],[-5545,78154759],[-5535,79236021],[-5525,80266994],[-5515,81244340],[-5505,82165393],[-5495,83028334],[-5475,84577405],[-5455,85896169],[-5435,87002497],[-5415,87922953],[-5385,89021200],[-5355,90096984],[-5325,91212935],[-5295,92336784],[-5265,93485910],[-5235,94632570],[-5205,95722552],[-5175,96705419],[-5145,97557043],[-5115,98282222],[-5085,98903282],[-5055,99447241],[-5025,99938092],[-4995,100394180],[-4965,100828396],[-4935,101249356],[-4905,101662647],[-4875,102071826],[-4845,102479133],[-4815,102885971],[-4785,103293214],[-4755,103701406],[-4725,104110887],[-4695,104521870],[-4665,104934488],[-4635,105348827],[-4605,105764941],[-4575,106182868],[-4545,106602631],[-4515,107024259],[-4485,107447795],[-4455,107873285],[-4425,108300782],[-4395,108730349],[-4365,109162030],[-4335,109595855],[-4305,110031845],[-4275,110470012],[-4245,110910370],[-4215,111352926],[-4185,111797688],[-4155,112244664],[-4125,112693859],[-4095,113145280],[-4065,113598933],[-4035,114054823],[-4005,114512957],[-3975,114973341],[-3945,115435981],[-3915,115900881],[-3885,116368050],[-3855,116837492],[-3825,117309213],[-3795,117783221],[-3765,118259521],[-3735,118738119],[-3705,119219022],[-3675,119702237],[-3645,120187769],[-3615,120675625],[-3585,121165812],[-3555,121658336],[-3525,122153205],[-3495,122650425],[-3465,123150002],[-3435,123651944],[-3405,124156257],[-3375,124662950],[-3345,125172028],[-3315,125683499],[-3285,126197370],[-3255,126713648],[-3225,127234452],[-3195,127755935],[-3165,128292832],[-3135,128877086],[-3105,129494790],[-3075,130135009],[-3045,130790984],[-3015,131458519],[-2985,132135004],[-2955,132819509],[-2925,133542260],[-2895,134302995],[-2865,135101292],[-2835,135944211],[-2805,136817656],[-2775,137712948],[-2745,138627084],[-2715,139589525],[-2685,140595213],[-2655,141633386],[-2625,142696164],[-2595,143783379],[-2565,144902712],[-2535,146046504],[-2505,147209442],[-2475,148388274],[-2445,149581017],[-2415,150797238],[-2385,152048793],[-2355,153326725],[-2345,138243611],[-2335,140339376],[-2325,142316977],[-2315,144172161],[-2305,145904082],[-2295,147514792],[-2285,149008669],[-2265,151671646],[-2245,153953733],[-2225,155921582],[-2205,157638766],[-2175,159864067],[-2145,161797697],[-2115,163544990],[-2085,165177013],[-2055,166740436],[-2025,168265441],[-1995,169773197],[-1965,171284243],[-1935,172803648],[-1905,174333724],[-1875,175875997],[-1845,177431481],[-1815,179000868],[-1785,180584643],[-1755,182183159],[-1725,183796692],[-1695,185425462],[-1665,187069664],[-1635,188729468],[-1605,190405037],[-1575,192096525],[-1545,193804084],[-1515,195527863],[-1485,197268011],[-1455,199024679],[-1425,200798017],[-1395,202588176],[-1365,204395310],[-1335,206219573],[-1305,208061121],[-1275,209920113],[-1245,211796739],[-1215,213691218],[-1185,215603827],[-1155,217540819],[-1125,219505571],[-1095,221495196],[-1065,223507952],[-1035,225542818],[-1005,227599225],[-975,229676886],[-945,231775691],[-915,233899604],[-895,217117451],[-885,219944118],[-875,222585238],[-865,225045132],[-855,227331343],[-835,231423093],[-815,234953561],[-795,238022813],[-775,240725271],[-745,244267601],[-715,247385836],[-685,250234621],[-655,181517995],[-645,189244185],[-635,196619506],[-625,203597286],[-615,210145294],[-605,216245270],[-595,221891581],[-585,227089546],[-575,231853495],[-565,236204832],[-555,240169421],[-545,243776153],[-535,247055432],[-525,250037960],[-515,252753798],[-495,257499225],[-475,261502574],[-455,264937254],[-435,267942331],[-405,271876052],[-375,275350100],[-345,278540464],[-315,281560933],[-285,284484296],[-255,287356833],[-225,290207878],[-195,293058702],[-165,295923693],[-135,298808510],[-105,301716815],[-75,304651020],[-45,307612748],[-15,310603126],[15,313622975],[45,316672922],[75,319753473],[105,322865061],[135,326008072],[165,329182866],[195,332389787],[225,335629169],[255,338901342],[285,342206635],[315,345545376],[345,348917896],[375,352324527],[405,355762171],[435,359210938],[465,362675731],[495,366164154],[525,369680475],[555,373226416],[585,376803299],[615,380434070],[645,384108583],[675,387779928],[705,391451840],[735,395133782],[765,398820368],[795,402537846],[825,406294358],[835,349241604],[845,356405237],[855,363215533],[865,369641935],[875,375666507],[885,381282907],[895,386494857],[905,391314341],[915,395759721],[925,399853923],[945,407093755],[965,413252540],[985,418543240],[1005,423155378],[1035,429258452],[1065,435019038],[1095,440611693],[1125,446130891],[1155,451592667],[1185,457034747],[1215,462518883],[1245,468201760],[1275,474076569],[1305,480116850],[1335,486307344],[1365,492639491],[1395,499108879],[1425,505713732],[1455,512450650],[1475,501906704],[1485,495521375],[1510,498432280],[1518,503488333],[1524,508582179],[1530,514473613],[1535,519935603],[1540,525862165],[1545,532223293],[1549,537607597],[1553,543241828],[1557,549115642],[1561,555219785],[1565,561545967],[1569,568086750],[1573,574835445],[1577,581786040],[1581,588933118],[1585,596271802],[1589,603797698],[1593,611506844],[1597,619395676],[1601,627460984],[1605,635699882],[1609,644109783],[1613,652688366],[1617,661433560],[1620,668100676],[1623,674859645],[1626,681708963],[1629,688647916],[1632,695675969],[1635,702792934],[1638,709999132],[1641,717296329],[1644,724684328],[1647,732162771],[1650,739731344],[1653,747389773],[1656,755137824],[1659,762975300],[1662,770902039],[1665,778917911],[1668,787022821],[1671,795216702],[1674,803499520],[1677,811871267],[1680,820331961],[1683,828881650],[1686,837520404],[1689,846248319],[1692,855065514],[1695,863972131],[1698,872968334],[1701,882054310],[1704,891230264],[1707,900496423],[1710,909853035],[1713,919300366],[1716,928838699],[1719,938468339],[1722,948189606],[1725,958002841],[1728,967908399],[1731,977906654],[1734,987997996],[1737,998191616],[1740,1008492878],[1743,1018902066],[1746,1029419500],[1749,1040045532],[1752,1050780545],[1755,1061624951],[1758,1072579193],[1761,1083643739],[1768,1096445164],[1773,1108376220],[1778,1121988360],[1782,1133757369],[1786,1146134829],[1790,1159084623],[1794,1172874056],[1798,1187378669],[1802,1202471561],[1806,1218055341],[1809,1230567649],[1812,1244299426],[1815,1259179241],[1818,1275220689],[1821,1292447340],[1824,1310810563],[1827,1329046188],[1830,1345769963],[1833,1363564913],[1836,1382283923],[1839,1401926366],[1842,1422507283],[1845,1444020188],[1846,1425508003],[1848,1440745638],[1850,1456490311],[1854,1475968447],[1857,1492081684],[1860,1509387793],[1863,1527839595],[1866,1547378009],[1869,1567938323],[1872,1589513720],[1875,1611935017],[1878,1635137511],[1881,1659054842],[1884,1683617951],[1887,1708754428],[1890,1734388023],[1893,1760438341],[1896,1786820753],[1899,1813446485],[1902,1840712571],[1904,1860158669],[1906,1880209017],[1908,1900726700],[1910,1921644496],[1912,1942901025],[1914,1964720370],[1916,1988229126],[1918,2013368877],[1920,2040060887],[1922,2069316597],[1924,2101859955],[1926,2137980442],[1928,2178198828],[1930,2222690016],[1931,2246521151],[1932,2271370401],[1933,2297222815],[1934,2324066351],[1935,2351891607],[1936,2380691587],[1937,2410461488],[1938,2441198525],[1939,2472901764],[1940,2505571985],[1941,2539211558],[1942,2573824327],[1943,2609415520],[1944,2645991655],[1945,2683558303],[1946,2722210423],[1947,2761868498],[1948,2802540118],[1949,2844233865],[1950,2886959246],[1951,2930726630],[1952,2975538943],[1953,3021407529],[1954,3068344446],[1955,3116362423],[1956,3165474819],[1957,3215695583],[1958,3267039222],[1959,3319520769],[1960,3373155751],[1961,3427960160],[1962,3483711945],[1963,3540427790],[1964,3598124524],[1965,3656819115],[1966,3716528666],[1967,3777270406],[1968,3839061687],[1969,3901919980],[1970,3965862869],[1971,4030908048],[1972,4097073318],[1973,4164376585],[1974,4232835854],[1975,4302469234],[1976,4373294932],[1977,4445331255],[1978,4518596610],[1979,4593109508],[1980,4668888564],[1981,4745952502],[1982,4824320156],[1983,4904010481],[1984,4985042553],[1985,5067435582],[1986,5151208914],[1987,5236382046],[1988,5322974929],[1989,5411065954],[1990,5500599000],[1991,5591592075],[1992,5684063226],[1993,5778030535],[1994,5873512129],[1995,5970526183],[1996,6069090926],[1997,6169224643],[1998,6270945685],[1999,6374272472],[2000,6479223501],[2001,6585817350],[2002,6694072685],[2003,6804008266],[2004,6915643069],[2005,7029198865],[2006,7144453361],[2007,7261420852],[2008,7380115385],[2009,7500550741],[2010,7622740422],[2011,7746697625],[2012,7872435231],[2013,7999965779],[2014,8129301443],[2015,8260454017],[2016,8393434882],[2017,8528254988],[2018,8664924825],[2019,8803454397],[2020,8943853197],[2021,9086130176],[2022,9230293715],[2023,9376351596],[2024,9524310974],[2025,9674178344]]);
Humanity.setBaseline({"AFR":{"pop":1981669686,"income":1813},"MEA":{"pop":551967165,"income":26961},"EUR":{"pop":727734995,"income":62726},"CAS":{"pop":108632141,"income":10616},"SAS":{"pop":2620992936,"income":6672},"EAS":{"pop":1432622397,"income":20816},"SEA":{"pop":904932582,"income":10258},"SAH":{"pop":47361001,"income":62726},"PAC":{"pop":18299004,"income":57084},"NAM":{"pop":513700957,"income":62049},"SAM":{"pop":922850587,"income":3248}});
