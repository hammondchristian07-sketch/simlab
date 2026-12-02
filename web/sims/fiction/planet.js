// PLANET — turns Veyra's present-day geology (from tectonics.js) into the world its people
// live on: coasts, climate zones, mountains, and the regions they spread across, with land
// and sea routes between them. Deterministic for a given seed.
(function (G) {
'use strict';
const RES = 2;                                  // degrees per cell
const ROWS = 180 / RES, COLS = 360 / RES;
const R_KM = 6371;
const D2R = Math.PI / 180;

function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const SYL = ['ka', 'ra', 'lo', 'mi', 'th', 'ar', 'ven', 'sa', 'dor', 'el', 'nu', 'ish', 'tal', 'or', 'qe', 'zan', 'ri', 'mor', 'ae', 'lun', 'ca', 'ost', 'yr', 'bel', 'ka', 'sin', 'ul', 'dra', 'eth', 'vo'];
function makeName(R) { const n = 2 + Math.floor(R() * 2); let s = ''; for (let i = 0; i < n; i++) s += SYL[Math.floor(R() * SYL.length)]; return s[0].toUpperCase() + s.slice(1); }

function generate(opts) {
  const seed = opts.seed | 0, landFrac = opts.landFraction ?? 0.29, nRegions = opts.regions ?? 10;
  const R = rng(seed * 7919 + 13);
  // elevation (km) of the present day, from the tectonic history
  const elev = new Float32Array(ROWS * COLS), lat = new Float32Array(ROWS), area = new Float32Array(ROWS);
  for (let r = 0; r < ROWS; r++) { lat[r] = 90 - RES / 2 - r * RES; area[r] = (RES * D2R * R_KM) ** 2 * Math.cos(lat[r] * D2R); }
  const vec = (r, c) => { const la = lat[r] * D2R, lo = (-180 + RES / 2 + c * RES) * D2R; return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; };
  for (let i = 0; i < elev.length; i++) elev[i] = opts.present.elev[i] / 18;
  const seaLevel = 0;
  const land = new Uint8Array(ROWS * COLS);
  for (let i = 0; i < land.length; i++) land[i] = elev[i] > seaLevel ? 1 : 0;
  const nb = (i, f) => { const r = Math.floor(i / COLS), c = i % COLS; for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const rr = r + dr; if (rr < 0 || rr >= ROWS) continue; f(rr * COLS + (c + dc + COLS) % COLS); } };
  // coast & moisture (distance to sea, in cells)
  const dist = new Uint16Array(ROWS * COLS).fill(999), q = [];
  for (let i = 0; i < land.length; i++) if (!land[i]) { dist[i] = 0; q.push(i); }
  for (let k = 0; k < q.length; k++) { const i = q[k]; nb(i, j => { if (dist[j] > dist[i] + 1) { dist[j] = dist[i] + 1; q.push(j); } }); }
  // land masses (connected components)
  const comp = new Int32Array(ROWS * COLS).fill(-1); const comps = [];
  for (let i = 0; i < land.length; i++) if (land[i] && comp[i] < 0) {
    const id = comps.length, cells = [i]; comp[i] = id;
    for (let k = 0; k < cells.length; k++) nb(cells[k], j => { if (land[j] && comp[j] < 0) { comp[j] = id; cells.push(j); } });
    comps.push({ id, cells, area: cells.reduce((a, j) => a + area[Math.floor(j / COLS)], 0) });
  }
  const landArea = comps.reduce((a, x) => a + x.area, 0);
  // split large land masses into regions with k-means on the sphere; tiny islets are left wild
  const target = landArea / nRegions, regionOf = new Int16Array(ROWS * COLS).fill(-1), regions = [];
  const big = comps.filter(x => x.area > target * 0.12).sort((a, b) => b.area - a.area);
  for (const m of big) {
    const k = Math.max(1, Math.round(m.area / target));
    let cent = []; for (let i = 0; i < k; i++) cent.push(vec(...rc(m.cells[Math.floor(R() * m.cells.length)])));
    let assign = new Int32Array(m.cells.length);
    for (let it = 0; it < 12; it++) {
      const sum = cent.map(() => [0, 0, 0]);
      m.cells.forEach((j, n) => { const v = vec(...rc(j)); let best = 0, bd = -2; cent.forEach((cc, ci) => { const d = v[0] * cc[0] + v[1] * cc[1] + v[2] * cc[2]; if (d > bd) { bd = d; best = ci; } }); assign[n] = best; const s = sum[best]; s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; });
      cent = sum.map((s, i) => { const l = Math.hypot(...s) || 1; return l > 0.01 ? s.map(x => x / l) : cent[i]; });
    }
    for (let ci = 0; ci < k; ci++) {
      const cells = m.cells.filter((_, n) => assign[n] === ci); if (!cells.length) continue;
      const id = regions.length; for (const j of cells) regionOf[j] = id;
      regions.push({ idx: id, comp: m.id, cells });
    }
  }
  function rc(i) { return [Math.floor(i / COLS), i % COLS]; }
  // region attributes from geography
  const MANA = Tectonics.manaField(opts.present, seed);
  const names = new Set();
  for (const g of regions) {
    let a = 0, la = 0, coast = 0, x = 0, y = 0, z = 0, hot = 0, cold = 0, dry = 0, mount = 0, mana = 0;
    for (const j of g.cells) {
      const r = Math.floor(j / COLS), ca = area[r], L = Math.abs(lat[r]);
      a += ca; la += L * ca; if (dist[j] <= 2) coast += ca;
      if (L < 15) hot += ca; if (L > 55) cold += ca; if (L > 15 && L < 35 && dist[j] > 4) dry += ca; if (elev[j] > 1.4) mount += ca; mana += MANA[j] * ca;
      const v = vec(r, j % COLS); x += v[0] * ca; y += v[1] * ca; z += v[2] * ca;
    }
    const n = Math.hypot(x, y, z);
    g.area = a / 1e6 * 3; g.absLat = la / a; g.lat = Math.asin(z / n) / D2R; g.lon = Math.atan2(y, x) / D2R;   // the world is about three times the size of Earth
    g.mana = mana / a; g.coast = coast / a; g.cold = cold / a; g.dry = dry / a; g.hot = hot / a; g.mount = mount / a;
    let nm; do nm = makeName(R); while (names.has(nm)); names.add(nm); g.name = nm;
    g.id = 'R' + g.idx;
    // farming productivity: temperate & tropical, wet coasts good; deserts and tundra poor
    g.fert = Math.max(0.06, (1.1 - 1.2 * g.cold - 0.9 * g.dry - 0.8 * g.mount + 0.3 * g.coast) * (0.7 + 0.6 * R()));
    g.ice = Math.max(0.05, Math.min(0.9, (g.absLat - 20) / 40));
    g.dom = 0.45 + R() * 0.85;
    g.ideaEarly = 0.8 + R() * 0.7; g.idea = 0.8 + R() * 0.7; g.inst = 0.002 + R() * 0.012;
  }
  // the best-placed region gets the richest wild crops; best institutions set the pace of history
  if (regions.length) {
    const byFert = regions.slice().sort((a, b) => (b.fert * b.area) - (a.fert * a.area));
    byFert[0].dom = 1.35;
    regions.reduce((a, b) => a.ideaEarly > b.ideaEarly ? a : b).ideaEarly = 1.5;
    regions.reduce((a, b) => a.idea > b.idea ? a : b).idea = 1.5;
  }
  // routes: shared borders on land; sea crossings by nearest coasts
  const links = [], key = new Set();
  for (let i = 0; i < land.length; i++) if (regionOf[i] >= 0) nb(i, j => {
    if (regionOf[j] >= 0 && regionOf[j] !== regionOf[i]) { const a = Math.min(regionOf[i], regionOf[j]), b = Math.max(regionOf[i], regionOf[j]); const k = a + ':' + b; if (!key.has(k)) { key.add(k); links.push({ a, b, km: 0 }); } }
  });
  const coastCells = regions.map(g => g.cells.filter(j => dist[j] === 1).filter((_, n) => n % 3 === 0));
  for (let a = 0; a < regions.length; a++) for (let b = a + 1; b < regions.length; b++) {
    if (key.has(a + ':' + b)) continue;
    let best = Infinity;
    for (const i of coastCells[a]) { const va = vec(...rc(i)); for (const j of coastCells[b]) { const vb = vec(...rc(j)); const d = Math.acos(Math.max(-1, Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]))) * R_KM; if (d < best) best = d; } }
    if (best < 2500) links.push({ a, b, km: Math.round(best) });
  }
  // where the people first appear: the richest warm region
  const warm = regions.filter(g => g.absLat < 30);
  const origin = (warm.length ? warm : regions).reduce((a, b) => a.fert * a.area > b.fert * b.area ? a : b);
  return { seed, ROWS, COLS, RES, lat: Array.from(lat), land, elev, seaLevel, dist, regionOf, plate: opts.present.plate, presentElev: opts.present.elev, presentPlates: opts.present.plates, presentSuper: opts.present.superName, regions: regions.map(({ cells, ...g }) => ({ ...g, cellCount: cells.length })), links, origin: origin.idx, landArea: landArea / 1e6 * 3 };
}

