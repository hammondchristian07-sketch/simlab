// GODS — beings made of pure mana.
// A god condenses wherever the mana escaping from Veyra's interior is dense enough to hold
// together on its own: at the brightest knots of the ley-line network (where seams cross,
// where a ridge meets a hotspot). Because a god IS mana, everything about it follows the mana:
//   • it is born where a knot becomes strong enough, and its power is the mana that feeds it;
//   • it drifts with its wellspring as the plates move;
//   • when the wellspring closes (a ridge dies, a plate edge locks), it starves and fades;
//   • gods whose knots merge become one; no atoms are involved, so age alone never kills them.
// The overall strength of mana in the universe (from the Cosmos) scales every god's power.
(function (G) {
'use strict';
const T = () => G.Tectonics;
const BORN = 1.45;        // mana needed in a knot (summed nearby, × cosmic level) for a god to condense
const STARVE = 0.7;      // below this a god can no longer hold itself together
const MOVE = 9;           // cells a wellspring can drift between snapshots and keep its god
const DOMAINS = {
  fire:   ['fire', 'god of fire and the deep places'],
  sea:    ['sea', 'god of the deep sea'],
  peaks:  ['peaks', 'god of mountains and storms'],
  quake:  ['quake', 'god of earthquakes'],
  sky:    ['sky', 'god of the open sky'],
};

function rcOf(i) { const C = T().COLS; return [(i / C) | 0, i % C]; }
function cellDist(a, b) { const [ra, ca] = rcOf(a), [rb, cb] = rcOf(b), C = T().COLS; let dc = Math.abs(ca - cb); dc = Math.min(dc, C - dc); return Math.hypot(ra - rb, dc * Math.cos(((ra + rb) / 2 / T().ROWS - 0.5) * Math.PI)); }

// knots in one snapshot: local maxima of the mana field with their summed nearby mana
function knots(snap, seed, level) {
  const Tc = T(), f = Tc.manaField(snap, seed), bt = Tc.boundaryTypes(snap), C = Tc.COLS, Rr = Tc.ROWS, out = [];
  for (let r = 2; r < Rr - 2; r++) for (let c = 0; c < C; c++) {
    const i = r * C + c, v = f[i]; if (v * level < 0.6) continue;
    let max = true, sum = 0, b = [0, 0, 0, 0];
    for (let dr = -6; dr <= 6 && max; dr++) for (let dc = -6; dc <= 6; dc++) {
      const j = (r + dr) * C + (c + dc + C) % C; if (r + dr < 0 || r + dr >= Rr) continue;
      if (f[j] > v || (f[j] === v && j < i)) { max = false; break; }
      if (Math.abs(dr) <= 3 && Math.abs(dc) <= 3) { sum += f[j]; b[bt[j]]++; }
    }
    if (!max) continue;
    const power = sum / 49 * 2.6 * level;
    // what feeds it decides what it is god of
    let hot = 0; for (const [x, y, z, s] of snap._hotspots) { const d = Math.acos(Math.max(-1, Math.min(1, x * Tc.VX[i] + y * Tc.VY[i] + z * Tc.VZ[i]))); hot = Math.max(hot, s * Math.exp(-d * d / 0.006)); }
    const land = snap.elev[i] > 0;
    const dom = hot > 0.5 ? 'fire' : b[1] >= Math.max(b[2], b[3]) && b[1] > 0 ? (land ? 'peaks' : 'sky') : b[2] >= b[3] && b[2] > 0 ? 'sea' : b[3] > 0 ? 'quake' : 'sky';
    out.push({ cell: i, power, dom });
  }
  return out;
}

// Follow gods through the geological snapshots. Returns per-snapshot god lists, events, and a registry.
function history(snaps, present, seed, level) {
  const list = present ? snaps.concat([present]).sort((a, b) => a.age - b.age) : snaps.slice();
  const R = G.Planet.rng((seed | 0) * 131 + 7), used = new Set();
  const name = () => { let n; do n = G.Planet.makeName(R); while (used.has(n)); used.add(n); return n; };
  const all = [], events = [], bySnap = new Map();
  let alive = [], peak = 0;
  for (const snap of list) {
    const ks = level > 0 ? knots(snap, seed, level) : [];
    const claimed = new Set(), next = [];
    // each living god follows the strongest knot near it
    alive.sort((a, b) => b.power - a.power);
    for (const g of alive) {
      let best = null, bd = MOVE;
      for (const k of ks) { if (claimed.has(k)) continue; const d = cellDist(g.cell, k.cell); if (d < bd) { bd = d; best = k; } }
      if (best) {
        claimed.add(best); g.cell = best.cell; g.power = best.power; g.dom = g.dom || best.dom; g.fed = true;
        // other living gods whose knot merged into this one are absorbed
      } else { g.fed = false; g.power *= 0.45; }                // the wellspring has closed: starving
      if (g.power < STARVE) { g.died = snap.age; events.push({ age: snap.age, icon: '🕯️', text: g.fed ? `${g.name}, ${g.title}, grows too weak to hold together and dissolves back into mana` : `${g.name}, ${g.title}, fades away — the ley line that fed them has closed`, god: g.id }); continue; }
      next.push(g);
    }
    // gods that ended up sharing a wellspring merge
    for (let i = 0; i < next.length; i++) for (let j = i + 1; j < next.length; j++) {
      const x = next[i], y = next[j]; if (x.died != null || y.died != null || cellDist(x.cell, y.cell) >= 2.5) continue;
      const [a, b] = x.power >= y.power ? [x, y] : [y, x];
      a.power += b.power * 0.5; b.died = snap.age; b.mergedInto = a.id;
      events.push({ age: snap.age, icon: '🌀', text: `${b.name} and ${a.name} are drawn into the same wellspring and merge — ${a.name} absorbs ${b.name}'s mana`, god: a.id });
    }
    for (let i = next.length - 1; i >= 0; i--) if (next[i].died != null) next.splice(i, 1);
    // unclaimed strong knots condense new gods
    for (const k of ks) {
      if (snap.age < 100 || claimed.has(k) || k.power < BORN || next.some(g => cellDist(g.cell, k.cell) < 8)) continue;
      const g = { id: all.length, name: name(), dom: k.dom, title: DOMAINS[k.dom][1], cell: k.cell, power: k.power, born: snap.age, bornSnap: snap.age };
      all.push(g); next.push(g);
      events.push({ age: snap.age, icon: '✨', text: `A god condenses from pure mana ${({ fire: 'above a mantle hotspot', sea: 'over a spreading ridge', peaks: 'where colliding plates raise mountains', quake: 'along a great fault', sky: 'where ley lines cross' })[k.dom]}: ${g.name}, ${g.title}`, god: g.id });
    }
    alive = next;
    if (alive.length > peak) peak = alive.length;
    bySnap.set(snap.age, alive.map(g => ({ id: g.id, cell: g.cell, power: g.power })));
  }
  // the log keeps the gods that matter: those that last at least 300 million years (or are alive at the end)
  const end = list[list.length - 1].age, span = g => (g.died ?? end) - g.born;
  const notable = events.filter(e => span(all[e.god]) >= 300 || all[e.god].died == null);
  return { gods: all.map(({ fed, ...g }) => g), events: notable, bySnap: [...bySnap], level, peak, ever: all.length };
}

// living gods at a geological age (Myr), from the nearest earlier snapshot
function at(H, ageMyr) {
  let best = null; for (const [age, gs] of H.bySnap) if (age <= ageMyr + 1) best = gs;
  return best || [];
}

G.Gods = { history, at, DOMAINS, BORN, STARVE };
})(typeof window !== 'undefined' ? window : self);
