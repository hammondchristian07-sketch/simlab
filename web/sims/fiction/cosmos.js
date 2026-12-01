// COSMOS — the main simulation, from the Planck epoch to the end of the universe.
//
// Physics (simplified, but real equations and real numbers):
//   • Expansion: Friedmann equation for ΛCDM (radiation, matter, curvature, dark energy with
//     equation of state w), integrated in ln(a) so it survives 10^100 years. Big Crunch and
//     Big Rip emerge if you change the constants.
//   • Star formation: Madau & Dickinson (2014) cosmic star-formation history, extrapolated into
//     the future with gas depletion; stellar populations age and fade (IMF-weighted lifetimes).
//   • Sun: luminosity/radius/mass-loss track from standard solar models (Sackmann 1993),
//     scaled by solar mass; Earth's orbit widens as the Sun loses mass; engulfment check.
//   • Earth: energy balance with the carbonate–silicate thermostat (Walker 1981, Caldeira &
//     Kasting 1992): explains the faint young Sun, CO2 decline, end of plants, loss of oceans.
//   • Life: evolution advances only while Earth is habitable; real milestones as the baseline.
//   • Far future: last stars, proton decay, Hawking evaporation, heat death (Adams & Laughlin).
(function (G) {
'use strict';

const YR = 3.15576e7;                 // seconds per year
const T_NOW = 13.787e9;               // age of the universe today (Planck 2018)
const H0_UNIT = 1 / 3.0857e19 * YR;   // (km/s/Mpc) → 1/yr
const L10 = Math.log10;
const fmtTemp = K => K >= 1e6 ? (K / 1e9 >= 0.995 ? (K / 1e9).toPrecision(2) + ' billion' : (K / 1e6).toPrecision(2) + ' million') + ' K' : Math.round(K).toLocaleString('en-US') + ' K';

// ---------- seeded RNG ----------
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- editable constants ----------
const CONSTANTS = [
  ['H0', 'Hubble constant', 67.7, 20, 150, 0.1, 'km/s/Mpc', 'Universe', 'How fast the universe expands today'],
  ['omegaM', 'Matter density', 0.31, 0.01, 3, 0.01, 'Ωm', 'Universe', 'Dark + normal matter. Above ~1 with no dark energy the universe recollapses'],
  ['omegaL', 'Dark energy', 0.65, -1, 5, 0.01, 'ΩΛ', 'Universe', 'Negative → Big Crunch. Much larger → galaxies never form'],
  ['w', 'Dark energy type (w)', -1, -2, -0.4, 0.01, 'w', 'Universe', 'Below −1 = phantom energy → Big Rip'],
  ['manaShare', 'Mana at the Big Bang', 0.1, 0, 0.9, 0.01, 'share', 'Mana', 'Share of the Big Bang\'s primordial energy that is mana (the rest is light and other radiation)'],
  ['manaFreeze', 'Mana freeze-out', 4, 1, 9, 0.1, 'log₁₀ K', 'Mana', 'Temperature at which mana slows down and starts to clump like matter. Hotter (earlier) = far more mana today; too much and the universe races through its star-forming age before worlds like Veyra can form'],
  ['manaType', 'Mana type (w)', 0, -2, 0.33, 0.01, 'w', 'Mana', 'How mana behaves after freeze-out. 0 = clumps like matter into galaxies and worlds · −1 = a smooth field like dark energy · below −1 = tears the universe apart'],
  ['starEfficiency', 'Star formation', 1, 0, 5, 0.05, '×', 'Universe', ''],
  ['protonLife', 'Proton lifetime', 37, 33, 60, 1, 'log₁₀ yr', 'Universe', '60 = effectively stable'],
  ['sunMass', 'Star mass', 0.85, 0.5, 3, 0.01, 'M☉', 'Star system', 'Heavier stars are brighter and die much sooner'],
  ['earthOrbit', 'Planet orbit', 0.75, 0.4, 2, 0.01, 'AU', 'Star system', ''],
  ['starBirth', 'When the star forms', 8.4, 1, 20, 0.1, 'billion yr', 'Star system', 'Only used if the gods never forge the world: the Great God of Light lights it when the forging is done'],
  ['outgassing', 'Volcanic CO₂', 1, 0, 5, 0.05, '×', 'Star system', 'Feeds the long-term climate thermostat'],
  ['impactRate', 'Asteroid & disaster rate', 1, 0, 20, 0.1, '×', 'Star system', ''],
  ['evolutionSpeed', 'Evolution speed', 1, 0.2, 5, 0.05, '×', 'Star system', 'How fast life complexifies while the planet is habitable'],
  ['seed', 'World seed', 7, 1, 999, 1, '', 'Run', 'Shapes the continents and the luck of history. Same seed + same rules = same story'],
];
const DEFAULTS = Object.fromEntries(CONSTANTS.map(c => [c[0], c[2]]));
DEFAULTS.seed = 7;

// ---------- Sun model (ages in Gyr for 1 M☉; L in L☉, R in R☉, M in M☉) ----------
const SUN_TRACK = [ // age, L, R, mass, phase
  [0, 0.70, 0.89, 1.00, 'main'], [1, 0.76, 0.91, 1, 'main'], [2, 0.81, 0.93, 1, 'main'], [3, 0.87, 0.95, 1, 'main'],
  [4.57, 1.00, 1.00, 1, 'main'], [6, 1.13, 1.06, 1, 'main'], [8, 1.37, 1.19, 1, 'main'], [9, 1.55, 1.27, 1, 'main'],
  [10, 1.80, 1.37, 1, 'main'], [10.9, 2.20, 1.60, 0.995, 'subgiant'], [11.6, 2.70, 2.30, 0.99, 'subgiant'],
  [12.0, 34, 20, 0.95, 'red giant'], [12.1, 400, 90, 0.85, 'red giant'], [12.167, 2700, 256, 0.725, 'red giant'],
  [12.168, 44, 10, 0.725, 'helium burning'], [12.28, 50, 11, 0.72, 'helium burning'], [12.31, 900, 70, 0.68, 'asymptotic giant'],
  [12.33, 5200, 180, 0.6, 'asymptotic giant'], [12.3305, 3000, 0.1, 0.54, 'planetary nebula'], [12.335, 100, 0.012, 0.54, 'white dwarf'],
  [12.4, 1, 0.012, 0.54, 'white dwarf'], [13.5, 0.01, 0.012, 0.54, 'white dwarf'], [20, 3e-4, 0.012, 0.54, 'white dwarf'],
  [1000, 1e-5, 0.012, 0.54, 'white dwarf'], [1e6, 1e-9, 0.012, 0.54, 'black dwarf'],
];
function sunState(ageYr, mass) {
  const s = Math.pow(mass, -2.5), u = ageYr / 1e9 / s; // stretch time by lifetime scaling
  let i = 1; while (i < SUN_TRACK.length - 1 && SUN_TRACK[i][0] < u) i++;
  const a = SUN_TRACK[i - 1], b = SUN_TRACK[i];
  const f = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])));
  const lg = (x, y) => Math.pow(10, L10(x) + (L10(y) - L10(x)) * f);
  const main = a[4] === 'main' || a[4] === 'subgiant';
  return { L: lg(a[1], b[1]) * (main ? Math.pow(mass, 3.5) : mass), R: lg(a[2], b[2]) * Math.pow(mass, main ? 0.8 : 1),
           M: (a[3] + (b[3] - a[3]) * f) * mass, phase: u > SUN_TRACK[SUN_TRACK.length - 1][0] ? 'black dwarf' : (f > 0.5 ? b[4] : a[4]) };
}