// Full pipeline: geological history → present-day world. Snapshots let the map replay the past.
const PEOPLE_AGE = 5800;                     // Myr: about when the first humans appear (life on this world was slowed by the war in Heaven)
// The whole pipeline, run as the World Sim runs: the myth first, up to the forging (piece 1); then the
// world's plates and the gods' history step together, each reading the other's dated state through ripples.
function build(opts, onProgress) {
  const until = opts.untilMyr ?? 7000;
  let W = null, T = null;
  if (G.Myth) {
    W = Myth.create(opts.seed, { step: opts.mythStep, warStep: opts.warStep });
    while (!W.worldForm && W.t < 9e9) Myth.advance(W, W.t + 1e8);
  }
  T = W && W.worldForm ? W.worldForm : 8.43e9;
  const s = Tectonics.create(opts.seed);
  Tectonics.snapshot(s);
  let present = null, used = new Set(), ri = 0;
  s.guide = { mode: null, rifts: [] };
  while (s.age < until) {
    if (W) {
      const now = T + s.age * 1e6;
      if (s.age % 50 === 0) Myth.reportPlates(W, now, { superName: s.superName, continents: Tectonics.continents(s) });
      Myth.advance(W, now + Tectonics.DT * 1e6);
      const rs = W.L.ripples;
      for (; ri < rs.length; ri++) { const r = rs[ri]; if (used.has(r.id)) continue; used.add(r.id); if (r.kind === 'steer') s.guide.mode = r.mode; if (r.kind === 'rift') s.guide.rifts.push(r.n); }
    }
    Tectonics.step(s);
    if (s.age === PEOPLE_AGE) present = snapNow(s);
    if (onProgress && s.age % 200 === 0) onProgress(s.age / until);
  }
  // Heaven does not stop when the map does: the gods' history runs on for as long as the world can bear life
  if (W) Myth.advance(W, T + (opts.heavenUntilMyr ?? 9500) * 1e6);
  const planet = generate({ ...opts, present });
  const out = { planet, snaps: s.snaps, events: s.events, peopleAge: PEOPLE_AGE, present, formAt: T };
  if (W) {
    out.myth = { ledger: Myth.ledger(W), ripples: W.L.ripples.filter(r => !['steer', 'rift'].includes(r.kind)), starAt: W.starAt, formAt: W.worldForm,
      heaven: W.snaps, summary: Myth.summary(W, T + PEOPLE_AGE * 1e6), demonsBy: W.under.demonsAt || null };
  }
  return out;
}
function snapNow(s) { Tectonics.snapshot(s); return s.snaps.pop(); }

G.Planet = { generate, build, ROWS, COLS, RES, makeName, rng, PEOPLE_AGE };
})(typeof window !== 'undefined' ? window : self);
