// Earth world simulation engine.
// Layers, each driving the next:
//   1. Planet   — 1-D latitudinal energy-balance climate model (Budyko–Sellers/North),
//                 two-layer ocean, CO2/aerosol/dust forcing, ice-albedo feedback, sea level.
//   2. Carbon   — atmospheric CO2 from emissions minus ocean/land sinks, permafrost feedback.
//   3. Life     — forest cover, biodiversity, primary productivity, ocean pH, fisheries.
//   4. Humanity — 169 real countries: population, economy, energy, food, stress & conflict.
// Everything is simplified on purpose: the aim is believable cause and effect, not a forecast.
(function (global) {
'use strict';

const NB = 18;                                            // 10° latitude bands
const LAT = Array.from({ length: NB }, (_, i) => -85 + i * 10);
// Approximate land fraction per band (south → north)
const LAND = [1.0, 0.85, 0.30, 0.02, 0.03, 0.11, 0.22, 0.24, 0.23, 0.24, 0.26, 0.37, 0.43, 0.53, 0.57, 0.71, 0.39, 0.07];
const X = LAT.map(l => Math.sin(l * Math.PI / 180));
const XB = Array.from({ length: NB + 1 }, (_, i) => Math.sin((-90 + i * 10) * Math.PI / 180)); // band edges
const W = Array.from({ length: NB }, (_, i) => XB[i + 1] - XB[i]);                              // area weights (sum 2)
const LN2F = 5.35 * Math.log(2);

// Historical CO2 (ppm) for the 1850→2025 spin-up
const CO2_HIST = [[1850, 285], [1900, 296], [1950, 311], [1960, 317], [1980, 339], [2000, 369], [2010, 389], [2020, 414], [2025, 425]];
const interp = (tbl, x) => { for (let i = 1; i < tbl.length; i++) if (x <= tbl[i][0]) { const [x0, y0] = tbl[i - 1], [x1, y1] = tbl[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return tbl[tbl.length - 1][1]; };

// ---------- Editable world constants (the "World" tab) ----------
const CONSTANTS = [
  // key, label, default, min, max, step, unit, group, help
  ['startYear', 'Start year', 2025, 2025, 2025, 1, '', 'Run', 'Simulation starts from real 2025 data'],
  ['endYear', 'End year', 2300, 2030, 3000, 10, '', 'Run', ''],
  ['solar', 'Solar output', 1361, 600, 2500, 1, 'W/m²', 'Planet', 'Sunlight reaching Earth at 1 AU'],
  ['orbit', 'Orbit distance', 1.0, 0.6, 1.6, 0.01, 'AU', 'Planet', 'Distance from the Sun (1 = today)'],
  ['tilt', 'Axial tilt', 23.44, 0, 90, 0.5, '°', 'Planet', 'Changes how sunlight is spread from equator to poles'],
  ['dayLength', 'Day length', 24, 4, 240, 1, 'h', 'Planet', 'Slower spin moves more heat to the poles (milder poles, cooler tropics)'],
  ['gravity', 'Gravity', 9.81, 2, 30, 0.01, 'm/s²', 'Planet', 'Affects air pressure, greenhouse strength and human health'],
  ['atmosphere', 'Atmosphere mass', 1.0, 0.1, 5, 0.05, '× Earth', 'Planet', 'Thicker air traps more heat'],
  ['sensitivity', 'Climate sensitivity', 3.0, 1.5, 6, 0.1, '°C / 2×CO₂', 'Planet', 'Warming from doubling CO₂ (IPCC best estimate 3°C)'],
  ['co2', 'Starting CO₂', 425, 150, 5000, 1, 'ppm', 'Planet', ''],
  ['techGrowth', 'Productivity growth', 1.5, -2, 5, 0.1, '%/yr', 'Humanity', 'Frontier economic growth per person'],
  ['cleanGrowth', 'Clean energy push', 1.0, 0, 10, 0.1, '', 'Humanity', 'Speed of the switch from fossil fuels (1 = current trend)'],
  ['birthMult', 'Birth rate', 1.0, 0, 3, 0.05, '×', 'Humanity', ''],
  ['deathMult', 'Death rate', 1.0, 0.2, 5, 0.05, '×', 'Humanity', ''],
  ['efficiency', 'Energy efficiency gain', 1.0, 0, 4, 0.1, '%/yr', 'Humanity', ''],
  ['conflictProne', 'Conflict tendency', 1.0, 0, 4, 0.1, '×', 'Humanity', 'How easily stress turns into war'],
];
const DEFAULTS = Object.fromEntries(CONSTANTS.map(c => [c[0], c[2]]));

// ---------- Climate core ----------
function insolationShape(tiltDeg) {
  const c = Math.cos(tiltDeg * Math.PI / 180);
  const s2 = -(5 / 16) * (3 * c * c - 1);                 // annual-mean Legendre coefficient (≈ -0.477 for Earth)
  return X.map(x => Math.max(0.02, 1 + s2 * (3 * x * x - 1) / 2));
}
const albedo = T => 0.30 + 0.32 / (1 + Math.exp((T + 10) / 2.5)); // ice below about −10 °C

// Implicit solve of  (diag + B + diffusion) T = rhs  (tridiagonal, Thomas algorithm)
function implicitSolve(D, B, diag, rhs) {
  const k = new Array(NB + 1).fill(0);
  for (let i = 1; i < NB; i++) k[i] = D * (1 - XB[i] * XB[i]) / (X[i] - X[i - 1]);
  const a = [], b = [], c = [], d = rhs.slice();
  for (let i = 0; i < NB; i++) { a[i] = -k[i] / W[i]; c[i] = -k[i + 1] / W[i]; b[i] = diag[i] + B + (k[i] + k[i + 1]) / W[i]; }
  for (let i = 1; i < NB; i++) { const m = a[i] / b[i - 1]; b[i] -= m * c[i - 1]; d[i] -= m * d[i - 1]; }
  const T = new Array(NB); T[NB - 1] = d[NB - 1] / b[NB - 1];
  for (let i = NB - 2; i >= 0; i--) T[i] = (d[i] - c[i] * T[i + 1]) / b[i];
  return T;
}

// Equilibrium band temperatures for given parameters (used for calibration)
function equilibrate(p, A, F, T) {
  T = T ? T.slice() : X.map(x => 28 - 40 * x * x);
  const s = insolationShape(p.tilt), Q = p.solar / 4 / (p.orbit * p.orbit), zero = new Array(NB).fill(0);
  for (let it = 0; it < 400; it++) {
    const rhs = T.map((t, i) => Q * s[i] * (1 - albedo(t)) - A + F);
    const Tn = implicitSolve(p.D, p.B, zero, rhs);
    let maxd = 0;
    for (let i = 0; i < NB; i++) { const v = 0.5 * T[i] + 0.5 * Tn[i]; maxd = Math.max(maxd, Math.abs(v - T[i])); T[i] = v; }
    if (maxd < 1e-6) break;
  }
  return T;
}
const gmean = T => T.reduce((a, t, i) => a + t * W[i], 0) / 2;

// Calibrate OLR intercept A0 and feedback B so Earth's preindustrial climate is 14 °C
// and doubling CO2 gives the chosen sensitivity. Cached per sensitivity value.
const calCache = {};
function calibrate(ecs) {
  if (calCache[ecs]) return calCache[ecs];
  const base = { tilt: 23.44, solar: 1361, orbit: 1, D: 0.42 };
  const fitA = B => { let lo = 100, hi = 300, T;
    for (let k = 0; k < 40; k++) { const A = (lo + hi) / 2; T = equilibrate({ ...base, B }, A, 0); (gmean(T) > 14 ? lo = A : hi = A); }
    return [(lo + hi) / 2, T]; };
  let lo = 0.6, hi = 4, out;
  for (let k = 0; k < 22; k++) {
    const B = (lo + hi) / 2; const [A, T0] = fitA(B);
    const dT = gmean(equilibrate({ ...base, B }, A, LN2F, T0)) - 14;
    out = { A0: A, B, T0 };
    dT > ecs ? lo = B : hi = B;
  }
  return calCache[ecs] = out;
}

// ---------- World ----------
function createWorld(data, constants) {
  const p = { ...DEFAULTS, ...constants };
  const cal = calibrate(+(+p.sensitivity).toFixed(2));
  const w = {
    p, cal, year: 1850, T: cal.T0.slice(), T0: cal.T0.slice(), Tdeep: 0,
    co2: 285, dust: 0, otherForcing: 0, aerosols: 0, seaLevel: 0, events: [], history: [], flags: {},
    forest: 31, biodiversity: 1, fish: 1, npp: 1, food: 1, carbonCapture: 0, extraAlbedo: 0,
    countries: [],
  };
  // Spin up the climate along the historical CO2 path so 2025 carries realistic ocean lag.
  for (let y = 1850; y < 2025; y++) {
    const c = interp(CO2_HIST, y), frac = (c - 285) / (425 - 285);
    w.co2 = c; w.otherForcing = 1.05 * frac; w.aerosols = -0.9 * Math.min(1, frac / 0.4);
    climateStep(w, 1);
  }
  w.year = 2025; w.co2 = +p.co2; w.seaLevel = 0;
  w.baseAerosols = -0.9; w.aerosols = -0.9; w.baseOther = 1.05;
  initHumanity(w, data);
  w.base = { npp: computeNPP(w), coal: w.countries.reduce((a, c) => a + c.coal, 0) };
  // Global knobs (editable by rules)
  Object.assign(w, {
    solar: +p.solar, orbit: +p.orbit, tilt: +p.tilt, dayLength: +p.dayLength, gravity: +p.gravity,
    atmosphere: +p.atmosphere, techGrowth: p.techGrowth / 100, cleanGrowth: +p.cleanGrowth,
    birthMult: +p.birthMult, deathMult: +p.deathMult, efficiency: p.efficiency / 100, conflictProne: +p.conflictProne,
  });
  updateDerived(w);
  record(w);
  return w;
}

function initHumanity(w, data) {
  const regionGdp = {};
  for (const c of data.countries) if (c.pop && c.gdp) { const r = regionGdp[c.region] || (regionGdp[c.region] = [0, 0]); r[0] += c.gdp; r[1] += c.pop; }
  const GDP_SCALE = 1.3; // OWID GDP is 2011 int-$ (to 2022); scale to approx. 2025 PPP dollars
  for (const d of data.countries) {
    if (!d.pop) continue;
    let gdpcap = d.gdp ? d.gdp / d.pop : (regionGdp[d.region] ? regionGdp[d.region][0] / regionGdp[d.region][1] * 0.5 : 5000);
    gdpcap *= GDP_SCALE;
    const co2 = d.co2 || 0.1;
    const energy = d.energy || co2 / 0.26 / 0.8;
    const fossil = Math.min(0.97, Math.max(0.02, co2 / 0.26 / energy));
    const c = {
      id: d.id, name: d.name, region: d.region, sub: d.sub, lat: d.lat, lon: d.lon,
      pop: d.pop, pop0: d.pop, gdpcap, gdpcap0: gdpcap, potential: gdpcap,
      energy, energy0: energy, clean: 1 - fossil, clean0: 1 - fossil, intensity: co2 / (energy * fossil),
      coalShare: d.coal && co2 ? Math.min(1, d.coal / co2) : 0.3, co2, coal: d.coal || 0,
      birthMult: 1, deathMult: 1, war: 0, warYears: 0, stress: 0, foodSec: 1, damage: 0, growth: 0,
      deaths: 0, births: 0, refugees: 0, localT: 0, anomaly: 0,
    };
    w.countries.push(c);
  }
  for (const c of w.countries) { c.localT0 = bandAt(w.T0, c.lat); c.yield0 = cropYield(c.localT0); c.diet0 = diet(c.gdpcap); }
}

const bandAt = (T, lat) => { const f = Math.max(0, Math.min(NB - 1, (lat + 85) / 10)), i = Math.floor(f), j = Math.min(NB - 1, i + 1); return T[i] + (T[j] - T[i]) * (f - i); };
const cropYield = T => Math.exp(-(((T - 14) / 13) ** 2)) * (T > -5 ? 1 : Math.max(0, 1 + (T + 5) / 10));
const diet = g => 0.75 + 0.25 * Math.min(1.6, Math.log10(Math.max(500, g)) / 4.3);

// Forcing (W/m²) on top of the calibrated preindustrial state
function forcing(w) {
  const pressure = (w.atmosphere ?? 1) * (w.gravity ?? 9.81) / 9.81;
  return 5.35 * Math.log(Math.max(1, w.co2) / 280) + w.otherForcing + w.aerosols - w.dust
    + 25 * Math.log(Math.max(0.01, pressure));
}

function climateStep(w, years) {
  const p = w.p, cal = w.cal;
  const s = insolationShape(w.tilt ?? 23.44);
  const sunDim = Math.max(0, 1 - w.dust / 60);             // dust also blocks sunlight directly
  const Q = (w.solar ?? 1361) / 4 / ((w.orbit ?? 1) ** 2) * sunDim;
  const D = 0.42 * Math.pow(Math.max(1, w.dayLength ?? 24) / 24, 0.35);
  const F = forcing(w);
  const C = 8, Cd = 100, gamma = 0.7, sub = 4, dt = years / sub;
  const diag = new Array(NB).fill(C / dt + gamma);
  for (let k = 0; k < sub; k++) {
    const rhs = w.T.map((t, i) => {
      const a = Math.min(0.95, albedo(t) + (w.extraAlbedo || 0));
      return C / dt * t + Q * s[i] * (1 - a) - cal.A0 + F + gamma * (w.T0[i] + w.Tdeep);
    });
    const Tn = implicitSolve(D, cal.B, diag, rhs);
    let exch = 0;
    for (let i = 0; i < NB; i++) exch += gamma * (Tn[i] - w.T0[i] - w.Tdeep) * W[i] / 2;
    w.T = Tn;
    w.Tdeep += exch / Cd * dt;
  }
  const warming = gmean(w.T) - 14;
  w.seaLevel += years * (0.0034 * Math.max(-1, warming) + (warming > 2 ? 0.002 * (warming - 2) ** 1.5 : 0)); // m
}

function computeNPP(w) {
  let n = 0;
  for (let i = 0; i < NB; i++) n += LAND[i] * W[i] * Math.max(0, cropYield(w.T[i] + 6)) * Math.min(1, w.co2 / 280) ** 0.3;
  return n * (w.forest / 31) ** 0.3;
}

// ---------- Yearly step ----------
function step(w) {
  w.year++;
  const warming0 = w.warming;
  climateStep(w, 1);
  w.dust *= 0.65;                                            // volcanic / impact dust settles

  // Carbon cycle (ppm). 1 ppm = 2.124 GtC = 7.82 GtCO2
  const fossil = w.countries.reduce((a, c) => a + c.co2, 0) / 1000;  // GtCO2
  const deforest = Math.max(0, w.forestLossRate);
  const luc = 4.35 * (w.forest * deforest) / (31 * 0.1);                       // GtCO2 from land-use change
  const permafrost = w.warming > 1.5 ? 0.8 * (w.warming - 1.5) : 0;  // GtCO2/yr
  w.emissions = fossil + luc;
  const sinkK = 0.0215 * Math.max(0.2, 1 - 0.07 * Math.max(0, w.warming - 1.3)) * (0.5 + 0.5 * w.forest / 31);
  w.co2 += (fossil + luc + permafrost - w.carbonCapture) / 7.82 - sinkK * (w.co2 - 280);
  w.co2 = Math.max(150, w.co2);
  // Methane etc. follow farming; aerosols follow coal burning
  w.otherForcing = w.baseOther * Math.min(2, w.foodProd || 1) * (0.6 + 0.4 * Math.min(1.5, w.pop / 8.2e9));
  const coalNow = w.countries.reduce((a, c) => a + c.co2 * c.coalShare, 0);
  w.aerosols = w.baseAerosols * coalNow / Math.max(1, w.base.coal);

  lifeStep(w);
  humanityStep(w);
  updateDerived(w);
  checkMilestones(w, warming0);
  record(w);
}

function lifeStep(w) {
  // Forests: cleared for food when farming falls short, regrow when it doesn't
  const shortfall = Math.max(0, 1.02 - w.foodRatio);
  let loss = 0.1 + 3 * shortfall;                            // % of forest per year
  if (w.warming > 3) loss += 0.3 * (w.warming - 3);          // dieback
  const regrow = w.foodRatio > 1.1 ? 0.08 * (w.foodRatio - 1.1) * 10 : 0;
  w.forestLossRate = loss - regrow;
  w.forest = Math.max(0, Math.min(45, w.forest * (1 - w.forestLossRate / 100)));
  // Ocean chemistry and fisheries
  w.oceanPH = 8.18 - 0.31 * Math.log2(Math.max(150, w.co2) / 280);
  w.fish = Math.max(0, w.fish + 0.05 * (1 - w.fish) - 0.04 * Math.max(0, 8.05 - w.oceanPH) * 10 - 0.01 * Math.max(0, w.warming - 2));
  // Biodiversity
  const rate = Math.abs(w.warming - (w.prevWarming ?? w.warming));
  let dB = -0.0015 * Math.min(1.5, w.pop / 8.2e9) * (w.forestLossRate > 0 ? 1 : 0.3) - 0.004 * Math.max(0, w.warming - 1.5) - 0.02 * Math.max(0, w.forestLossRate) / 10
    - 0.03 * Math.max(0, 8.0 - w.oceanPH) - 0.04 * Math.min(1.5, Math.max(0, rate - 0.05));
  if (w.meanTemp > 35 || w.meanTemp < -15) dB -= 0.05;
  if (w.warming < 2 && w.forestLossRate < 0.05) dB += 0.003 * Math.max(0, 1 - w.biodiversity);
  // Life is stubborn: deep-sea and microbial life survive anything short of a sterilised planet
  const floor = w.meanTemp > 60 || w.meanTemp < -60 ? 0 : 0.02;
  w.biodiversity = Math.max(floor, Math.min(1.2, w.biodiversity * (1 + Math.max(-0.2, dB))));
  if (w.biodiversity < 0.3 && w.warming < 3 && w.meanTemp > 0) w.biodiversity += 0.002; // slow re-diversification
  w.prevWarming = w.warming;
  w.npp = computeNPP(w) / w.base.npp;
}

function humanityStep(w) {
  const frontier = 75000;
  const sunlight = Math.max(0, 1 - w.dust / 60);
  const co2Fert = 1 + 0.15 * Math.log(Math.max(150, w.co2) / 425);
  const gHealth = 1 + 0.6 * Math.max(0, w.gravity / 9.81 - 1.2) + 0.3 * Math.max(0, 0.5 - w.gravity / 9.81);
  let prod = 0, demand = 0, prod0 = 0, demand0 = 0;
  // Food production & demand
  for (const c of w.countries) {
    c.localT = bandAt(w.T, c.lat); c.anomaly = c.localT - c.localT0;
    c.yield = (cropYield(c.localT) / Math.max(0.05, c.yield0)) * co2Fert * sunlight * (w.foodTech || 1) * (c.war ? 0.75 : 1);
    c.prodShare = c.pop0 * c.diet0 * c.yield * (w.forest / 31) ** 0.1;
    c.need = c.pop * diet(c.gdpcap);
    prod += c.prodShare; demand += c.need; prod0 += c.pop0 * c.diet0; demand0 += c.pop0 * c.diet0;
  }
  w.foodTech = (w.foodTech || 1) * (1 + (w.foodRatio < 1.25 ? 0.009 : 0.002));
  w.foodProd = prod / prod0;
  w.foodRatio = (prod / demand) * 1.08;                      // 2025: ~8% global surplus
  let pop = 0, gdp = 0, conflicts = 0, deaths = 0, births = 0;
  for (const c of w.countries) {
    // Food security: own harvest plus what the country can afford on world markets
    const local = c.prodShare / Math.max(1, c.need);
    const afford = Math.min(1.3, c.gdpcap / (c.gdpcap + 4000) / (c.gdpcap0 / (c.gdpcap0 + 4000)));
    c.foodSec = Math.min(1.4, w.foodRatio / 1.08 * (0.55 * Math.min(1.5, local) + 0.45 * afford));
    // Economy
    const conv = 0.009 * Math.log(frontier / Math.max(300, c.potential)) * (c.war ? 0 : 1);
    c.potential *= 1 + w.techGrowth + Math.max(-0.005, conv);
    const heat = Math.max(0, c.localT - 28) * 0.03 + Math.max(0, -5 - c.localT) * 0.02;
    c.damage = Math.min(0.95, 0.0023 * c.anomaly * c.anomaly + heat + (c.war ? 0.15 : 0) + Math.max(0, 0.9 - c.foodSec) * 0.5
      + Math.max(0, 1 - sunlight) * 0.5 + 0.01 * w.seaLevel * (c.lat > -30 && c.lat < 30 ? 2 : 1));
    const prev = c.gdpcap;
    c.gdpcap = Math.max(200, c.potential * (1 - c.damage));
    c.growth = c.gdpcap / prev - 1;
    // Energy & emissions
    const eff = Math.pow(1 - w.efficiency, w.year - 2025);
    c.energy = c.energy0 * (c.pop / c.pop0) * Math.pow(c.gdpcap / c.gdpcap0, 0.6) * eff;
    const push = 0.008 * w.cleanGrowth * (0.6 + 0.4 * Math.min(2, c.gdpcap / 30000));
    c.clean = Math.min(1, Math.max(0, c.clean + push * (0.3 + 4 * c.clean * (1 - c.clean))));
    c.co2 = c.energy * (1 - c.clean) * c.intensity;
    // Stress & conflict
    c.stress = Math.max(0, 2.2 * (1 - c.foodSec) + 6 * Math.max(0, -c.growth) + heat * 2 + (c.war ? 0.2 : 0));
    if (!c.war && Math.random() < 0.004 * w.conflictProne * Math.max(0, c.stress - 0.25) * 10) {
      c.war = 1; c.warYears = 0; logEvent(w, '⚔️', `Conflict breaks out in ${c.name}`, c.id);
    } else if (c.war) {
      c.warYears++;
      if (c.stress < 0.3 && Math.random() < 0.25) { c.war = 0; logEvent(w, '🕊️', `Peace returns to ${c.name}`, c.id); }
    }
    // Population
    const birth = (0.0085 + 0.036 * Math.exp(-c.gdpcap / 11000)) * w.birthMult * c.birthMult * Math.min(1, c.foodSec + 0.1);
    let death = (0.0068 + 0.006 * Math.exp(-c.gdpcap / 4000) + 0.004 * (1 - Math.exp(-c.gdpcap / 25000)) * Math.min(1.5, (w.year - 2000) / 25))
      * w.deathMult * c.deathMult * gHealth;
    death += Math.max(0, 0.85 - c.foodSec) * 0.08;                  // famine
    death += c.war ? 0.002 : 0;
    death += Math.max(0, c.localT - 32) * 0.004 + Math.max(0, -15 - c.localT) * 0.004; // extreme heat / cold
    c.births = c.pop * birth; c.deaths = c.pop * Math.min(1, death);
    c.pop = Math.max(0, c.pop + c.births - c.deaths);
    if (c.foodSec < 0.7 && !c.flagFamine) { c.flagFamine = 1; logEvent(w, '🌾', `Famine in ${c.name}`, c.id); }
    if (c.foodSec > 0.9) c.flagFamine = 0;
    if (c.pop < 1000 && c.pop0 > 1e5 && !c.gone) { c.gone = 1; logEvent(w, '💀', `${c.name} is depopulated`, c.id); }
    pop += c.pop; gdp += c.pop * c.gdpcap; conflicts += c.war; deaths += c.deaths; births += c.births;
  }
  Object.assign(w, { pop, gdp, conflicts, deathsYr: deaths, birthsYr: births });
}

function updateDerived(w) {
  w.meanTemp = gmean(w.T);
  w.warming = w.meanTemp - 14;
  w.ice = w.T.reduce((a, t, i) => a + (t < -10 ? W[i] : 0), 0) / 2 * 100;
  if (w.countries.length) {
    w.pop = w.countries.reduce((a, c) => a + c.pop, 0);
    w.gdp = w.countries.reduce((a, c) => a + c.pop * c.gdpcap, 0);
    const e = w.countries.reduce((a, c) => a + c.energy, 0);
    w.cleanShare = w.countries.reduce((a, c) => a + c.energy * c.clean, 0) / Math.max(1, e) * 100;
    w.conflicts = w.countries.reduce((a, c) => a + c.war, 0);
    if (w.foodRatio == null) w.foodRatio = 1.08;
    if (w.emissions == null) w.emissions = w.countries.reduce((a, c) => a + c.co2, 0) / 1000 + 4.35;
    if (w.forestLossRate == null) w.forestLossRate = 0.1;
    if (w.oceanPH == null) w.oceanPH = 8.18 - 0.31 * Math.log2(w.co2 / 280);
  }
}

function checkMilestones(w, prevWarming) {
  const once = (key, cond, icon, text) => { if (cond && !w.flags[key]) { w.flags[key] = 1; logEvent(w, icon, text); } };
  for (const t of [1.5, 2, 3, 4, 6]) once('w' + t, w.warming >= t, '🌡️', `Warming passes ${t} °C`);
  once('cool', w.warming < 0, '❄️', 'Earth is colder than before the industrial age');
  once('snow', w.ice > 60, '🧊', 'Snowball Earth: ice covers most of the planet');
  once('ice0', w.ice < 1 && w.flags.w2, '🌊', 'Polar ice caps are gone');
  once('sl1', w.seaLevel > 1, '🌊', 'Sea level up 1 m since 2025');
  once('sl5', w.seaLevel > 5, '🌊', 'Sea level up 5 m — coastal cities abandoned');
  once('co2_560', w.co2 >= 560, '🏭', 'CO₂ doubles pre-industrial level (560 ppm)');
  once('net0', w.emissions < 1 && w.year > 2026, '🌱', 'Humanity reaches net-zero emissions');
  once('clean50', w.cleanShare >= 50, '⚡', 'Half of world energy is clean');
  once('bio50', w.biodiversity < 0.5, '🦋', 'Half of 2025 biodiversity lost');
  once('forest15', w.forest < 15, '🌳', 'Forests shrink below 15% of land');
  once('pop10', w.pop > 10e9, '👥', 'World population passes 10 billion');
  once('pop5', w.pop < 5e9, '👥', 'World population falls below 5 billion');
  once('pop1', w.pop < 1e9, '👥', 'Fewer than 1 billion humans remain');
  once('extinct', w.pop < 1e5, '💀', 'Humanity is effectively extinct');
  if (!w.flags.peak && w.history.length > 2 && w.pop < w.history[w.history.length - 1].pop) {
    w.flags.peak = 1; logEvent(w, '📈', `Population peaks at ${(w.history[w.history.length - 1].pop / 1e9).toFixed(2)} billion`);
  }
}

function logEvent(w, icon, text, country) { w.events.push({ year: w.year, icon, text, country }); }

const SERIES = ['warming', 'co2', 'seaLevel', 'pop', 'gdp', 'emissions', 'cleanShare', 'foodRatio', 'forest', 'biodiversity', 'oceanPH', 'ice', 'conflicts', 'meanTemp', 'npp', 'fish'];
function record(w) { const h = { year: w.year }; for (const k of SERIES) h[k] = w[k]; w.history.push(h); }

// Re-derive baselines after Humanity rescales the 2025 countries to its own history
function recompute(w) {
  for (const c of w.countries) { c.pop0 = Math.max(1, c.pop0); c.diet0 = diet(c.gdpcap); }
  w.base.coal = Math.max(1, w.countries.reduce((a, c) => a + c.co2 * c.coalShare, 0));
  w.emissions = null; updateDerived(w); w.history = []; record(w);
}

global.Nations = { createWorld, step, recompute, CONSTANTS, DEFAULTS, LAT, NB, bandAt, logEvent, SERIES };
})(typeof window !== 'undefined' ? window : self);