// ---------- Earth history schedule (Earth age in Gyr; baseline real dates) ----------
const EARTH_AGE_NOW = 4.54;
const ga = gya => EARTH_AGE_NOW - gya;       // Gya → Earth age
const SNOWBALLS = [[ga(2.33), ga(2.22), 'The first great glaciation'], [ga(0.717), ga(0.660), 'Snowball world: ice reaches the equator'], [ga(0.650), ga(0.635), 'A second snowball age']];
const EXTINCTIONS = [ // Earth age, loss fraction, name
  [ga(0.445), 0.57, 'An ice age triggers a mass extinction'], [ga(0.372), 0.5, 'The oceans lose their oxygen — mass extinction'],
  [ga(0.252), 0.83, 'The Great Dying: volcanic floods poison the world'], [ga(0.201), 0.5, 'A continent splits apart — mass extinction'],
  [ga(0.066), 0.6, 'An asteroid ends the age of great reptiles'],
];
const LIFE_ORIGIN = ga(3.9);
// Evolution milestones: [Gya in real history, name, oxygen %PAL after, biodiversity level]
const STAGES = [
  [3.9, 'First life (single cells)', 1e-5, 0.001], [3.4, 'Photosynthesis', 1e-5, 0.002], [2.4, 'Great Oxidation Event', 0.02, 0.003],
  [1.85, 'Complex cells (eukaryotes)', 0.03, 0.005], [1.2, 'Sexual reproduction', 0.05, 0.01], [0.8, 'Multicellular life', 0.1, 0.02],
  [0.575, 'Ediacaran animals', 0.5, 0.05], [0.539, 'Cambrian explosion', 0.6, 0.2], [0.47, 'Plants colonise land', 0.7, 0.3],
  [0.385, 'First forests', 1.0, 0.35], [0.375, 'Animals walk on land', 1.0, 0.4], [0.312, 'Reptiles', 1.1, 0.45],
  [0.233, 'Age of great reptiles', 1.0, 0.5], [0.225, 'First warm-blooded animals', 1.0, 0.52], [0.15, 'Flying animals', 1.0, 0.6], [0.13, 'Flowering plants', 1.0, 0.7],
  [0.055, 'Clever tree-dwellers', 1.0, 0.85], [0.007, 'Upright ancestors', 1.0, 0.95], [0.0028, 'First tool-makers', 1.0, 0.98],
  [0.0003, 'The first people', 1.0, 1.0],
];
// Baseline "habitable time" needed after life began, excluding snowball periods
function snowTimeBefore(age) { return SNOWBALLS.reduce((s, [a, b]) => s + Math.max(0, Math.min(age, b) - a), 0); }
const STAGE_EVO = STAGES.map(([g]) => (ga(g) - LIFE_ORIGIN - snowTimeBefore(ga(g))) * 1e9);

// ---------- Earth surface climate: carbonate-silicate thermostat ----------
function earthClimate(Lsun, rAU, ageGyr, outgas, plants, albedoExtra) {
  // Absorbed sunlight relative to today's Earth
  const x = Lsun / (rAU * rAU) * (0.70 - albedoExtra) / 0.70 - 1;
  // Warming from extra sunlight incl. water-vapour feedback (steepens toward the moist greenhouse)
  const f = x <= 0.06 ? 116 * x : 6.96 * Math.pow(x / 0.06, 3.26);
  // Volcanic outgassing: higher on the young Earth, slowly declining (1 = today)
  const V = outgas * (1 + 2.5 * Math.exp(-ageGyr / 1.2)) * Math.max(0.15, 1 - ageGyr / 14) / 0.7122;
  const bio = plants ? 1 : 0.35, Tw = 13.7;
  // Weathering balance: bio·exp((T−288)/Tw)·(C/280)^0.5 = V  with  T = 288 + f + 4.3·ln(C/280)
  let y = (Tw * Math.log(Math.max(1e-6, V) / bio) - f) / (4.3 + 0.5 * Tw);
  y = Math.max(Math.log(10 / 280), Math.min(Math.log(3e6 / 280), y));       // CO2 between 10 ppm and 3 bar
  let T = 288 + f + 4.3 * y;
  if (T > 335) T = Math.min(900, T + (T - 335) * 2.5);                        // runaway greenhouse (Venus ≈ 740 K)
  return { T, co2: 280 * Math.exp(y) };
}

