// PLANET — generates an Earth-like world from a seed: continents, oceans, climate zones,
// and the regions its people will spread across (with land and sea routes between them).
// Everything is deterministic for a given seed, so the same world comes back every run.
(function (G) {
'use strict';
const RES = 2;                                  // degrees per cell
const ROWS = 180 / RES, COLS = 360 / RES;
const R_KM = 6371;
const D2R = Math.PI / 180;

function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// 3-D value noise (smooth, seeded) sampled on the sphere
function makeNoise(R) {
  const P = new Uint16Array(512), V = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; V[i] = R() * 2 - 1; }
  for (let i = 255; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const h = (x, y, z) => V[P[P[P[x & 255] + (y & 255)] + (z & 255)]];
  const s = t => t * t * (3 - 2 * t);
  const n = (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = s(x - xi), yf = s(y - yi), zf = s(z - zi);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), xf), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf), yf),
             l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf), yf), zf);
  };
  return (x, y, z) => { let a = 0, f = 1.3, amp = 1; for (let o = 0; o < 6; o++) { a += amp * n(x * f + 11.1 * o, y * f + 7.3 * o, z * f + 3.7 * o); f *= 2.03; amp *= 0.5; } return a; };
}

const SYL = ['ka', 'ra', 'lo', 'mi', 'th', 'ar', 'ven', 'sa', 'dor', 'el', 'nu', 'ish', 'tal', 'or', 'qe', 'zan', 'ri', 'mor', 'ae', 'lun', 'ca', 'ost', 'yr', 'bel', 'ka', 'sin', 'ul', 'dra', 'eth', 'vo'];
function makeName(R) { const n = 2 + Math.floor(R() * 2); let s = ''; for (let i = 0; i < n; i++) s += SYL[Math.floor(R() * SYL.length)]; return s[0].toUpperCase() + s.slice(1); }

function generate(opts) {
  const seed = opts.seed | 0, landFrac = opts.landFraction ?? 0.29, nRegions = opts.regions ?? 10;
  const R = rng(seed * 7919 + 13), noise = makeNoise(R);
  // elevation field
  const elev = new Float32Array(ROWS * COLS), lat = new Float32Array(ROWS), area = new Float32Array(ROWS);
  for (let r = 0; r < ROWS; r++) { lat[r] = 90 - RES / 2 - r * RES; area[r] = (RES * D2R * R_KM) ** 2 * Math.cos(lat[r] * D2R); }
  const vec = (r, c) => { const la = lat[r] * D2R, lo = (-180 + RES / 2 + c * RES) * D2R; return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const [x, y, z] = vec(r, c); elev[r * COLS + c] = noise(x, y, z) - 0.12 * Math.abs(z); }
  // sea level chosen so the requested fraction of the surface is land (area-weighted)
  const order = Array.from(elev.keys()).sort((a, b) => elev[b] - elev[a]);
  const total = area.reduce((a, x) => a + x * COLS, 0);
  let acc = 0, seaLevel = 0;
  for (const i of order) { acc += area[Math.floor(i / COLS)]; if (acc >= total * landFrac) { seaLevel = elev[i]; break; } }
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
  const names = new Set();
  for (const g of regions) {
    let a = 0, la = 0, coast = 0, x = 0, y = 0, z = 0, hot = 0, cold = 0, dry = 0;
    for (const j of g.cells) {
      const r = Math.floor(j / COLS), ca = area[r], L = Math.abs(lat[r]);
      a += ca; la += L * ca; if (dist[j] <= 2) coast += ca;
      if (L < 15) hot += ca; if (L > 55) cold += ca; if (L > 15 && L < 35 && dist[j] > 4) dry += ca;
      const v = vec(r, j % COLS); x += v[0] * ca; y += v[1] * ca; z += v[2] * ca;
    }
    const n = Math.hypot(x, y, z);
    g.area = a / 1e6; g.absLat = la / a; g.lat = Math.asin(z / n) / D2R; g.lon = Math.atan2(y, x) / D2R;
    g.coast = coast / a; g.cold = cold / a; g.dry = dry / a; g.hot = hot / a;
    let nm; do nm = makeName(R); while (names.has(nm)); names.add(nm); g.name = nm;
    g.id = 'R' + g.idx;
    // farming productivity: temperate & tropical, wet coasts good; deserts and tundra poor
    g.fert = Math.max(0.06, (1.1 - 1.2 * g.cold - 0.9 * g.dry + 0.3 * g.coast) * (0.7 + 0.6 * R()));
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
  return { seed, ROWS, COLS, RES, lat: Array.from(lat), land, elev, seaLevel, dist, regionOf, regions: regions.map(({ cells, ...g }) => ({ ...g, cellCount: cells.length })), links, origin: origin.idx, landArea: landArea / 1e6 };
}

G.Planet = { generate, ROWS, COLS, RES, makeName, rng };
})(typeof window !== 'undefined' ? window : self);
