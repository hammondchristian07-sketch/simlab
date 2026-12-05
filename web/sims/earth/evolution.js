// EVOLUTION — a minor simulation inside the World. One step is 10,000 years. Started by the World when life begins.
//
// The one rule: it must follow the natural process of evolution. Nothing here is scripted. There is no list of what
// will live or when. There are only lines of descent (each one a kind of living thing, standing for many species),
// and five things that happen to them, step after step:
//   VARIATION      every daughter line differs a little from its parent, by chance
//   INHERITANCE    and keeps everything else its parent had
//   SELECTION      lines that fit the world as it is (its heat, its air, its food, its hunters) last longer and leave
//                  more daughters; within a line, each trait moves toward what pays and away from what costs
//   DRIFT          traits also wander by chance alone
//   ISOLATION      lines split, sooner where land and sea are broken up, and only where there is room to live
//   and EXTINCTION every line ends, sooner if it fits badly, is crowded out, starves, or is caught by a catastrophe
// What the World gives: temperature, carbon dioxide, light, the breaking and joining of the lands, catastrophes, and
// the mana in the veins. What Evolution gives back: the oxygen in the air (made by the living, so it rises only as
// far as they carry it), how much is alive, and, if a line ever comes to it, a mind.
// THE PACE (rule 8: evolution runs at the Earth's own pace). A great step (a complex cell, a body, nerves, life on
// land, flight) cannot be taken in one jump. A line has to be READY for it, and readiness builds slowly, and only
// while the world makes the step worth taking (no ozone, no reason to stand the dry land). How long each readiness
// takes is set from the Earth's own record. Whether the step is then taken, by which line, into which empty place,
// and what becomes of it afterwards, is left to the process.
(function (G) {
'use strict';
const STEP = 1e4, MY = 1e6, SUB = 10;
const DEEP = 0, SEA = 1, LAND = 2, AIR = 3, CHEMO = 0, PHOTO = 1, OXY = 2, EAT = 3;
const NSC = 15, NROLE = 6, NBIN = 4 * NROLE * NSC;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const E = {
  SIZE: [[-13, -10.6], [-10.4, -5.6], [-5.4, 3.4], [-4.9, 8.6]],       // body mass by grade, as log10 of grams
  O2: [0, 0.1, 0.2, 3],                // % of the air a line needs before it can begin toward grade 1, 2, 3
  READY: { photo: 300, oxy: 500, g1: 700, g2: 500, g3: 60, landPlant: 200, landAnimal: 50, wing: 80, nerve: 575 },   // million years of readiness for each step, from the Earth's record
  LANDO2: 2,                           // % oxygen for an ozone screen thick enough to live under on land
  SPLIT: [0.0004, 0.0008, 0.002, 0.004],       // chance a line tries to split, per step, by grade
  END: [0.00003, 0.00006, 0.0004, 0.0025],      // chance a well-fitted, uncrowded line ends, per step, by grade
  TRACK: [0.2, 0.1, 0.02, 0.01],       // how fast a line's best temperature follows the climate, per step, by grade
  R: 0.002,                            // how fast selection moves a trait, per step
  NEARVEIN: 0.06,                      // chance a daughter line settles on the veins (times the mana in them)
  NUT0: 0.08, NUTRAMP: 220,            // nutrients in the sea before the great continent breaks, and the million years it takes them to rise
  SINK: 450,                           // million years for a sea full of oxygen-makers to fill the rocks' appetite for oxygen
  MIND: { brain: 0.9, hands: 0.6, social: 0.5 },
  PLANT: 0.0003,                       // a line of plants or seaweeds ends far more rarely than a line of animals
  REF: 120                             // animal lines when the world is as rich as the Earth is today (Diversity = 100)
};
// the great steps, with the dates they have on the real Earth (millions of years ago), so a run can be set beside it
const MILESTONES = [
  { id: 'photo', ma: 3400, icon: '🌱', text: 'Some microbes have come up from the deep vents into the sunlit water and begun to live on light' },
  { id: 'cyano', ma: 2900, icon: '🫧', text: 'A line of light-eating microbes has found how to split water. Oxygen is its waste, and for now the rocks and the sea soak all of it up' },
  { id: 'goe', ma: 2430, icon: '💨', big: true, text: 'The rocks and the sea can take up no more oxygen, and it begins to gather in the air. To most of the old microbes it is poison' },
  { id: 'eukaryotes', ma: 1650, icon: '🧫', big: true, text: 'One cell has taken another inside itself and kept it alive, as a helper that burns oxygen. This is the first complex cell, far larger than any microbe' },
  { id: 'bodies', ma: 1050, icon: '🧬', text: 'Complex cells have begun to stay together after they divide, and to share the work between them: the first bodies of many cells' },
  { id: 'noe', ma: 630, icon: '💨', text: 'Oxygen has risen again, to the level that a body with muscles needs' },
  { id: 'ediacaran', ma: 575, icon: '🪼', text: 'The first animals: bodies with nerves and muscle, that move by their own will' },
  { id: 'cambrian', ma: 538.8, icon: '🦐', big: true, text: 'Animals have spread into every way of making a living in the sea: grazers, hunters, eaters of anything. Hunters and hunted now drive each other, to size and to speed' },
  { id: 'landplants', ma: 470, icon: '🌿', big: true, text: 'The first plants have taken hold on land, on shores that the ozone now screens from the worst of the sun' },
  { id: 'landanimals', ma: 425, icon: '🦎', big: true, text: 'Animals have followed the plants out of the water' },
  { id: 'forests', ma: 385, icon: '🌳', text: 'Plants with wood now stand tall enough to shade one another: the first forests. Their roots break rock into soil' },
  { id: 'flight', ma: 325, icon: '🪶', text: 'Animals have taken to the air' },
  { id: 'warmblood', ma: 225, icon: '🐁', text: 'Some animals now burn their food to keep their own heat. It costs them many times the food, and it frees them from the weather' },
  { id: 'hands', ma: 56, icon: '🐒', text: 'In the forests, some animals have hands that grasp' }
];
const HOMES = ['the deep sea', 'the sunlit sea', 'the land', 'the air'];

// ---- what a line is called, in plain words -------------------------------------------------------------
function kindBase(home, feed, g, warm) {
  const where = home === LAND ? ' of the land' : '';
  if (g === 0) return (feed === CHEMO ? 'microbes that live on the chemistry of the rock' : feed === PHOTO ? 'microbes that live on light' : feed === OXY ? 'oxygen-making microbes' : 'microbes that eat other microbes') + (feed === CHEMO ? '' : where);
  if (g === 1) return (feed === EAT ? 'hunting cells' : 'single-celled algae') + where;
  if (g === 2) return feed === EAT ? 'soft animals without nerves' + where : home === LAND ? 'mosses and low plants' : 'seaweeds';
  if (feed !== EAT) return home === LAND ? 'woody plants' : 'great seaweeds';
  return (warm ? 'warm-blooded ' : '') + (home <= SEA ? 'sea animals' : home === LAND ? 'land animals' : 'flying animals');
}
const ordinal = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
function mass(size) { const g = Math.pow(10, size), r = x => x >= 100 ? Math.round(x / 10) * 10 : x >= 10 ? Math.round(x) : Math.round(x * 10) / 10;
  return g >= 1e6 ? (r(g / 1e6) === 1 ? '1 tonne' : r(g / 1e6) + ' tonnes') : g >= 1e3 ? r(g / 1e3) + ' kg' : g >= 1 ? r(g) + ' g' : g >= 1e-3 ? r(g * 1e3) + ' mg' : 'too small to see'; }
const dietWord = (d, water) => d < 0.34 ? (water ? 'feeds on algae' : 'eats plants') : d < 0.67 ? 'eats anything' : 'hunts';
function describe(l) {
  if (l.g < 2) return 'a ' + (l.g === 1 ? 'complex cell' : 'microbe') + ' of ' + HOMES[l.home] + (l.feed === EAT ? ' that eats other cells' : l.feed === OXY ? ' that makes oxygen' : l.feed === PHOTO ? ' that lives on light' : ' that lives on the chemistry of the rock');
  if (l.feed !== EAT) return (l.home === LAND ? (l.size >= 5 ? 'a tree' : l.g === 3 ? 'a woody plant' : 'a low plant') : 'a seaweed') + ' of about ' + mass(l.size);
  const bits = [l.g === 2 ? 'sieves the water for its food' : dietWord(l.diet, l.home <= SEA)]; if (l.social >= 0.5) bits.push(l.diet >= 0.67 ? 'hunts in packs' : 'lives in bands'); if (l.hands >= 0.5) bits.push('has grasping hands'); if (l.brain >= 0.5) bits.push('is quick-witted');
  if (bits[0] === 'hunts' && bits[1] === 'hunts in packs') bits.shift();
  const m = mass(l.size), what = (l.warm >= 0.5 ? 'warm-blooded ' : '') + (l.g === 2 ? 'soft animal' : 'animal');
  return `${m === 'too small to see' ? 'a' + (what[0] === 'a' ? 'n ' : ' ') + what + ' too small to see,' : (/^(8|11 |18 )/.test(m) ? 'an ' : 'a ') + m + ' ' + what} of ${HOMES[l.home]} that ${bits.length > 1 ? bits.slice(0, -1).join(', ') + ' and ' + bits[bits.length - 1] : bits[0]}`;
}
// what mana does to a line that has lived on the veins long enough (rule 8)
const oddOf = l => l.g < 2 ? 'that glows in the vein-warmed water' : l.feed !== EAT ? (l.home === LAND ? 'that grows toward a vein instead of toward the sun' : 'whose fronds are half stone and half glass') : l.home === AIR ? 'that never lands, feeding on the glow over the springs' : l.home === LAND ? (l.diet >= 0.67 ? 'with no eyes, that finds its prey by the mana in it' : 'with a middle pair of legs for digging at crystal') : (l.home === DEEP && l.size >= 3 ? 'as long as a river, threading the warm rock' : 'that carries its own light through the water');

// ---- the places to live ---------------------------------------------------------------------------------
const scOf = s => { const c = Math.floor((s + 13) / 1.5); return c < 0 ? 0 : c > 14 ? 14 : c; };
const roleOf = l => l.feed < EAT ? l.feed : l.diet < 0.34 ? 3 : l.diet < 0.67 ? 4 : 5;
const binOf = l => ((l.home * NROLE) + roleOf(l)) * NSC + scOf(l.size);
const LANDSHAPE = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0.8, 0.35, 0], AIRSHAPE = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0.3, 0, 0, 0], SEASHAPE = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0.8, 0.5, 0.2];