// ---------- universe state ----------
function create(constants, cosmosRules) {
  const p = { ...DEFAULTS, ...constants };
  const names = p.names || {};
  const R = rng(p.seed | 0);
  const H0 = p.H0 * H0_UNIT, oR = 9.1e-5;
  const c = {
    p, rand: R, H0, oR, oM: +p.omegaM, oL: +p.omegaL, w: +p.w,
    t: 1e-43 / YR, sign: 1, ended: null, starEff: +p.starEfficiency,
    sunMass: +p.sunMass, earthOrbit0: +p.earthOrbit, outgassing: +p.outgassing, impactRate: +p.impactRate, evoSpeed: +p.evolutionSpeed,
    sunBoost: 1, albedo: 0, protonLife: Math.pow(10, p.protonLife), biodiversityMult: 1,
    stellarFormed: 0, buckets: [], aliveMass: 0, lumDensity: 0, starsVisible: 0,
    sun: null, earth: null, events: [], milestones: [], flags: {}, history: [], tick: 0,
    pendingImpacts: [], humanity: null, envOut: [], evtOut: [],
    names: { star: 'the star', planet: 'the planet', moon: 'the moon', galaxy: 'the galaxy', neighbour: 'a neighbouring galaxy', species: 'people', ...names },
    starBirth: p.starBirth * 1e9, mergeAt: p.starBirth * 1e9 + 9.1e9,
  };
  c.lna = 0.5 * Math.log(2 * H0 * Math.sqrt(oR) * c.t);          // radiation-era start
  // MANA — a primary energy of the Big Bang. While the universe is hotter than its freeze-out
  // temperature it streams at light speed and dilutes like radiation (∝ a⁻⁴); once the universe
  // cools below it, mana slows down (like neutrinos gaining mass) and then dilutes as a^-3(1+w).
  const share = Math.min(0.95, Math.max(0, +p.manaShare));
  c.wm = +p.manaType; c.xf = Math.log(2.725 / Math.pow(10, +p.manaFreeze));
  c.oMr = share / (1 - share) * oR;                               // relative to radiation while hot
  c.lnMana = share > 0 ? Math.log(c.oMr) - 4 * c.lna : -Infinity; // ln of mana density (in units of today's critical density)
  c.lnRatio = share > 0 && c.oM > 0 ? c.lnMana - Math.log(c.oM) + 3 * c.lna : -Infinity; // ln(mana / matter), tracked on its own so it stays exact
  c.oMana = share > 0 ? c.oMr * Math.exp(-4 * Math.min(0, c.xf)) * Math.exp(3 * (1 + c.wm) * Math.min(0, c.xf)) : 0; // today, if nothing changes
  // Inflation sets the geometry before mana freezes out, so mana adds energy without bending space:
  // curvature is fixed by the other settings plus the mana a default universe would hold.
  const xf0 = Math.log(2.725 / 1e4);
  c.oK = 1 - c.oM - c.oL - oR - (share > 0 ? c.oMr * Math.exp(-xf0) : 0);
  // Can galaxies form? Clumping mana adds its gravity to matter's. Compared with the default universe.
  c.manaClump = Math.max(0, Math.min(1, (c.wm + 1 / 3) / (1 / 3)));
  const oMe = c.oM + c.oMana * c.manaClump, ref = 0.31 + 0.0371;
  const oDE = c.oL + (c.wm < -1 / 3 ? c.oMana : 0);                // a smooth mana field pushes like dark energy
  const aLeq = oDE > 0 ? Math.pow(oMe / oDE, 1 / 3) : 10, s = aLeq / Math.pow(ref / 0.65, 1 / 3);
  c.galaxyFactor = Math.max(0, Math.min(1, (L10(Math.min(1, s)) + 2.5) / 2.5)) * Math.min(3, oMe / ref) * c.starEff;
  c.manaRef = 0.0371 / 0.31;                                      // mana per unit of matter in the default universe
  derive(c);
  record(c);
  return c;
}

const manaW = (c, x) => x < c.xf ? 1 / 3 : c.wm;
// mana density at ln a = x, extrapolated from the tracked value at the current c.lna
function manaAt(c, x) {
  if (!isFinite(c.lnMana)) return 0;
  return Math.exp(Math.min(700, c.lnMana - 3 * (1 + manaW(c, x)) * (x - c.lna)));
}
function H2(c, x) {
  const e = (k) => Math.exp(Math.min(700, k * x));
  return c.H0 * c.H0 * (c.oR * e(-4) + c.oM * e(-3) + c.oK * e(-2) + c.oL * e(-3 * (1 + c.w)) + manaAt(c, x));
}

function fmtAge(y) {
  const s = y * YR;
  if (s < 1e-3) return '10^' + Math.round(L10(s)) + ' s';
  if (s < 60) return (s < 1 ? s.toPrecision(2) : Math.round(s)) + ' s';
  if (s < 3600) return Math.round(s / 60) + ' min';
  if (y < 1) return Math.round(s / 86400) + ' days';
  if (y < 1e4) return Math.round(y).toLocaleString('en-US') + ' years';
  if (y < 1e6) return Math.round(y / 1e3) + ' thousand years';
  if (y < 1e9) return (y / 1e6).toFixed(y < 1e7 ? 1 : 0) + ' million years';
  if (y < 1e12) return (y / 1e9).toFixed(y < 1e11 ? 2 : 0) + ' billion years';
  if (y < 1e15) return (y / 1e12).toFixed(1) + ' trillion years';
  return '10^' + L10(y).toFixed(1) + ' years';
}

function event(c, icon, text, kind, t) {
  const e = { t: t ?? c.t, icon, text, kind: kind || 'cosmos' };
  c.events.push(e);
  if (kind === 'milestone' || kind === 'era') c.milestones.push({ t: e.t, label: text });
  return e;
}
const once = (c, key, cond, icon, text, kind) => { if (cond && !c.flags[key]) { c.flags[key] = 1; event(c, icon, text, kind || 'milestone'); return true; } return false; };

