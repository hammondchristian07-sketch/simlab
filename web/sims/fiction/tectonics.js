// TECTONICS — Veyra's crust over geological time, under the same physics as Earth.
//
//   • The lithosphere is broken into rigid plates. Each plate rotates about its own Euler pole
//     at 2–11 cm/yr (0.2–1°/Myr), as Earth's plates do.
//   • Where plates pull apart, hot rock wells up: new ocean floor is born at mid-ocean ridges.
//     Ocean floor cools and sinks as it ages (depth ≈ 2.6 km + 0.33·√age, the half-space cooling law).
//   • Where plates converge, dense ocean floor dives under (subduction) and digs a trench;
//     the overriding edge grows volcanic arcs, which slowly add new continental crust.
//   • Continental crust is too buoyant to subduct: when two continents collide the crust
//     thickens and mountains rise (like the Himalaya), then the plates weld together.
//   • Large continents trap heat and eventually rift apart — the supercontinent cycle (~400–600 Myr).
//   • Erosion wears mountains down over ~250 million years.
// One step = 10 million years on a 2° grid. Snapshots every 100 Myr are kept for the map
// (the map renderer adds finer detail on top).
(function (G) {
'use strict';
const RES = 2, ROWS = 180 / RES, COLS = 360 / RES, N = ROWS * COLS, D2R = Math.PI / 180;
const DT = 10;                                // Myr per step
const SNAP_EVERY = 100;                       // Myr

function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SYL = ['ka', 'ra', 'lo', 'mi', 'th', 'ar', 'ven', 'sa', 'dor', 'el', 'nu', 'ish', 'tal', 'or', 'qe', 'zan', 'ri', 'mor', 'ae', 'lun', 'ca', 'ost', 'yr', 'bel', 'sin', 'ul', 'dra', 'eth', 'vo', 'gan'];
function makeName(R) { const n = 2 + Math.floor(R() * 2); let s = ''; for (let i = 0; i < n; i++) s += SYL[Math.floor(R() * SYL.length)]; return s[0].toUpperCase() + s.slice(1); }

// cell geometry
const VX = new Float32Array(N), VY = new Float32Array(N), VZ = new Float32Array(N), AREA = new Float32Array(N);
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const i = r * COLS + c, la = (90 - RES / 2 - r * RES) * D2R, lo = (-180 + RES / 2 + c * RES) * D2R;
  VX[i] = Math.cos(la) * Math.cos(lo); VY[i] = Math.cos(la) * Math.sin(lo); VZ[i] = Math.sin(la); AREA[i] = Math.cos(la);
}
const TOTAL_AREA = AREA.reduce((a, b) => a + b, 0);
function cellOf(x, y, z) {
  const la = Math.asin(Math.max(-1, Math.min(1, z))) / D2R, lo = Math.atan2(y, x) / D2R;
  const r = Math.min(ROWS - 1, Math.max(0, Math.floor((90 - la) / RES))), c = ((Math.floor((lo + 180) / RES) % COLS) + COLS) % COLS;
  return r * COLS + c;
}
function neighbours(i, f) { const r = (i / COLS) | 0, c = i % COLS; if (r > 0) f(i - COLS); if (r < ROWS - 1) f(i + COLS); f(r * COLS + (c + 1) % COLS); f(r * COLS + (c + COLS - 1) % COLS); }
function neighbours8(i, f) { const r = (i / COLS) | 0, c = i % COLS; for (let dr = -1; dr <= 1; dr++) { const rr = r + dr; if (rr < 0 || rr >= ROWS) continue; for (let dc = -1; dc <= 1; dc++) if (dr || dc) f(rr * COLS + (c + dc + COLS) % COLS); } }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// elevation (km) from crust properties
function elevation(cont, thick, oage, trench) {
  const ocean = -(2.6 + 0.33 * Math.sqrt(Math.min(oage, 200))) - (trench ? 3 : 0);
  const land = 0.7 + (thick - 1) * 4.2;
  // continental crust is buoyant: the continental slope is a sharp step, not a blend
  const t = Math.max(0, Math.min(1, (cont - 0.3) / 0.25)), wgt = t * t * (3 - 2 * t);
  return wgt * land + (1 - wgt) * ocean;
}

function create(seed) {
  const R = rng(seed * 104729 + 7);
  const s = {
    R, age: 0, plate: new Int16Array(N), cont: new Float32Array(N), thick: new Float32Array(N).fill(1),
    oage: new Float32Array(N), trench: new Uint8Array(N), plates: [], events: [], snaps: [], names: new Set(),
    lastRift: -1e9, superName: null, superSince: null, nextPlateId: 0,
  };
  // Voronoi plates with ragged edges
  const n0 = 11, seeds = [];
  for (let k = 0; k < n0; k++) { const z = R() * 2 - 1, t = R() * 2 * Math.PI, q = Math.sqrt(1 - z * z); seeds.push([q * Math.cos(t), q * Math.sin(t), z]); s.plates.push(newPlate(s)); }
  for (let i = 0; i < N; i++) {
    let best = 0, bd = -9;
    const jit = 0.08 * Math.sin(VX[i] * 9.1 + VY[i] * 7.3) * Math.cos(VZ[i] * 8.7 - VX[i] * 5.1);
    for (let k = 0; k < n0; k++) { const d = VX[i] * seeds[k][0] + VY[i] * seeds[k][1] + VZ[i] * seeds[k][2] + jit * (k % 2 ? 1 : -1); if (d > bd) { bd = d; best = k; } }
    s.plate[i] = s.plates[best].id; s.oage[i] = R() * 120;
  }
  // a handful of ancient cratons — the seeds of continents
  for (let k = 0; k < 7; k++) {
    const z = (R() * 2 - 1) * 0.8, t = R() * 2 * Math.PI, q = Math.sqrt(1 - z * z), cv = [q * Math.cos(t), q * Math.sin(t), z], rad = Math.cos((3 + R() * 5) * D2R);
    for (let i = 0; i < N; i++) if (VX[i] * cv[0] + VY[i] * cv[1] + VZ[i] * cv[2] > rad) { s.cont[i] = 1; s.thick[i] = 1.08; }
  }
  return s;
}
function newPlate(s, axis, w) {
  const R = s.R;
  if (!axis) { const z = R() * 2 - 1, t = R() * 2 * Math.PI, q = Math.sqrt(1 - z * z); axis = [q * Math.cos(t), q * Math.sin(t), z]; }
  let nm; do nm = makeName(R); while (s.names.has(nm)); s.names.add(nm);
  return { id: s.nextPlateId++, axis, w: w ?? (0.0035 + R() * 0.0135) * (R() < 0.5 ? -1 : 1), name: nm };   // rad/Myr
}
const plateById = (s, id) => s.plates.find(p => p.id === id);

function step(s) {
  const P = new Map(s.plates.map(p => [p.id, p]));
  const nPlate = new Int16Array(N).fill(-1), nCont = new Float32Array(N), nThick = new Float32Array(N).fill(1), nOage = new Float32Array(N), nTrench = new Uint8Array(N);
  const hit = new Uint8Array(N), collide = new Map();
  // forward-move every cell with its plate (Rodrigues rotation)
  const rot = new Map();
  for (const p of s.plates) { const a = p.w * DT, k = p.axis; rot.set(p.id, [Math.cos(a), Math.sin(a), k]); }
  for (let j = 0; j < N; j++) {
    const [ca, sa, k] = rot.get(s.plate[j]);
    const vx = VX[j], vy = VY[j], vz = VZ[j], kd = k[0] * vx + k[1] * vy + k[2] * vz;
    const cx = k[1] * vz - k[2] * vy, cy = k[2] * vx - k[0] * vz, cz = k[0] * vy - k[1] * vx;
    const x = vx * ca + cx * sa + k[0] * kd * (1 - ca), y = vy * ca + cy * sa + k[1] * kd * (1 - ca), z = vz * ca + cz * sa + k[2] * kd * (1 - ca);
    const d = cellOf(x, y, z);
    if (!hit[d]) { hit[d] = 1; nPlate[d] = s.plate[j]; nCont[d] = s.cont[j]; nThick[d] = s.thick[j]; nOage[d] = s.oage[j]; continue; }
    if (nPlate[d] === s.plate[j]) { if (s.cont[j] > nCont[d]) { nCont[d] = s.cont[j]; nThick[d] = Math.max(nThick[d], s.thick[j]); } continue; }
    // two plates meet in one place
    const aC = nCont[d] >= 0.5, bC = s.cont[j] >= 0.5;
    if (aC && bC) {                                   // continent–continent: crust piles up into mountains
      nThick[d] = Math.min(2.3, Math.max(nThick[d], s.thick[j]) + 0.12);
      const key = Math.min(nPlate[d], s.plate[j]) + ':' + Math.max(nPlate[d], s.plate[j]); collide.set(key, (collide.get(key) || 0) + 1);
    } else if (aC || bC) {                            // ocean dives under continent: trench + volcanic arc
      if (bC) { nPlate[d] = s.plate[j]; nCont[d] = s.cont[j]; nThick[d] = s.thick[j]; nOage[d] = s.oage[j]; }
      nThick[d] = Math.min(1.7, nThick[d] + 0.015); nTrench[d] = 2;
    } else {                                          // ocean–ocean: the older, denser slab sinks; island arc grows
      if (s.oage[j] < nOage[d]) { nPlate[d] = s.plate[j]; nCont[d] = s.cont[j]; nThick[d] = s.thick[j]; nOage[d] = s.oage[j]; }
      nTrench[d] = 1;
    }
  }
  // fill the grid: holes inside a plate are copied from neighbours; true gaps are new ocean floor at a ridge
  for (let i = 0; i < N; i++) {
    if (hit[i]) continue;
    const cnt = new Map(); let src = -1, best = 0;
    neighbours8(i, j => { if (hit[j] === 1) { const p = nPlate[j], c = (cnt.get(p) || 0) + 1; cnt.set(p, c); if (c > best) { best = c; src = j; } } });
    if (src >= 0 && best >= 3 && (cnt.size === 1 || best >= 5)) { hit[i] = 3; nPlate[i] = nPlate[src]; nCont[i] = nCont[src]; nThick[i] = nThick[src]; nOage[i] = nOage[src]; }
    else { hit[i] = 2; nPlate[i] = src >= 0 ? nPlate[src] : s.plate[i]; nCont[i] = 0; nThick[i] = 1; nOage[i] = 0; }   // mid-ocean ridge
  }
  // arcs next to trenches slowly build continents; erosion; ocean floor ages
  // how much continental crust exists vs. the slow growth seen on Earth (~5% → ~38% of the surface by 2.5 Gyr)
  let cArea = 0; for (let i = 0; i < N; i++) if (nCont[i] >= 0.5) cArea += AREA[i];
  const target = 0.05 + 0.31 * Math.min(1, s.age / 2500), deficit = target - cArea / TOTAL_AREA, growth = Math.max(0.2, Math.min(4, target / Math.max(0.01, cArea / TOTAL_AREA))) ** 2;
  for (let i = 0; i < N; i++) {
    if (nTrench[i] === 2) neighbours8(i, j => { if (nPlate[j] === nPlate[i] && nCont[j] < 1) nCont[j] = Math.min(1, nCont[j] + 0.03 * growth); });
    if (nTrench[i] === 1) nCont[i] = Math.min(1, nCont[i] + 0.02 * growth);
    // sediments and accreted island terranes widen continental margins when crust is scarce
    if (deficit > 0.02 && nCont[i] < 0.5 && nTrench[i] === 0) { let nb = 0; neighbours(i, j => { if (nCont[j] >= 0.5 && nPlate[j] === nPlate[i]) nb++; }); if (nb >= 2) nCont[i] = Math.min(1, nCont[i] + Math.min(0.25, deficit * 3)); }
    nThick[i] = 1 + (nThick[i] - 1) * Math.exp(-DT / 250);
    if (nCont[i] < 0.5) nOage[i] += DT;
  }
  s.plate = nPlate; s.cont = nCont; s.thick = nThick; s.oage = nOage; s.trench = nTrench;
  s.age += DT;
  tidyPlates(s);
  plateDynamics(s, collide);
  if (s.age % SNAP_EVERY === 0) { snapshot(s); landmasses(s); }
}

// Plates are rigid slabs: remove stray specks and keep every plate in one connected piece
function tidyPlates(s) {
  const pl = s.plate, out = Int16Array.from(pl);
  for (let i = 0; i < N; i++) {
    const cnt = new Map(); let best = pl[i], bc = 0;
    neighbours8(i, j => { const c = (cnt.get(pl[j]) || 0) + 1; cnt.set(pl[j], c); if (c > bc) { bc = c; best = pl[j]; } });
    if ((cnt.get(pl[i]) || 0) <= 2 && bc >= 5) out[i] = best;
  }
  s.plate = out;
  if (s.age % 50) return;
  const seen = new Int32Array(N).fill(-1), comps = [];
  for (let i = 0; i < N; i++) if (seen[i] < 0) {
    const p = s.plate[i], q = [i], id = comps.length; seen[i] = id; let a = 0;
    for (let k = 0; k < q.length; k++) { a += AREA[q[k]]; neighbours(q[k], j => { if (seen[j] < 0 && s.plate[j] === p) { seen[j] = id; q.push(j); } }); }
    comps.push({ p, a, cells: q });
  }
  const biggest = new Map(); for (const c of comps) if (!biggest.has(c.p) || biggest.get(c.p).a < c.a) biggest.set(c.p, c);
  for (const c of comps) {
    if (biggest.get(c.p) === c) continue;
    const cnt = new Map();                                   // a stray fragment joins the plate around it
    for (const i of c.cells) neighbours(i, j => { if (s.plate[j] !== c.p) cnt.set(s.plate[j], (cnt.get(s.plate[j]) || 0) + 1); });
    let to = c.p, bc = 0; for (const [p, n] of cnt) if (n > bc) { bc = n; to = p; }
    for (const i of c.cells) s.plate[i] = to;
  }
  const alive = new Set(s.plate); s.plates = s.plates.filter(p => alive.has(p.id));
}

// ---- the gods' hands on the plates (ripples from the myth): they can only steer what the world already does ----
function guide(s) {
  const g = s.guide; if (!g) return;
  if (g.rifts && g.rifts.length) { g.rifts.shift(); const contBy = new Map(); for (let i = 0; i < N; i++) if (s.cont[i] >= 0.5) contBy.set(s.plate[i], (contBy.get(s.plate[i]) || 0) + AREA[i]); let best = null, bc = 0; for (const [p, a] of contBy) if (a > bc) { bc = a; best = p; } if (best != null) split(s, best, true, true); }
  if (!g.mode || g.mode === 'none' || g.mode === 'hold') return;
  // continental centroid of each plate and of all continents
  const cen = new Map(); let gx = 0, gy = 0, gz = 0;
  for (let i = 0; i < N; i++) if (s.cont[i] >= 0.5) { const p = s.plate[i], a = AREA[i]; const c = cen.get(p) || [0, 0, 0, 0]; c[0] += VX[i] * a; c[1] += VY[i] * a; c[2] += VZ[i] * a; c[3] += a; cen.set(p, c); gx += VX[i] * a; gy += VY[i] * a; gz += VZ[i] * a; }
  const gn = Math.hypot(gx, gy, gz) || 1; gx /= gn; gy /= gn; gz /= gn;
  const k = g.mode === 'assemble' ? 0.12 : 0.05, sign = g.mode === 'assemble' ? 1 : -1;
  for (const p of s.plates) {
    const c = cen.get(p.id); if (!c || c[3] < 0.004 * TOTAL_AREA) continue;
    const cp = norm([c[0], c[1], c[2]]), d = gx * cp[0] + gy * cp[1] + gz * cp[2];
    const t = norm([gx - d * cp[0], gy - d * cp[1], gz - d * cp[2]]);
    if (!isFinite(t[0])) continue;
    const want = norm(cross(cp, t).map(x => x * sign));   // rotation that moves the continent toward (or away from) the others
    const w = p.axis.map(x => x * p.w), target = want.map(x => x * Math.max(0.006, Math.abs(p.w)));
    const nw = [w[0] + (target[0] - w[0]) * k, w[1] + (target[1] - w[1]) * k, w[2] + (target[2] - w[2]) * k], m = Math.hypot(...nw) || 1e-4;
    p.axis = [nw[0] / m, nw[1] / m, nw[2] / m]; p.w = m;
  }
}
// large continents (≥ 2.5% of the surface each)
function continents(s) {
  const land = new Uint8Array(N); for (let i = 0; i < N; i++) if (elevation(s.cont[i], s.thick[i], s.oage[i], 0) > 0) land[i] = 1;
  const seen = new Uint8Array(N); let n = 0;
  for (let i = 0; i < N; i++) if (land[i] && !seen[i]) { let a = 0; const q = [i]; seen[i] = 1; for (let k = 0; k < q.length; k++) { a += AREA[q[k]]; neighbours(q[k], j => { if (land[j] && !seen[j]) { seen[j] = 1; q.push(j); } }); } if (a > 0.025 * TOTAL_AREA) n++; }
  return n;
}

function plateDynamics(s, collide) {
  guide(s);
  const R = s.R;
  // continents that keep colliding weld into one plate (a suture zone with mountains)
  s.coll = s.coll || new Map();
  for (const [key, v] of s.coll) s.coll.set(key, v * 0.7);                  // collisions must be sustained
  for (const [key, n] of collide) s.coll.set(key, (s.coll.get(key) || 0) + n);
  for (const [key, n] of [...s.coll]) {
    if (key[0] === 'm') continue;
    const [a, b] = key.split(':').map(Number), A = plateById(s, a), B = plateById(s, b);
    if (!A || !B) { s.coll.delete(key); continue; }
    const fresh = s.young && s.young.get(key) > s.age;          // daughters of a recent rift can't re-weld yet
    if (fresh) { s.coll.delete(key); continue; }
    if (n > 25 && !s.coll.has('m' + key) && s.age - (s.lastOrogeny ?? -1e9) >= 100) { s.coll.set('m' + key, 1); s.lastOrogeny = s.age; s.events.push({ age: s.age, icon: '🏔️', text: `Continents on the ${A.name} and ${B.name} plates collide — a mountain range begins to rise` }); }
    if (n < 90 || (s.guide && s.guide.mode === 'keep')) continue;
    s.coll.delete(key);
    const areaA = s.plate.reduce((x, p, i) => x + (p === a ? AREA[i] : 0), 0), areaB = s.plate.reduce((x, p, i) => x + (p === b ? AREA[i] : 0), 0);
    const [keep, gone] = areaA >= areaB ? [A, B] : [B, A];
    for (let i = 0; i < N; i++) if (s.plate[i] === gone.id) s.plate[i] = keep.id;
    keep.w *= 0.7;
    s.plates = s.plates.filter(p => p !== gone);
    s.events.push({ age: s.age, icon: '🪨', text: `The ${A.name} and ${B.name} plates weld together along their mountain belt` });
    break;
  }
  // a little drift in every plate's motion; big continental plates slow down
  for (const p of s.plates) {
    p.axis = norm([p.axis[0] + (R() - 0.5) * 0.04, p.axis[1] + (R() - 0.5) * 0.04, p.axis[2] + (R() - 0.5) * 0.04]);
    p.w = Math.sign(p.w) * Math.min(0.018, Math.max(0.002, Math.abs(p.w) * (1 + (R() - 0.5) * 0.06)));
  }
  // rifting: a plate carrying most of the world's continents splits (the supercontinent cycle)
  const contBy = new Map(), areaBy = new Map(); let contTotal = 0;
  for (let i = 0; i < N; i++) { const p = s.plate[i]; areaBy.set(p, (areaBy.get(p) || 0) + AREA[i]); if (s.cont[i] >= 0.5) { contBy.set(p, (contBy.get(p) || 0) + AREA[i]); contTotal += AREA[i]; } }
  let biggest = null, bc = 0; for (const [p, a] of contBy) if (a > bc) { bc = a; biggest = p; }
  const tooBig = biggest != null && bc > 0.45 * contTotal && s.age - (s.lastContRift ?? -1e9) > 250;
  const tooFew = s.plates.length < 7;
  const randomRift = R() < DT / 600;
  const bySize = [...areaBy.entries()].sort((a, b) => b[1] - a[1]);
  const huge = bySize[0][1] > 0.4 * TOTAL_AREA;            // no real plate covers that much of a planet
  if (tooBig && !(s.guide && ['hold', 'keep', 'assemble'].includes(s.guide.mode))) split(s, biggest, true);
  else if (huge || tooFew || randomRift) {
    // a new spreading ridge opens through the ocean floor of a big plate
    const oceanic = bySize.filter(([p]) => (contBy.get(p) || 0) < 0.25 * areaBy.get(p));
    const pick = huge || !oceanic.length || bySize[0][1] > 0.2 * TOTAL_AREA ? bySize[0][0] : oceanic[0][0];
    split(s, pick, false);
  }
  // keep the number of plates sensible: tiny plates are swallowed by a neighbour
  if (s.plates.length > 16) {
    const smallest = [...areaBy.entries()].filter(([p]) => s.plates.some(q => q.id === p)).sort((a, b) => a[1] - b[1])[0][0];
    let nb = null; for (let i = 0; i < N && nb == null; i++) if (s.plate[i] === smallest) neighbours(i, j => { if (s.plate[j] !== smallest) nb = s.plate[j]; });
    if (nb != null) { for (let i = 0; i < N; i++) if (s.plate[i] === smallest) s.plate[i] = nb; s.plates = s.plates.filter(p => p.id !== smallest); }
  }
}

function split(s, pid, continental, byGods) {
  const R = s.R, old = plateById(s, pid); if (!old) return;
  // split through the plate's continental (or overall) centre along a random great circle
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < N; i++) if (s.plate[i] === pid && (continental ? s.cont[i] >= 0.5 : s.cont[i] < 0.5)) { cx += VX[i] * AREA[i]; cy += VY[i] * AREA[i]; cz += VZ[i] * AREA[i]; }
  if (Math.hypot(cx, cy, cz) < 1e-9) for (let i = 0; i < N; i++) if (s.plate[i] === pid) { cx += VX[i]; cy += VY[i]; cz += VZ[i]; }
  const c = norm([cx, cy, cz]);
  const t = norm(cross(c, [R() - 0.5, R() - 0.5, R() - 0.5]));            // a direction perpendicular to c
  const n = t;                                                              // plane through c with normal n
  const A = newPlate(s, null, 0), B = newPlate(s, null, 0);
  // give the halves rotations that pull them apart at the rift: ω± = ω ± (c × n)·speed
  const base = old.axis.map(x => x * old.w), d = cross(c, n), sp = 0.006 + R() * 0.006;
  const wA = [base[0] + d[0] * sp, base[1] + d[1] * sp, base[2] + d[2] * sp], wB = [base[0] - d[0] * sp, base[1] - d[1] * sp, base[2] - d[2] * sp];
  const set = (P, w) => { const m = Math.hypot(...w) || 1e-4; P.axis = [w[0] / m, w[1] / m, w[2] / m]; P.w = m; };
  set(A, wA); set(B, wB);
  for (let i = 0; i < N; i++) if (s.plate[i] === pid) s.plate[i] = (VX[i] * n[0] + VY[i] * n[1] + VZ[i] * n[2]) >= 0 ? B.id : A.id;
  s.plates = s.plates.filter(p => p.id !== pid).concat([A, B]);
  s.lastRift = s.age; if (continental) s.lastContRift = s.age;
  s.young = s.young || new Map(); s.young.set(Math.min(A.id, B.id) + ':' + Math.max(A.id, B.id), s.age + 300);
  if (continental && !byGods) s.events.push({ age: s.age, icon: '🌋', text: s.superName ? (s.riftedSuper === s.superName ? `${s.superName} keeps breaking up — another ocean opens between the ${A.name} and ${B.name} plates` : (s.riftedSuper = s.superName, `${s.superName} begins to rift apart — a new ocean opens between the ${A.name} and ${B.name} plates`)) : `A great rift splits the ${old.name} plate into the ${A.name} and ${B.name} plates` });
}