function create(w, t) {
  const e = { t, born: t, L: [], kinds: [], nextId: 1, o2: 1e-4, sink: 1, total: 0, dead: 0, cnt: new Float32Array(NBIN), fs: new Float32Array(NBIN), K: new Float32Array(NBIN),
    block: -1, seed: 1, mind: null, strange: 0, ruler: null, marks: {}, names: {}, samp: 0, lastSamp: t, st: {}, guild: null, lastT: null, swing: 0 };
  e.r = () => { let x = e.seed += 0x6D2B79F5; x = Math.imul(x ^ x >>> 15, x | 1); x ^= x + Math.imul(x ^ x >>> 7, x | 61); return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  e.nrm = () => (e.r() + e.r() + e.r() - 1.5) * 2;
  const Td = 4 + 0.25 * (clamp(w.T, -2, 200) - 14);
  const first = { id: e.nextId++, par: 0, born: t, home: DEEP, feed: CHEMO, g: 0, size: -12, T: Td, tol: 10, diet: 0, warm: 0, brain: 0, social: 0, hands: 0, mana: 0, pot: 0, nerve: 0, q: 1, fit: 1, kind: null };
  found(e, first, null, t); e.L.push(first); e.total = 1;
  return e;
}
function found(e, l, parKind, t) {
  const warm = l.g === 3 && l.feed === EAT && l.warm >= 0.5, back = parKind && l.g === 3 && l.feed === EAT && parKind.g === 3 ? (l.home <= SEA && parKind.home >= LAND ? ' returned from the land' : l.home === LAND && parKind.home === AIR ? ' that gave up flight' : '') : '', base = kindBase(l.home, l.feed, l.g, warm) + back, n = e.names[base] = (e.names[base] || 0) + 1;
  const k = { id: e.kinds.length, par: parKind ? parKind.id : -1, name: base + (n > 1 ? ` (${ordinal(n)} line)` : ''), base, born: t, gone: null, n: 0, peak: 0, tot: 0, home: l.home, feed: l.feed, g: l.g, warm, form: describe(l), hist: [], h0: e.samp };
  e.kinds.push(k); if (l.kind) l.kind.n--; l.kind = k; k.n++; k.tot++; if (k.n > k.peak) k.peak = k.n;
  return k;
}

// ---- the world as the living meet it --------------------------------------------------------------------
function readEnv(e, w) {
  const g = w.g, T = w.T, sea = clamp(T, -2, 400), land = Math.max(-30, T);
  // a cold world with ice on it swings with its orbit; a hot one is steady. Sudden changes count as well
  if (e.lastT != null) e.swing += (Math.min(1, Math.abs(T - e.lastT) / 3) - e.swing) * 0.02; e.lastT = T;
  const sup = (g.fired.pangaea != null && g.fired.pangaeabreak == null) || (g.fired.rodinia != null && g.fired.rodiniabreak == null) || g.fired.ultima != null;
  const tb = g.fired.rodiniabreak;
  return { T: [4 + 0.25 * (sea - 14), sea, land, land - 2], cold: [0.6, clamp((20 - sea) / 15, 0, 1), clamp((20 - land) / 15, 0, 1), clamp((22 - land) / 15, 0, 1)],
    vari: Math.min(1, clamp((18 - T) / 5, 0, 1) * (T > -5 ? 1 : 0.3) + e.swing),
    o2: e.o2, co2: w.CO2, k: Math.min(2, w.vein / 0.5), ev: w.evolve || 1, light: w.oceans && T < 70, ice: T < -5 ? 0.4 : 1, oceans: w.oceans,
    nut: tb == null ? E.NUT0 : Math.min(1, E.NUT0 + (1 - E.NUT0) * (w.t - tb) / (E.NUTRAMP * MY)),
    iso: [1, sup ? 0.9 : 1.1, sup ? 0.7 : 1.25, 0.8], pred: [0, 0, 0, 0], forest: 0, landPlants: 0, trees: 0 };
}
// count who lives where, and what there is to eat
function tally(e, env) {
  const cnt = e.cnt, fs = e.fs, L = e.L; cnt.fill(0); fs.fill(0);
  const gd = e.guild = { prod: [0, 0, 0, 0], mprod: [0, 0, 0, 0], graze: [0, 0, 0, 0], flesh: [0, 0, 0, 0], mgraze: [0, 0, 0, 0], trees: 0, landPlants: 0, oxy0: 0, oxy1: 0, oxyLand: 0 };
  for (let i = 0; i < L.length; i++) { const l = L[i], b = l.bin = binOf(l); cnt[b]++; fs[b] += l.fit;
    if (l.feed !== EAT) { gd.prod[l.home]++; if (l.g <= 1) gd.mprod[l.home]++; if (l.feed === OXY) { if (l.home === LAND) { if (l.g >= 2) { gd.landPlants++; gd.oxyLand++; if (l.size >= 5) gd.trees++; } } else if (l.g === 0) gd.oxy0++; else gd.oxy1++; } }
    else if (l.g >= 2) { if (l.diet >= 0.67) gd.flesh[l.home]++; else gd.graze[l.home]++; } else if (l.diet < 0.67) gd.mgraze[l.home]++; }
  env.pred[SEA] = Math.min(1, gd.flesh[SEA] / 10); env.pred[DEEP] = Math.min(1, gd.flesh[DEEP] / 5); env.pred[LAND] = Math.min(1, (gd.flesh[LAND] + 0.5 * gd.flesh[AIR]) / 10); env.pred[AIR] = Math.min(1, (gd.flesh[AIR] + 0.3 * gd.flesh[LAND]) / 6);
  env.forest = Math.min(1, gd.trees / 6); env.landPlants = gd.landPlants; env.trees = gd.trees;
}
// how many lines each place and way of life can hold. Producers are fed by rock, light, nutrients and air; eaters by
// the producers; hunters by the eaters. So a loss at the bottom is felt all the way up
function caps(e, env) {
  const K = e.K, gd = e.guild; K.fill(0);
  const at = (h, r, sc) => (h * NROLE + r) * NSC + sc;
  if (env.oceans) { K[at(DEEP, CHEMO, 0)] = 3; K[at(DEEP, CHEMO, 1)] = 1; }
  if (env.light) {
    const an = env.o2 < 0.5 ? 2.5 : 0.6;
    K[at(SEA, PHOTO, 0)] = an * env.ice; K[at(SEA, PHOTO, 1)] = 0.5 * an * env.ice;
    const cf = env.co2 < 10 ? env.co2 / 10 : 1;
    K[at(SEA, OXY, 0)] = 2.5 * env.ice * cf; K[at(SEA, OXY, 1)] = 2 * env.ice * cf;
    // a sea poor in nutrients grows little, but it still has room for a few kinds of alga
    const nr = Math.max(env.nut, 0.35);
    for (let sc = 2; sc <= 4; sc++) K[at(SEA, OXY, sc)] = 3 * nr * env.ice * cf;
    for (let sc = 5; sc <= 10; sc++) K[at(SEA, OXY, sc)] = 3 * nr * env.ice * cf;
    if (env.o2 >= E.LANDO2 && env.T[LAND] < 55) {
      const cl = clamp(1 - Math.abs(env.T[LAND] - 22) / 30, 0.15, 1) * (env.co2 < 150 ? Math.pow(env.co2 / 150, 2) : 1) * env.ice;
      K[at(LAND, OXY, 0)] = 1; K[at(LAND, OXY, 1)] = 0.7;
      for (let sc = 5; sc <= 10; sc++) K[at(LAND, OXY, sc)] = 4 * cl;
      for (let sc = 11; sc <= 13; sc++) K[at(LAND, OXY, sc)] = 4 * cl;
    }
  }
  // food for bodies: in the sea it is mostly the drifting algae; on land, the plants; in the deep, what falls from above
  const seaFood = Math.min(1.2, env.nut * gd.oxy1 / 8 + 0.15 * Math.min(1, gd.oxy0 / 3)), landFood = Math.min(1.2, gd.landPlants / 30);
  const pf = [0.3 * seaFood + 0.2 * Math.min(1, gd.mprod[DEEP] / 3), seaFood, landFood, 0.6 * landFood];
  // food for single cells: other single cells
  const mf = [0.6 * Math.min(1, gd.mprod[DEEP] / 3), Math.min(1, gd.mprod[SEA] / 6), 0.5 * Math.min(1, gd.mprod[LAND] / 2), 0];
  const prey = [gd.graze[DEEP], gd.graze[SEA], gd.graze[LAND], gd.graze[AIR] + 0.5 * gd.graze[LAND]];
  for (let h = 0; h < 4; h++) {
    const shape = h === LAND ? LANDSHAPE : h === AIR ? AIRSHAPE : SEASHAPE, hs = h === AIR ? 0.5 : h === DEEP ? 0.4 : 1, py = Math.min(1, prey[h] / 12);
    if (h !== AIR) { const mp = Math.min(1, gd.mgraze[h] / 3); for (let sc = 0; sc <= 4; sc++) { K[at(h, 3, sc)] = 1.2 * mf[h]; K[at(h, 4, sc)] = 0.6 * mf[h]; K[at(h, 5, sc)] = 0.8 * mp; } }
    const rich = Math.min(1, pf[h]) * Math.min(1, pf[h]);
    // a large body needs a rich world under it
    for (let sc = 5; sc < NSC; sc++) { const s = shape[sc] * hs * (sc >= 11 ? rich : 1); if (!s) continue; K[at(h, 3, sc)] = 6 * pf[h] * s; K[at(h, 4, sc)] = (2 * pf[h] + 2 * py) * s; K[at(h, 5, sc)] = 5 * py * s; }
  }
}
// what step a line is getting ready for, and how fast (per million years). 0: the world gives it no reason to
function aim(l, env) {
  const R = E.READY;
  if (l.g === 0) return l.feed === CHEMO ? (env.light ? 1 / R.photo : 0) : l.feed === PHOTO ? 1 / R.oxy : env.o2 >= E.O2[1] ? 1 / R.g1 : 0;
  if (l.g === 1) return env.o2 >= E.O2[2] ? 1 / R.g2 : 0;
  if (l.g === 2) return l.feed === EAT ? (env.o2 >= E.O2[3] ? 1 / R.g3 : 0) : l.home === SEA ? (env.o2 >= E.LANDO2 ? 1 / R.landPlant : 0) : l.home === LAND ? 1 / R.g3 : 0;
  if (l.feed !== EAT) return 0;
  return l.home === SEA ? (env.landPlants >= 3 && l.size <= 3 ? 1 / R.landAnimal : 0) : l.home === LAND ? (env.trees >= 1 && l.size >= -3 && l.size <= 3.5 ? 1 / R.wing : 0) : 0;
}
// which step a line's readiness is for. A daughter that changes its way of life so far that another step lies ahead
// of it starts again from nothing
const aimKey = l => l.g === 0 ? (l.feed === CHEMO ? 1 : l.feed === PHOTO ? 2 : 3) : l.g === 1 ? 4 : l.g === 2 ? (l.feed === EAT ? 5 : l.home === LAND ? 7 : 6) : l.feed !== EAT ? 0 : l.home === LAND ? 9 : l.home === AIR ? 0 : 8;
function fitness(l, env) {
  const Te = env.T[l.home], eat = l.feed === EAT, br = l.tol + (eat ? 14 * l.warm : 0), d = (Te - l.T) / br;
  let f = Math.exp(-0.5 * d * d) * (1 - 0.005 * l.tol);
  if (eat) {
    const need = l.g >= 3 ? 3 + 2 * (l.size > 0 ? l.size : 0) + 4 * l.warm + 3 * l.brain : E.O2[l.g];
    if (env.o2 < need) { const x = env.o2 / need; f *= x * x * x; }
    if (l.g === 3) { const pay = Math.min(1, (l.social + l.hands) / 1.6 + 0.3 * env.vari); f *= (1 - 0.06 * l.warm) * (1 - 0.25 * l.brain * (1 - pay)) * 1.3; }
  } else if (l.feed === OXY && l.home === LAND && l.g >= 2) { if (env.co2 < 150) { const x = env.co2 / 150; f *= x * x; } if (l.g === 3) f *= 1.1; }
  const lim = l.g >= 2 ? (eat ? 45 : 50) : l.g === 1 ? 60 : 110;
  if (Te > lim) f *= Math.exp(-(Te - lim) / 4);
  if (l.mana >= 0.5) f *= 1 + 0.1 * (Math.min(1, env.k) - 0.5);
  return f < 1e-4 ? 1e-4 : f;
}
function fixSize(l) { const [a, b] = E.SIZE[l.g]; let hi = l.g === 2 && l.feed === EAT ? 2 : b, lo = a; if (l.home === AIR) { hi = Math.min(hi, 4.6); lo = Math.max(lo, -4); } else if (l.home === LAND && l.feed === EAT) hi = Math.min(hi, 7.9); else if (l.feed === EAT) hi = Math.min(hi, 8.3); l.size = clamp(l.size, lo, hi); }
// a daughter line: everything its parent had, changed a little by chance, perhaps taking the step its parent was ready for
function bud(e, l, env, t) {
  const r = e.r, n = e.nrm, d = Object.assign({}, l); let fresh = false;
  d.id = e.nextId++; d.par = l.id; d.born = t;
  d.size += r() < 0.1 ? n() * 0.8 : n() * 0.3; d.T += n() * 1.2; d.tol = clamp(d.tol + n() * 0.6, 2, 30); d.q = clamp(d.q * (1 + 0.04 * n()), 0.85, 1.15);
  if (d.feed === EAT) { d.diet = clamp(d.diet + n() * 0.15, 0, 1);
    if (d.g === 3) { d.warm = clamp(d.warm + n() * 0.03, 0, 1); d.social = clamp(d.social + n() * 0.03, 0, 1); d.hands = clamp(d.hands + n() * 0.03, 0, 1); d.brain = clamp(d.brain + n() * 0.02, 0, 1); } }
  if (l.pot >= 1 && r() < 0.3) {
    fresh = true;
    if (l.g === 0 && l.feed === CHEMO) { d.feed = PHOTO; d.home = SEA; d.T = env.T[SEA]; }
    else if (l.g === 0 && l.feed === PHOTO) d.feed = OXY;
    else if (l.g === 0) { d.g = 1; d.size = -9.5 + r(); }
    else if (l.g === 1) { d.g = 2; d.size = -4.5 + 1.5 * r(); }
    else if (l.g === 2 && l.feed === OXY && l.home === SEA) { d.home = LAND; d.T = env.T[LAND]; d.tol = Math.max(d.tol, 8); }
    else if (l.g === 2) { d.g = 3; d.nerve = 0; if (d.feed === OXY) d.size += 1; }
    else if (l.home === SEA) { d.home = LAND; d.T = env.T[LAND]; d.tol = Math.max(d.tol, 8); }
    else if (l.home === LAND) { d.home = AIR; d.hands *= 0.3; d.T = env.T[AIR]; }
  } else if (r() < 0.04) {
    // smaller moves need no long readiness: a change of food among single cells, a move between the deep and the shallows, a return to the water
    const x = r();
    if (l.g <= 1 && l.feed !== EAT && x < 0.4 && e.L.length > 2) { d.feed = EAT; d.diet = 0.2 * r(); fresh = true; }
    else if (l.g === 1 && l.feed === EAT && x < 0.3 && e.guild.oxy0 > 0) { d.feed = OXY; if (d.home === DEEP) d.home = SEA; fresh = true; }
    else if (l.home === DEEP && l.feed !== CHEMO && x < 0.7) { d.home = SEA; d.T = env.T[SEA]; }
    else if (l.home === SEA && l.feed === EAT && x < 0.7) { d.home = DEEP; d.T = env.T[DEEP]; }
    else if (l.home === SEA && l.g <= 1 && l.feed === OXY && env.o2 >= E.LANDO2 && x > 0.7) { d.home = LAND; d.T = env.T[LAND]; fresh = true; }
    else if (l.home === LAND && l.g === 3 && l.feed === EAT && x > 0.8) { d.home = SEA; d.hands *= 0.3; d.T = env.T[SEA]; fresh = true; }
    else if (l.home === AIR && x > 0.6) { d.home = LAND; fresh = true; }
  }
  if (aimKey(d) !== aimKey(l)) d.pot = 0;
  if (d.g === 2 && d.feed === EAT && d.diet > 0.3) d.diet = 0.3 * r();
  if (d.mana < 0.5) { if (r() < E.NEARVEIN * Math.min(1, env.k)) d.mana = 0.5 + 0.4 * r(); } else if (r() < 0.5) d.mana = 0.2;
  fixSize(d);
  const b = binOf(d), K = e.K[b]; if (!(K > 0)) { e.nextId--; return null; }
  let ok = e.cnt[b] < 1 ? Math.min(1, K + 0.3) : 1 - e.cnt[b] / K;
  // a newcomer to a way of life meets those already living it, and they are better at it: the first to take a great step has the field
  if (fresh && ok > 0) { const water = d.home <= SEA; let res = 0; for (const o of e.L) if (o.g === d.g && o.feed === d.feed && (water ? o.home <= SEA : o.home === d.home)) res++; ok /= (1 + 0.5 * res) * (1 + 0.5 * res); }
  if (r() >= ok) { e.nextId--; return null; }
  if (fresh && l.pot >= 1) l.pot = 0.8;
  d.bin = b; e.cnt[b]++; d.fit = fitness(d, env); e.total++;
  if (fresh) { const pk = l.kind; d.kind = null; found(e, d, pk, t); } else { d.kind.n++; d.kind.tot++; if (d.kind.n > d.kind.peak) d.kind.peak = d.kind.n; }
  return d;
}
function die(e, w, l, i, t, quiet) {
  const L = e.L; L[i] = L[L.length - 1]; L.pop(); e.dead++; const k = l.kind; k.n--;
  if (k.n === 0) { k.gone = t; if (k.peak >= 8 && !quiet) w.g.note(t, '🦴', `The last of the ${k.name} are gone, ${Math.round((t - k.born) / MY).toLocaleString('en-US')} million years after the first of them. At their height there were ${k.peak} lines of them`, { kind: 'emergent', why2: 'every one of their lines ended, and none was left to split' }); }
}
// one step of 10,000 years
function sub(e, w, env, t, drift) {
  const L = e.L, r = e.r; tally(e, env); caps(e, env);
  const cnt = e.cnt, fs = e.fs, K = e.K, born = [];
  for (let i = L.length - 1; i >= 0; i--) {
    // near a vein, a line changes half as fast again (rule 8). The long readiness for a great step is not hurried by it
    const l = L[i], h = l.home, pace = env.ev * l.q, sp = pace * (l.mana >= 0.5 ? 1.5 : 1);
    const a = aim(l, env); if (a > 0 && l.pot < 1.2) l.pot += a * pace * 0.01;
    const Te = env.T[h];
    l.T += E.TRACK[l.g] * (Te - l.T);
    l.tol += 0.001 * (5 + 5 * env.vari + (h >= LAND ? 3 : 0) - l.tol);
    if (l.g === 3 && l.feed === EAT) {
      const R = E.R * sp, pred = env.pred[h]; let B, cap;
      if (l.nerve < 1) l.nerve += pace * 0.01 / E.READY.nerve;
      if (h >= LAND) { B = 0.9 * env.forest * (l.size >= 1.5 && l.size <= 5.2 ? 1 : 0) * (l.diet < 0.85 ? 1 : 0.4) + 0.2 * l.brain + 0.5 * l.brain * l.hands; cap = h === AIR ? 0.35 : 1; } else { B = 0.1 * l.diet + 0.2 * l.brain; cap = 0.5; }
      l.hands = clamp(l.hands + R * (B - 0.15 - 0.75 * l.hands), 0, cap);
      B = 0.6 * pred * (1 - 0.5 * l.diet) + 0.4 * l.diet * (l.size > 3 ? 1 : 0) + 0.2 * l.brain;
      l.social = clamp(l.social + R * (B - 0.1 - 0.6 * l.social), 0, 1);
      B = 0.5 * env.cold[h] + 0.2 * l.diet + 0.2 * l.brain + (h === AIR ? 0.35 : 0) + 0.3 * pred * (l.size < 3.5 ? 1 : 0) - (h <= SEA ? 0.15 : 0);
      l.warm = clamp(l.warm + R * (B - 0.12 - 0.4 * l.warm), 0, l.size < 0.5 ? 0.15 : 1);
      B = 0.4 * l.social + 0.4 * l.hands + 0.4 * env.vari * l.hands;
      // a brain is capped three ways: by how long nerves have had to grow intricate, by steady body heat, and by the body that must carry and feed it
      l.brain = clamp(l.brain + R * (B - 0.3 - 0.6 * l.brain), 0, Math.min(l.nerve, 0.3 + 0.7 * l.warm, 0.35 + 0.14 * l.size));
    }
    if (drift) { const k = r() * 4 | 0, x = (r() - 0.5); if (k === 0) l.T += x * 0.6; else if (k === 1) l.size += x * 0.08; else if (k === 2) l.tol = clamp(l.tol + x * 0.4, 2, 30); else if (l.feed === EAT) l.diet = clamp(l.diet + x * 0.05, 0, 1); if (k === 1) fixSize(l); }
    const f = l.fit = fitness(l, env), b = l.bin, Kb = K[b], n = cnt[b];
    let hz = 1 / (f * f); if (hz > 60) hz = 60;
    // with no place to live a line soon ends; alone in its place it has no rival to lose it to; in a crowd, the worse fitted go first
    if (Kb < 0.05) hz *= 20; else if (n <= 1) hz *= 0.3; else { const over = n / Kb - 1; if (over > 0) { const rel = fs[b] / n / f; hz *= 1 + 5 * over * rel * rel; } else hz *= 0.2 + 0.8 * n / Kb; }
    if (l.size > 3) hz *= 1 + 0.06 * (l.size - 3);
    const x = r();
    if (x < (l.g >= 2 && l.feed !== EAT ? E.PLANT : E.END[l.g]) * hz && !l.people && !(L.length === 1 && f > 0.05)) { cnt[b]--; fs[b] -= f; die(e, w, l, i, t); continue; }
    if (x > 1 - E.SPLIT[l.g] * sp * env.iso[h]) { const d = bud(e, l, env, t); if (d) born.push(d); }
  }
  for (const d of born) L.push(d);
}
// a catastrophe. It does not kill evenly: the large, the hunters and the narrowly fitted go first; microbes, the deep
// sea and the lines hardened by mana come through best
function strike(e, w, t, ev) {
  const L = e.L, n0 = L.length, k = Math.min(1, w.vein / 0.5); let big0 = 0, big1 = 0, an0 = 0, an1 = 0;
  for (let i = L.length - 1; i >= 0; i--) { const l = L[i], animal = l.g === 3 && l.feed === EAT, big = animal && l.size >= 4; if (animal) an0++; if (big) big0++;
    const v = clamp(0.5 + 0.08 * (l.size > 0 ? l.size : 0) + (l.feed === EAT ? 0.15 * l.diet : 0) - (l.g <= 1 ? 0.35 : 0) - (l.home === DEEP ? 0.2 : 0) - 0.015 * (l.tol - 6) - (l.mana >= 0.5 ? 0.25 * k : 0), 0.03, 1.2);
    if (!l.people && L.length > 1 && e.r() < ev.sev * v * (w.hardy || 1) * 1.1) die(e, w, l, i, t, true); else { if (animal) an1++; if (big) big1++; } }
  for (const kd of e.kinds) if (kd.n === 0 && kd.gone == null) kd.gone = t;
  const lost = n0 - L.length; if (!lost) return;
  const gone = e.kinds.filter(kd => kd.gone === t && kd.peak >= 5).map(kd => 'the ' + kd.name);
  w.g.note(t, '💀', `${lost} of the ${n0} living lines end in ${ev.name}` + (an0 ? `: ${an0 - an1} of ${an0} lines of animals` + (big0 ? `, and ${big0 - big1} of the ${big0} with bodies over 10 kg` : '') : '') + (gone.length ? `. Whole kinds are gone with them: ${gone.slice(0, 4).join(', ')}` : '') + '. The places they held stand empty, for whatever comes through to take them', { kind: 'emergent', big: ev.sev >= 0.5, why2: 'the large, the hunters and the narrowly fitted die first; microbes and the deep sea come through best' });
  e.afterStrike = t;
}
// ---- what follows, once every 100,000 years --------------------------------------------------------------
function census(e, w, t) {
  const L = e.L, g = w.g, st = e.st = { n: L.length, micro: 0, cells: 0, plants: 0, animals: 0, home: [0, 0, 0, 0], strange: 0, brain: null, bigLand: null, bigSea: null, warm: 0, hands: 0, fly: 0, landAnimals: 0, hunters: 0 };
  let odd = null, mind = null;
  for (let i = 0; i < L.length; i++) { const l = L[i]; st.home[l.home]++;
    if (l.g === 0) st.micro++; else if (l.g === 1) st.cells++; else if (l.feed !== EAT) st.plants++; else {
      if (l.g === 3) { st.animals++; if (l.diet >= 0.67) st.hunters++; if (l.home === LAND) st.landAnimals++; if (l.home === AIR) st.fly++; if (l.warm >= 0.5) st.warm++; if (l.hands >= 0.5) st.hands++;
        if (!st.brain || l.brain > st.brain.brain) st.brain = l;
        if (l.home === LAND || l.home === AIR) { if (!st.bigLand || l.size > st.bigLand.size) st.bigLand = l; } else if (!st.bigSea || l.size > st.bigSea.size) st.bigSea = l;
        if (!e.mind && l.home === LAND && l.brain >= E.MIND.brain && l.hands >= E.MIND.hands && l.social >= E.MIND.social) mind = l;
        // warm blood comes on within a line, not at a split: the line is then counted among the warm-blooded of its kind
        const k = l.kind; if (!k.warm && l.warm >= 0.55 || k.warm && l.warm <= 0.3) { const now = !k.warm, pk = now ? k : e.kinds[k.par] || k, sib = e.kinds.find(c => c.par === pk.id && c.gone == null && c.warm === now && (c.home <= SEA) === (l.home <= SEA) && (c.home === AIR) === (l.home === AIR) && c.g === 3 && c.feed === EAT && c.joined);
          if (sib) { k.n--; if (k.n === 0) k.gone = t; l.kind = sib; sib.n++; sib.tot++; if (sib.n > sib.peak) sib.peak = sib.n; } else { const kk = found(e, l, pk, t); kk.joined = true; if (k.n === 0) k.gone = t; } } }
    }
    if (l.mana >= 0.5) { st.strange++; if (!odd || l.g > odd.g || (l.g === odd.g && l.size > odd.size)) odd = l; } }
  e.strange = st.strange;
  const gd = e.guild || { oxy0: 0, oxy1: 0, oxyLand: 0, trees: 0, landPlants: 0, flesh: [0, 0, 0, 0] };
  // OXYGEN is made by the living. The first of it is eaten by the rocks and the sea; only when they are full does it
  // gather in the air, and it rises as far as those who make it can carry it
  const P0 = Math.min(1, gd.oxy0 / 2), P1 = Math.min(1, gd.oxy1 / 6) * e.nut, Pl = Math.min(1, gd.oxyLand / 32);
  let target = 1e-4; if (e.sink > 0) e.sink -= P0 * 0.1 / E.SINK; else target = Math.max(1e-4, 0.6 * P0 + 10 * P1 + 12 * Pl);
  e.o2 += (target - e.o2) * (1 - Math.exp(-0.1 / (target > e.o2 ? 25 : 15)));
  // the great steps, as they are taken
  const ms = (id, cond, text) => { if (cond && g.fired[id] == null && g.by[id]) { if (text) g.by[id].text = text; g.fire(id, t, { kind: 'emergent', late: t - g.by[id].t }); } };
  ms('photo', L.some(l => l.feed === PHOTO)); ms('cyano', gd.oxy0 + gd.oxy1 > 0); ms('goe', e.o2 >= 0.1); ms('eukaryotes', st.cells > 0 || st.plants + st.animals > 0);
  ms('bodies', L.some(l => l.g >= 2)); ms('noe', e.o2 >= 3 && g.fired.goe != null); ms('ediacaran', st.animals > 0); ms('cambrian', st.animals >= 25 && st.hunters >= 3);
  ms('landplants', gd.landPlants > 0); ms('landanimals', st.landAnimals > 0); ms('forests', gd.trees > 0); ms('flight', st.fly > 0); ms('warmblood', st.warm > 0); ms('hands', st.hands > 0);
  if (odd && g.fired.strange1 == null && g.by.strange1) { g.by.strange1.text = `Near the veins, where mana seeps into water and soil, one line of living things has changed faster than its kin and become something the rest of the world has no match for: ${describe(odd)}, ${oddOf(odd)}`; g.fire('strange1', t, { kind: 'emergent' }); }
  if (st.strange >= 20 && g.fired.strange100 == null && g.by.strange100) { g.by.strange100.text = `Twenty strange lines now live along the veins, among them ${describe(odd)}, ${oddOf(odd)}. Everywhere else the living are what they would have been without mana`; g.fire('strange100', t, { kind: 'emergent' }); }
  if (odd && odd.g === 3 && odd.feed === EAT && odd.size >= 4 && g.fired.beasts == null && g.by.beasts && w.core > 0) g.fire('beasts', t, { kind: 'emergent', late: t - g.by.beasts.t });
  // records: the largest bodies yet
  const rec = (key, l, lim, where) => { if (l && l.size >= lim && !e.marks[key] && t - l.born >= MY) { e.marks[key] = t; if (key[1] === '7' || key[1] === '8') e.marks[key[0] + (key[1] - 1)] = t; g.note(t, '🦣', `The largest animal ${where} yet: ${describe(l)}, one of the ${l.kind.name}`, { kind: 'emergent', why2: 'larger bodies escape hunters and outlast hunger, as long as there is food and oxygen enough for them' }); } };
  rec('l7', st.bigLand, 7, 'on land'); rec('l6', st.bigLand, 6, 'on land'); rec('s8', st.bigSea, 8, 'in the sea'); rec('s7', st.bigSea, 7, 'in the sea');
  if (st.brain && st.brain.brain >= 0.5 && !e.marks.wit) { e.marks.wit = t; g.note(t, '🧠', `One line has a brain far larger than its body needs: ${describe(st.brain)}, one of the ${st.brain.kind.name}. A brain is costly. It pays only for an animal that has others of its kind to keep track of, or hands to put it to use`, { kind: 'emergent', big: true }); }
  // who holds the land: the kind with the most lines of large animals
  if (Math.round((t - e.born) / 1e5) % 10 === 0) {
    const by = {}; let top = null; for (const l of L) if (l.g === 3 && l.feed === EAT && l.home === LAND && l.size >= 4) { const c = by[l.kind.id] = (by[l.kind.id] || 0) + 1; if (!top || c > by[top.id]) top = l.kind; }
    if (top && by[top.id] >= 3 && top !== e.ruler && (!e.ruler || e.ruler.n === 0 || by[top.id] >= 1.5 * (by[e.ruler.id] || 0) + 1)) { const old = e.ruler; e.ruler = top; g.note(t, '👑', old && old.n > 0 ? `The ${top.name} now have more lines of large animals on land than the ${old.name}, who held it before them` : old ? `With the ${old.name} gone, the land's large animals are now the ${top.name}` : `The first large animals on land are the ${top.name}`, { kind: 'emergent', big: !!old, why2: e.afterStrike != null && t - e.afterStrike < 15 * MY ? 'an emptied world is inherited by whoever came through' : 'they split faster than their rivals and lasted longer' }); }
    else if (!top) e.rulerIdle = true;
  }
  // a mind
  if (mind && g.by.sapiens) {
    mind.people = true; const hl = mind.size >= 4.3 && mind.size <= 5.3 && mind.diet >= 0.2 && mind.diet <= 0.8;
    e.mind = { t, id: mind.id, desc: describe(mind), size: mind.size, diet: mind.diet, kind: mind.kind.name, humanlike: hl, mass: mass(mind.size), eats: dietWord(mind.diet, false) };
    g.by.sapiens.text = `Among the ${mind.kind.name}, one line has crossed a threshold that nothing living here has crossed before. It is ${e.mind.desc}. Its kind keeps fire, makes tools with which to make other tools, and teaches its young what the old have learned. These are the first people of this world. Nothing planned them: hands came of the forests, bands came of being hunted, and the brain came of a cold, unsteady climate that kept changing what it took to stay alive`;
    g.fire('sapiens', t, { kind: 'emergent', late: t - g.by.sapiens.t });
  }
  // the record of each kind, every ten million years
  if (t - e.lastSamp >= 10 * MY) { e.lastSamp += 10 * MY; e.samp++; for (const k of e.kinds) if (k.gone == null) k.hist.push(k.n); }
}
function advance(e, w, t0, t1) {
  if (e.over) return;
  if (w.sterile) { e.over = true; for (const k of e.kinds) if (k.gone == null) { k.gone = t1; k.n = 0; } e.dead += e.L.length; e.L = []; e.st = { n: 0, micro: 0, cells: 0, plants: 0, animals: 0, home: [0, 0, 0, 0], strange: 0 }; e.strange = 0; e.o2 = Math.max(1e-4, e.o2 * 0.5); return; }
  // the dice: the same seed gives the same tree of life. A new cycle of the cosmos reshuffles some of the ages
  const block = Math.floor((t1 - e.born) / MY); if (block !== e.block) { e.block = block; e.seed = (Math.floor(w.dice.u('evo', block) * 4294967296) ^ Math.imul(block + 1, 2654435761)) | 0; }
  const env = readEnv(e, w); e.nut = env.nut;
  for (let s = 0; s < SUB; s++) sub(e, w, env, t0 + (s + 1) * STEP, s === 0);
  e.t = t1; census(e, w, t1);
}
// how alive the world is, and what its "age" should be called
function stage(e) {
  const st = e.st; if (!st || !st.n) return 'lifeless';
  if (e.mind) return 'people';
  if (st.landAnimals) return e.ruler && e.ruler.n > 0 ? 'age of the ' + e.ruler.name : 'animals on land';
  if (st.animals) return 'animals in the sea'; if (st.plants) return 'first bodies'; if (st.cells) return 'complex cells';
  return e.guild && e.guild.oxy0 ? 'oxygen-makers' : 'microbes';
}
// is there a living animal of this shape? (used to see which of the canon's beast-born races have a beast to wake from)
function match(e, p) {
  if (!e) return null; let best = null, bd = 1e9;
  for (const l of e.L) { if (l.g !== 3 || l.feed !== EAT || l.people || p.home.indexOf(l.home) < 0) continue; if (l.diet < p.diet[0] - 0.08 || l.diet > p.diet[1] + 0.08 || l.size < p.size[0] - 0.4 || l.size > p.size[1] + 0.4) continue; if (p.warm != null && (l.warm >= 0.5) !== p.warm) continue;
    const d = Math.abs(l.size - (p.size[0] + p.size[1]) / 2) + Math.abs(l.diet - (p.diet[0] + p.diet[1]) / 2); if (d < bd) { bd = d; best = l; } }
  return best ? { desc: describe(best), kind: best.kind.name } : null;
}
function summary(e, w, tree) {
  const st = e.st || {}, ma = t => w.ma(t);
  const s = { n: st.n || 0, micro: st.micro || 0, cells: st.cells || 0, plants: st.plants || 0, animals: st.animals || 0, home: st.home || [0, 0, 0, 0], o2: e.o2, strange: e.strange, total: e.total, dead: e.dead, kindsEver: e.kinds.length, kindsNow: e.kinds.filter(k => k.gone == null).length,
    brain: st.brain ? { v: st.brain.brain, desc: describe(st.brain), kind: st.brain.kind.name } : null, bigLand: st.bigLand ? { desc: describe(st.bigLand), kind: st.bigLand.kind.name } : null, bigSea: st.bigSea ? { desc: describe(st.bigSea), kind: st.bigSea.kind.name } : null,
    ruler: e.ruler && e.ruler.n > 0 ? e.ruler.name : '', mind: e.mind ? { desc: e.mind.desc, kind: e.mind.kind, when: G.World.fmtMa(ma(e.mind.t)) } : null, bornMa: ma(e.born), nowMa: ma(e.t), samp: e.samp };
  if (tree) { // the kinds worth drawing: the largest ever, everything alive with more than a line or two, and their ancestors
    const keep = new Set(), rank = e.kinds.slice().sort((a, b) => b.tot - a.tot).slice(0, 46); for (const k of e.kinds) if (k.gone == null && k.n >= 3) rank.push(k);
    for (let k of rank) while (k && !keep.has(k.id)) { keep.add(k.id); k = e.kinds[k.par]; }
    s.kinds = e.kinds.filter(k => keep.has(k.id)).map(k => [k.id, k.par, k.name, ma(k.born), k.gone == null ? null : ma(k.gone), k.n, k.peak, k.tot, k.home, k.feed, k.g, k.warm ? 1 : 0, k.h0, k.hist, k.form]); }
  return s;
}
G.Evolution = { create, advance, strike, stage, match, summary, describe, MILESTONES, STEP, E };
})(typeof window !== 'undefined' ? window : self);