// Star formation rate density (M☉/yr/Mpc³)
function sfr(c) {
  const a = Math.exp(c.lna), z = 1 / a - 1;
  if (c.sign < 0) return 0;
  if (z > 25) return 0;
  let s;
  if (a <= 1) s = 0.015 * Math.pow(1 + z, 2.7) / (1 + Math.pow((1 + z) / 2.9, 5.6));
  else { if (!c.tNowA) c.tNowA = c.t; s = 0.015 * Math.pow(c.t / c.tNowA, -2.2); if (s < 1e-12) return 0; } // gas runs out
  if (z > 20) s *= (25 - z) / 5;
  return s * c.galaxyFactor;
}
// fraction of a stellar population's mass still shining, and its luminosity per unit mass
const aliveFrac = age => age < 3e6 ? 1 : Math.max(0, 1 - 0.13 * L10(age / 3e6)) * (age > 1e13 ? Math.max(0, 1 - (age - 1e13) / 1e13) : 1);
const lumPer = age => age < 1e7 ? 1 : Math.pow(age / 1e7, -0.9);

function step(c, budget) {
  if (c.ended) return;
  if (c.vacuumDecay) { c.ended = 'Vacuum decay'; event(c, '🫧', 'False-vacuum decay: a bubble of a new vacuum expands at light speed and erases the laws of physics as we know them', 'era'); eras(c); return; }
  c.tick++;
  // ----- choose time step -----
  let dt = c.t * 0.035 * (budget || 1);
  if (c.sun && !c.flags.earthGone) dt = Math.min(dt, 1e6);                        // fine steps while Earth's story plays out
  if (c.sun && c.flags.earthGone && c.t < c.sun.born + 15e9) dt = Math.min(dt, 5e7); // the Sun's death throes
  if (!c.sun && c.t > c.starBirth - 1.2e9 && c.t < c.starBirth + 2e8) dt = Math.min(dt, 2e7);
  // ----- expansion (substeps keep H·dt small) -----
  let h2 = H2(c, c.lna);
  const H = Math.sqrt(Math.max(0, h2));
  // substeps only where H changes quickly (radiation/matter eras, collapse); pure Λ needs few
  const e = k => Math.exp(Math.min(700, k * c.lna));
  const terms = [[4, c.oR * e(-4)], [3, c.oM * e(-3)], [2, c.oK * e(-2)], [3 * (1 + c.w), c.oL * e(-3 * (1 + c.w))], [3 * (1 + manaW(c, c.lna)), manaAt(c, c.lna)]];
  const tot = terms.reduce((a, [, v]) => a + Math.abs(v), 0) || 1;
  const slope = terms.reduce((a, [k, v]) => a + Math.abs(k * v), 0) / tot / 2;
  let n = Math.min(1e9, Math.ceil(slope * H * dt / 0.02)) + 1;
  if (c.sign < 0 || h2 < 0.05 * c.H0 * c.H0) n = Math.max(n, Math.ceil(H * dt / 0.02) + 1);
  if (n > 4000) { dt *= 4000 / n; n = 4000; }
  const ds = dt / n;
  for (let i = 0; i < n; i++) {
    h2 = H2(c, c.lna);
    if (h2 <= 0 && c.sign > 0) { c.sign = -1; c.lna -= 1e-4; event(c, '↩️', 'Expansion stops — the universe begins to collapse', 'era'); }
    const dx = c.sign * Math.max(Math.sqrt(Math.max(0, h2)), c.sign < 0 ? 1e-3 * c.H0 : 0) * ds;
    c.lnMana -= 3 * (1 + manaW(c, c.lna)) * dx; c.lnRatio -= 3 * manaW(c, c.lna) * dx;
    c.lna += dx;
    if ((c.w < -1 || c.wm < -1) && (!isFinite(c.lna) || c.lna > 300)) { c.ended = 'Big Rip'; c.ripByMana = c.wm < -1 && !(c.w < -1); break; }
    if (c.sign < 0 && c.lna < -60) { c.ended = 'Big Crunch'; break; }
  }
  const t0 = c.t;
  c.t += dt;
  if (c.ended === 'Big Rip') event(c, '💥', c.ripByMana ? 'Big Rip: runaway mana tears apart galaxies, stars, planets and finally atoms' : 'Big Rip: phantom dark energy tears apart galaxies, stars, planets and finally atoms', 'era');
  if (c.ended === 'Big Crunch') event(c, '💥', 'Big Crunch: all matter and space collapse back into a single point', 'era');

  // ----- stars -----
  const s = sfr(c) * (c.starMult ?? 1);
  if (s > 0) {
    const m = s * dt * 0.73;
    c.stellarFormed += m;
    c.buckets.push({ t: c.t, m });
    if (c.buckets.length > 260) {               // merge the closest pair in log-age
      let best = 1, bd = Infinity;
      for (let i = 1; i < c.buckets.length - 1; i++) { const d = L10(c.buckets[i].t) - L10(c.buckets[i - 1].t); if (d < bd) { bd = d; best = i; } }
      const a = c.buckets[best - 1], b = c.buckets[best];
      c.buckets.splice(best - 1, 2, { t: (a.t * a.m + b.t * b.m) / (a.m + b.m), m: a.m + b.m });
    }
  }
  let alive = 0, lum = 0;
  for (const b of c.buckets) { const age = Math.max(1, c.t - b.t); const f = aliveFrac(age); alive += b.m * f; lum += b.m * f * lumPer(age); }
  // proton decay erodes everything that is made of baryons
  const baryons = Math.exp(-c.t / c.protonLife);
  c.aliveMass = alive * baryons; c.lumDensity = lum * baryons; c.baryonFrac = baryons;

  solarSystem(c, t0, dt);
  naturalEvents(c, t0, dt);
  derive(c);
  eras(c);
  record(c);
  if (c.t > 1e110 && !c.ended) { c.ended = 'Heat death'; event(c, '🌑', 'The universe reaches maximum entropy. Nothing more can happen.', 'era'); }
}