// find continents: name a supercontinent when most land joins up, note when it breaks
function landmasses(s) {
  const land = new Uint8Array(N); let total = 0;
  for (let i = 0; i < N; i++) if (elevation(s.cont[i], s.thick[i], s.oage[i], 0) > 0) { land[i] = 1; total += AREA[i]; }
  const seen = new Uint8Array(N); let biggest = 0;
  for (let i = 0; i < N; i++) if (land[i] && !seen[i]) {
    let a = 0; const q = [i]; seen[i] = 1;
    for (let k = 0; k < q.length; k++) { a += AREA[q[k]]; neighbours(q[k], j => { if (land[j] && !seen[j]) { seen[j] = 1; q.push(j); } }); }
    biggest = Math.max(biggest, a);
  }
  const frac = total ? biggest / total : 0;
  s.landFrac = total / TOTAL_AREA;
  if (frac > 0.72 && !s.superName && total / TOTAL_AREA > 0.12) { s.superName = makeName(s.R); s.superSince = s.age; s.events.push({ age: s.age, icon: '🧩', text: `The continents crowd together into a supercontinent: ${s.superName}` }); }
  else if (s.superName && frac < 0.45) { s.events.push({ age: s.age, icon: '🧭', text: `${s.superName} has broken apart into separate continents` }); s.superName = null; }
}