// ---- ripples from the myth (Heaven's acts and wounds reach the world below) ----
// Each ripple has an id and a time; it is applied once, when the Cosmos reaches it.
function setMyth(c, m) {
  c.myth = true; c.ripples = (m.ripples || []).slice().sort((a, b) => a.at - b.at); c.applied = new Set(); c.mythEffects = [];
  if (m.starAt) { c.starBirth = m.starAt; c.p.forged = true; c.mergeAt = m.starAt + 9.1e9; }
}
function applyRipples(c) {
  if (!c.ripples) return;
  while (c.ripples.length && c.ripples[0].at <= c.t) {
    const r = c.ripples.shift(); if (c.applied.has(r.id)) continue; c.applied.add(r.id);
    const sev = r.sev ?? 1, E = c.earth;
    const temp = (kind, f, years) => c.mythEffects.push({ kind, f, until: r.at + years });
    if (r.kind === 'sowLife') c.lifeSown = r.at;
    else if (r.kind === 'volcanoes' || (r.kind === 'greatDeath' && r.domain === 'Fire')) temp('outgas', r.kind === 'greatDeath' ? 4 : 1 + 2 * sev, r.kind === 'greatDeath' ? 2e7 : 3e6);
    else if (r.kind === 'sunDim' || (r.kind === 'captive' && r.domain === 'Light')) temp('sun', 1 - 0.05 * sev, r.kind === 'captive' ? 5e6 : 1e6);
    else if (r.kind === 'greatDeath' && r.domain === 'Light') temp('sun', 0.93, 2e6);
    else if (r.kind === 'greatDeath' && r.domain === 'Life') { c.evoSpeed *= 0.8; if (E && E.alive) E.biodiversity *= 0.5; }   // life is left to chance
    if (E && E.alive && ['storms', 'quakes', 'wobble', 'sickness', 'tides', 'greatDeath'].includes(r.kind)) E.biodiversity *= 1 - 0.08 * sev;
  }
  let sun = 1, gas = 1;
  c.mythEffects = c.mythEffects.filter(e => e.until > c.t);
  for (const e of c.mythEffects) { if (e.kind === 'sun') sun *= e.f; if (e.kind === 'outgas') gas *= e.f; }
  c.mythSun = sun; c.mythOutgas = gas;
}

function solarSystem(c, t0, dt) {
  applyRipples(c);
  // The Sun forms once enough earlier stars have seeded the galaxy with heavy elements
  if (!c.sun && c.t >= c.starBirth && (c.stellarFormed >= 2.0e8 || c.p.forged)) {   // a forged star is lit on purpose, where chance would have made nothing
    c.sun = { born: c.t };
    c.earth = { born: c.t + 3e7, alive: false, evo: 0, stage: -1, oxygen: 0, biodiversity: 0, oceans: false, snowball: false, Ts: 1500, co2: 0 };
    event(c, '☀️', `${c.names.star} ignites in ${c.names.galaxy}`, 'milestone');
  } else if (!c.sun && c.t >= c.starBirth && !c.flags.noSunWarn && c.stellarFormed < 2.0e8) {
    c.flags.noSunWarn = 1; event(c, '⚠️', `Too few earlier stars — not enough heavy elements yet for ${c.names.star} and ${c.names.planet} to form`, 'cosmos');
  }
  if (!c.sun) return;
  const sun = c.sun, age = c.t - sun.born;
  const st = sunState(age, c.sunMass);
  sun.L = st.L * c.sunBoost * (c.mythSun || 1); sun.R = st.R; sun.M = st.M; sun.phase = st.phase; sun.age = age;
  once(c, 'sunRG', st.phase === 'red giant', '🔴', `${c.names.star} swells into a red giant`);
  once(c, 'sunWD', st.phase === 'white dwarf', '⚪', `${c.names.star} sheds its outer layers and becomes a white dwarf`);
  once(c, 'sunBD', st.phase === 'black dwarf', '⚫', `${c.names.star} cools into a cold black dwarf`);
  const E = c.earth;
  if (!E || c.t < E.born) return;
  if (!c.flags.earthBorn) { c.flags.earthBorn = 1; event(c, '🌍', `${c.names.planet} forms from the dust around the young ${c.names.star}`, 'milestone'); }
  const eAge = (c.t - E.born) / 1e9;
  E.ageGyr = eAge;
  E.orbit = c.earthOrbit0 * c.sunMass / Math.max(0.1, sun.M);           // orbit widens as the Sun loses mass
  if (E.gone) return;
  if (sun.R * 0.00465 > E.orbit * 0.85) {
    E.gone = true; c.flags.earthGone = 1; E.alive = false; E.Ts = 3000;
    event(c, '🔥', `${c.names.planet} spirals into the swollen ${c.names.star} and is vaporised`, 'milestone'); return;
  }
  once(c, 'moon', eAge > 0.03, '🌕', `A small world strikes ${c.names.planet} — the debris forms its moon, ${c.names.moon}`);
  // climate
  const plants = E.stage >= 8 && !E.plantsDead;
  const cl = earthClimate(sun.L, E.orbit, eAge, c.outgassing * (c.mythOutgas || 1), plants, c.albedo);
  let T = eAge < 0.15 ? 1500 - (1500 - cl.T) * (eAge / 0.15) : cl.T;    // molten beginning
  const snow = SNOWBALLS.find(([a, b]) => eAge >= a && eAge < b && E.alive);
  if (snow && cl.T < 320) { T = 235; once(c, 'sb' + snow[2], true, '🧊', snow[2] + ': ice reaches the equator', 'earth'); }
  E.snowball = T < 245;
  // impact winters from big impacts
  const Tbase = T;                                                   // climate without temporary impact winters
  if (E.impactCool) { T -= E.impactCool; E.impactCool *= Math.exp(-dt / 2e5); }
  E.Ts = T; E.co2 = cl.co2;
  if (!E.oceans && !E.oceansLost && Tbase < 373 && eAge > 0.12) { E.oceans = true; event(c, '🌊', `${c.names.planet} cools enough for oceans to form`, 'milestone'); }
  E.hotTime = Tbase > 380 && E.oceans ? (E.hotTime || 0) + dt : 0;
  if (E.oceans && E.hotTime > 2e7) { E.oceans = false; E.oceansLost = true; event(c, '♨️', `Runaway greenhouse: ${c.names.planet}'s oceans boil away`, 'milestone'); }
  E.habitable = E.oceans && T > 255 && T < 330 && !E.snowball;
  // life
  if (!E.alive && !E.sterile && E.habitable && (eAge >= LIFE_ORIGIN || (c.lifeSown && c.t >= c.lifeSown && eAge > 0.1))) { E.alive = true; E.stage = 0; E.evo = 0; event(c, '🦠', STAGES[0][1] + ' appears in the oceans', 'milestone'); }
  if (E.alive) {
    if (E.habitable) E.evo += dt * c.evoSpeed;
    while (E.stage + 1 < Math.min(STAGES.length, E.maxStage ?? STAGES.length) && E.evo >= STAGE_EVO[E.stage + 1]) {
      E.stage++;
      const [, name] = STAGES[E.stage];
      event(c, E.stage === STAGES.length - 1 ? '🧍' : '🧬', E.stage === STAGES.length - 1 ? `The ${c.names.species} appear` : name, 'milestone');
      if (E.stage === STAGES.length - 1 && !c.humanityCall) c.humanityCall = { t: c.t };          // ← Cosmos calls on Humanity
    }
    const st2 = STAGES[Math.max(0, E.stage)];
    E.oxygen = st2[2] * (E.plantsDead ? 0.3 : 1);
    const target = st2[3] * c.biodiversityMult;
    E.biodiversity += (target - E.biodiversity) * Math.min(1, dt / 1e7);
    // scheduled mass extinctions (real history)
    for (const [a, loss, name] of EXTINCTIONS) if (eAge >= a && !c.flags['x' + name]) { c.flags['x' + name] = 1; E.biodiversity *= 1 - loss; event(c, '☄️', name + ` — ${Math.round(loss * 100)}% of species lost`, 'earth'); }
    // the far future: CO2 starvation, heat death of the biosphere
    if (E.co2 < 150 && E.stage >= 8 && !c.flags.c3) { c.flags.c3 = 1; event(c, '🍂', 'CO₂ falls too low for most plants — forests die out', 'milestone'); }
    if (E.co2 < 11 && E.stage >= 8 && !E.plantsDead) { E.plantsDead = true; event(c, '🥀', 'The last plants die; oxygen begins to vanish', 'milestone'); }
    if (T > 320 && E.stage >= 10 && !c.flags.animalsGone) { c.flags.animalsGone = 1; E.stage = Math.min(E.stage, 5); E.maxStage = 6; E.evo = Math.min(E.evo, STAGE_EVO[5]); event(c, '🦴', `${c.names.planet} is too hot for animals — only microbes remain`, 'milestone'); }
    if ((T > 400 || !E.oceans && E.oceansLost) && E.alive) { E.alive = false; E.sterile = true; E.biodiversity = 0; event(c, '💀', `The last life on ${c.names.planet} dies`, 'milestone'); }
  }
}

function naturalEvents(c, t0, dt) {
  const E = c.earth; if (!E || E.gone || c.t < E.born) return;
  const R = c.rand, rate = c.impactRate;
  const out = [];
  const poisson = lam => { if (lam > 30) return Math.max(0, Math.round(lam + Math.sqrt(lam) * (R() + R() + R() - 1.5) * 2)); let k = 0, p = Math.exp(-lam), s = p, u = R(); while (u > s && k < 100) { k++; p *= lam / k; s += p; } return k; };
  // asteroid impacts: N(>D km) ≈ 2e-6·D^-2.3 per year (≥1 km)
  const nImp = poisson(2e-6 * dt * rate * (E.ageGyr < 0.8 ? 30 : 1));
  for (let i = 0; i < nImp && i < 50; i++) {
    const D = Math.pow(1 - R(), -1 / 2.3);   // km, power-law
    out.push({ t: t0 + R() * dt, type: 'impact', size: D });
  }
  // super-eruptions (~every 50,000 yr), nearby supernova / gamma-ray burst (~every 300 Myr)
  const nVol = poisson(2e-5 * dt * rate);
  if (nVol > 3) out.push({ t: t0 + R() * dt, type: 'supervolcano', size: 1.5, count: nVol });   // batched over long steps
  else for (let i = 0; i < nVol; i++) out.push({ t: t0 + R() * dt, type: 'supervolcano', size: 1 + R() });
  if (R() < 1 - Math.exp(-dt * rate / 3e8)) out.push({ t: t0 + R() * dt, type: 'gammaRayBurst', size: 1 });
  for (const ev of c.pendingImpacts) out.push(ev); c.pendingImpacts = [];
  out.sort((a, b) => a.t - b.t);
  for (const ev of out) {
    if (ev.type === 'impact' && ev.size >= 5) {
      E.impactCool = Math.min(40, (E.impactCool || 0) + 8 * Math.pow(ev.size / 10, 1.5));
      if (E.alive) E.biodiversity *= 1 - Math.min(0.95, 0.15 * Math.pow(ev.size / 10, 1.2));
      if (ev.size >= 100 && E.alive) { E.alive = false; E.biodiversity = 0; E.stage = -1; E.evo = 0; E.maxStage = c.humanityCall ? 6 : undefined; event(c, '☄️', `A ${Math.round(ev.size)} km asteroid sterilises ${c.names.planet}`, 'earth'); }
      else if (ev.size >= 10) event(c, '☄️', `${ev.size.toFixed(0)} km asteroid strikes ${c.names.planet}`, 'earth');
    }
    if (ev.type === 'gammaRayBurst' && E.alive && E.stage >= 7) { E.biodiversity *= 0.6; event(c, '✴️', 'A nearby gamma-ray burst strips the ozone layer — mass extinction', 'earth'); }
  }
  c.evtOut.push(...out.filter(e => e.size >= 1 || e.type !== 'impact'));
}