function snapshot(s) {
  const elev = new Int8Array(N), plate = new Int8Array(N);
  const ids = new Map(s.plates.map((p, k) => [p.id, k]));
  for (let i = 0; i < N; i++) { elev[i] = Math.max(-127, Math.min(127, Math.round(elevation(s.cont[i], s.thick[i], s.oage[i], s.trench[i]) * 18))); plate[i] = ids.get(s.plate[i]) ?? 0; }
  s.snaps.push({ age: s.age, elev, plate, plates: s.plates.map(p => ({ name: p.name, w: [p.axis[0] * p.w, p.axis[1] * p.w, p.axis[2] * p.w] })), landFrac: s.landFrac ?? 0, superName: s.superName });
}

// run the whole history (Myr) with a progress callback; returns snapshots and events
function run(seed, untilMyr, onProgress) {
  const s = create(seed);
  snapshot(s); landmasses(s);
  while (s.age < untilMyr) { step(s); if (onProgress && s.age % 100 === 0) onProgress(s.age / untilMyr, s); }
  return s;
}

// ---- boundaries and mana ----
// Each boundary cell is classed by the two plates' relative motion: colliding (1), spreading (2), sliding (3)
function boundaryTypes(snap) {
  if (snap._bt) return snap._bt;
  const bt = new Uint8Array(N), W = snap.plates.map(p => p.w);
  for (let cell = 0; cell < N; cell++) {
    const r = (cell / COLS) | 0, c = cell % COLS, p = snap.plate[cell];
    let other = -1;
    for (const j of [r > 0 ? cell - COLS : -1, r < ROWS - 1 ? cell + COLS : -1, r * COLS + (c + 1) % COLS, r * COLS + (c + COLS - 1) % COLS]) if (j >= 0 && snap.plate[j] !== p) { other = j; break; }
    if (other < 0 || !W[p] || !W[snap.plate[other]]) continue;
    const wa = W[p], wb = W[snap.plate[other]], x = VX[cell], y = VY[cell], z = VZ[cell];
    const rw = [wb[0] - wa[0], wb[1] - wa[1], wb[2] - wa[2]], v = [rw[1] * z - rw[2] * y, rw[2] * x - rw[0] * z, rw[0] * y - rw[1] * x];
    const dir = [VX[other] - x, VY[other] - y, VZ[other] - z], dl = Math.hypot(...dir) || 1, vl = Math.hypot(...v) || 1e-9;
    const dot = (v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2]) / dl / vl;
    bt[cell] = dot < -0.3 ? 1 : dot > 0.3 ? 2 : 3;
  }
  return snap._bt = bt;
}
// MANA in the planet. The mana bound into Veyra as it formed sank with the heavy rock into the
// deep interior. It escapes where the crust is broken or thin: spreading ridges (it wells up with
// new crust), volcanic arcs over subducting slabs, sliding faults (weakly) and mantle hotspots.
// The result is a network of ley lines that moves as the plates move. Values: 0 (dead) … ~1.5.
function manaField(snap, seed) {
  if (snap._mana) return snap._mana;
  const bt = boundaryTypes(snap), f = new Float32Array(N), SRC = [0, 0.8, 1, 0.35];
  for (let i = 0; i < N; i++) f[i] = SRC[bt[i]];
  const k = Math.exp(-1 / 1.7);                 // falls off over ~1.7 cells (~380 km) from the seam
  for (let pass = 0; pass < 7; pass++) for (let i = 0; i < N; i++) { let m = f[i]; neighbours(i, j => { if (f[j] * k > m) m = f[j] * k; }); f[i] = m; }
  // hotspots: fixed in the deep mantle, so plates drift over them
  const R = rng((seed | 0) * 97 + 13), hs = [];
  for (let h = 0; h < 7; h++) { const z = R() * 2 - 1, a = R() * 2 * Math.PI, q = Math.sqrt(1 - z * z); hs.push([q * Math.cos(a), q * Math.sin(a), z, 0.6 + 0.7 * R()]); }
  for (let i = 0; i < N; i++) {
    let hot = 0; for (const [x, y, z, s] of hs) { const d = Math.acos(Math.max(-1, Math.min(1, x * VX[i] + y * VY[i] + z * VZ[i]))); hot = Math.max(hot, s * Math.exp(-d * d / 0.006)); }
    f[i] = Math.min(1.5, 0.06 + f[i] + hot);
  }
  snap._hotspots = hs;
  return snap._mana = f;
}

G.Tectonics = { continents, boundaryTypes, manaField, create, step, run, snapshot, ROWS, COLS, N, DT, SNAP_EVERY, VX, VY, VZ, AREA, elevation, cellOf };
})(typeof window !== 'undefined' ? window : self);