function derive(c) {
  const a = Math.exp(c.lna);
  c.a = a;
  c.T = 2.725 / a;                                       // radiation temperature (K)
  // mana bookkeeping: share of all energy, and how much is bound into galaxies and worlds
  const ex = k => Math.exp(Math.min(700, k * c.lna));
  const rest = c.oR * ex(-4) + c.oM * ex(-3) + Math.abs(c.oL * ex(-3 * (1 + c.w))), m = manaAt(c, c.lna);
  c.manaFrac = m / (m + rest || 1);
  c.manaFree = c.lna < c.xf;                             // still streaming at light speed
  const clump = c.manaFree ? 0 : Math.max(0, Math.min(1, (c.wm + 1 / 3) / (1 / 3)));
  // strength of mana in a world like Veyra (1 = the default universe): bound mana follows matter,
  // a smooth field adds a little everywhere
  const perMatter = isFinite(c.lnRatio) ? Math.exp(Math.min(50, c.lnRatio)) : 0;
  c.manaLevel = clump * perMatter / c.manaRef + (1 - clump) * c.manaFrac * 3;
  c.Hkm = c.sign * Math.sqrt(Math.max(0, H2(c, c.lna))) / H0_UNIT;
  c.sfr = sfr(c) * (c.starMult ?? 1);
  // stars you could see: observable universe until dark energy isolates the Local Group
  const perMpc = c.aliveMass / 0.35;
  const isolate = c.oL > 0 ? Math.max(0, Math.min(1, (L10(c.t) - L10(5e10)) / (L10(2e11) - L10(5e10)))) : 0;
  const vObs = 1.2e13 * Math.min(1, Math.pow(Math.min(c.t, T_NOW) / T_NOW, 1.5));
  c.stars = Math.max(0, Math.pow(10, (1 - isolate) * L10(Math.max(1, perMpc * vObs)) + isolate * L10(Math.max(1, 2e12 * c.aliveMass / 2.9e8))));
  if (c.aliveMass <= 1e-3) c.stars = 0;
}

function eras(c) {
  const s = c.t * YR;
  let era;
  if (c.ended) era = c.ended;
  else if (c.sign < 0) era = 'Collapse';
  else if (s < 1e-32) era = 'Inflation';
  else if (s < 1e-12) era = 'Electroweak epoch';
  else if (s < 1e-6) era = 'Quark epoch';
  else if (s < 1) era = 'Hadron epoch';
  else if (s < 180) era = 'Lepton epoch';
  else if (s < 1200) era = 'Nucleosynthesis';
  else if (c.T > 3000) era = 'Photon epoch';
  else if (c.lumDensity < 1e-6 && !c.flags.firstStars) era = 'Dark Ages';
  else if (c.stars > 1e3 || c.sfr > 0) era = 'Age of Stars';
  else if (c.baryonFrac > 1e-3) era = 'Degenerate Era';
  else if (L10(c.t) < 100.3) era = 'Black Hole Era';
  else era = 'Dark Era';
  if (era !== c.era) {
    const icons = { 'Inflation': '✨', 'Electroweak epoch': '⚡', 'Quark epoch': '🟣', 'Hadron epoch': '🔵', 'Lepton epoch': '🟡', 'Nucleosynthesis': '⚛️', 'Photon epoch': '🌕',
      'Dark Ages': '🌑', 'Age of Stars': '⭐', 'Degenerate Era': '⚪', 'Black Hole Era': '🕳️', 'Dark Era': '🌑', 'Collapse': '↩️' };
    const desc = {
      'Inflation': 'Space inflates by a factor of 10^26 in a split second', 'Electroweak epoch': 'Forces separate; particles gain mass (Higgs field)',
      'Quark epoch': 'A quark–gluon plasma fills the universe', 'Hadron epoch': 'Quarks bind into protons and neutrons',
      'Lepton epoch': 'Neutrinos decouple; electrons and positrons annihilate', 'Nucleosynthesis': 'First nuclei form: 75% hydrogen, 25% helium',
      'Photon epoch': 'A glowing plasma of light and nuclei', 'Dark Ages': 'Atoms form and the Big Bang\'s glow is released (the CMB) — then darkness',
      'Age of Stars': 'The first stars ignite', 'Degenerate Era': 'Star formation is over — only white dwarfs, neutron stars and black holes remain',
      'Black Hole Era': 'Protons have decayed; black holes are all that\'s left', 'Dark Era': 'The last black holes evaporate — heat death', 'Collapse': '',
    };
    if (c.era && !c.ended && desc[era]) event(c, icons[era] || '•', era + ': ' + desc[era], 'era');
    c.era = era;
  }
  if (c.oMr > 0) {
    once(c, 'manaBorn', true, '✨', `Mana is born with the universe — ${Math.round(c.manaFrac * 100)}% of the Big Bang's energy, streaming at the speed of light`);
    once(c, 'manaFreeze', !c.manaFree, '❄️', `Mana freeze-out: the universe cools below ${fmtTemp(2.725 / Math.exp(c.xf))} and mana slows down` + (c.wm > -0.1 ? ' — from now on it clumps with matter' : ' — it settles into a smooth field filling space'));
    once(c, 'manaPools', !c.manaFree && c.wm > -0.1 && c.flags.galaxies, '🌀', 'Mana pools into galaxies, gathering in their stars and in the worlds that form around them');
    const ex = k => Math.exp(Math.min(700, k * c.lna)), m = manaAt(c, c.lna);
    once(c, 'manaRules', c.sign > 0 && c.t > 1e5 && m > c.oM * ex(-3) && m > Math.abs(c.oL * ex(-3 * (1 + c.w))) && m > c.oR * ex(-4), '🌌', 'Mana becomes the main energy of the universe and now drives its expansion');
  }
  // The gods' own history (the Founding Gods, Heaven) is the myth's; here only what the universe does to them
  if (c.p.forged) {
    once(c, 'godsStars', c.flags.firstStars && c.aliveMass < 1e-3 && c.t > T_NOW, '🕯️', 'The last star fades. The Founding Gods, who cannot die, wander a dark universe');
    once(c, 'godsProtons', c.baryonFrac < 1e-3, '✨', 'Protons decay and every atom in the universe is gone. The gods, made of energy and not of atoms, remain');
    if (c.ended && !c.flags.godsGone) { c.flags.godsGone = 1; event(c, '🌫️', c.ended === 'Big Rip' ? 'The Big Rip tears the gods apart along with everything else' : c.ended === 'Big Crunch' ? 'The gods are crushed back into the single point with everything else' : 'Even the gods have nothing left to do', 'milestone'); }
  }
  once(c, 'firstStars', c.sfr > 0, '⭐', 'First stars ignite (Population III)');
  once(c, 'galaxies', c.t > 4e8 && c.sfr > 1e-3, '🌌', 'Galaxies assemble');
  once(c, 'milkyway', c.t > 1e9 && c.sfr > 1e-3, '🌀', `${c.names.galaxy} forms`);
  once(c, 'reion', c.t > 9e8 && c.sfr > 0.01, '💡', 'Starlight reionises the universe');
  once(c, 'darkEnergy', c.oL > 0 && c.sign > 0 && c.oL * Math.exp(-3 * (1 + c.w) * c.lna) > c.oM * Math.exp(-3 * c.lna), '🚀', 'Dark energy takes over: expansion starts accelerating');
    once(c, 'andromeda', c.t > c.mergeAt && c.galaxyFactor > 0.1, '💞', `${c.names.galaxy} collides and merges with ${c.names.neighbour}`);
  once(c, 'isolated', c.oL > 0 && c.t > 1.5e11, '🫥', `All other galaxies have vanished beyond the horizon — ${c.names.galaxy}'s group is alone`);
  once(c, 'lastStarForm', c.flags.firstStars && c.sfr < 1e-9 && c.t > T_NOW, '🕯️', 'The last new star is born');
  once(c, 'lastStar', c.flags.firstStars && c.aliveMass < 1e-3 && c.t > T_NOW, '🌘', 'The last star fades out');
  once(c, 'stellarBH', L10(c.t) > 67, '🕳️', 'Stellar black holes have evaporated (Hawking radiation)');
  once(c, 'smbh', L10(c.t) > 100.3, '🕳️', 'The last supermassive black holes evaporate');
}

function record(c) {
  const E = c.earth;
  c.history.push({ t: c.t, T: c.T, mana: c.manaLevel, manaFrac: c.manaFrac, a: c.lna, stars: c.stars, sfr: c.sfr, sunL: c.sun ? c.sun.L : null,
    earthT: E && !E.gone && c.t >= E.born ? E.Ts - 273.15 : null, bio: E && c.t >= E.born ? E.biodiversity : null, co2: E && !E.gone ? E.co2 : null });
  if (c.sun && E && !E.gone && c.t >= E.born) c.envOut.push({ t: c.t, mana: c.manaLevel, L: c.sun.L, Ts: E.Ts, co2: E.co2, orbit: E.orbit, alive: E.alive, oceans: E.oceans });
  if (E && E.gone && !c.flags.envGone) { c.flags.envGone = 1; c.envOut.push({ t: c.t, L: c.sun.L, Ts: 3000, gone: true }); }
}

// Milankovitch orbital forcing — shared with Humanity (it "asks" the Cosmos model for it).
// Main periods of eccentricity (405k, 95k, 124k yr), obliquity (41k) and precession (23k, 19k),
// phased so the last glacial maximum falls ~21,000 years before 2025 and the Holocene is warm.
function orbitalForcing(yearsBefore2025) {
  const t = -yearsBefore2025, tau = 2 * Math.PI;
  const e = 0.0280 + 0.011 * Math.cos(tau * (t / 95000 + 0.05)) + 0.009 * Math.cos(tau * (t / 124000 - 0.1)) + 0.0045 * Math.cos(tau * (t / 405000 + 0.3));
  const obl = 23.3 + 0.62 * Math.cos(tau * (t / 41000 - 0.2));
  const prec = e * Math.sin(tau * (t / 23000 + 0.15)) * 0.7 + e * Math.sin(tau * (t / 19000 + 0.4)) * 0.3;
  return { e, obl, prec, q65: (obl - 23.3) / 0.62 * 0.5 + prec / 0.03 * 0.8 }; // summer insolation index at 65°N
}

// Strength of mana in a world like Veyra for given settings (1 = default), without running the universe
function manaLevelFor(constants) {
  const c = create(constants);
  if (!(c.oMr > 0)) return 0;
  const m = c.oMr * Math.exp(-c.xf) * Math.exp(3 * c.wm * c.xf) * Math.exp(-3 * 0), ratio = m / c.oM;
  const frac = m / (m + c.oR + c.oM + Math.abs(c.oL));
  return c.manaClump * ratio / c.manaRef + (1 - c.manaClump) * frac * 3;
}
const GOD_LEVEL = 0.6;   // below this, mana is too thin anywhere for a god to hold together

G.Cosmos = { setMyth, manaLevelFor, GOD_LEVEL, create, step, CONSTANTS, DEFAULTS, fmtAge, T_NOW, YR, sunState, orbitalForcing, STAGES, event };
})(typeof window !== 'undefined' ? window : self);
