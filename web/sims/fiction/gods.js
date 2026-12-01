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
const STARVE = 0.7;   // a first god weaker than this can no longer hold together      // below this a god can no longer hold itself together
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

// Follow gods through the geological snapshots.
// FIRST GODS: pure mana. They condense only once, in the first age after Veyra's crust forms, and are
// bound to their wellsprings (they drift with them, fade when they close). No god condenses after them.
// All gods live in HEAVEN, the realm above Veyra's mortal one; its air is the mana rising from the ley
// lines, so Heaven is habitable above the places where they surface.
// BORN GODS: every later god is born — first budded off by a first god, then born to a mother and a
// father. They have bodies like people's and sexes; they live, age and breathe mana as people breathe
// air, so they can only live in the parts of Heaven above land where the ley lines make the air rich enough, they move when it
// thins, suffocate where it is gone, and their numbers are held to what the mana can support.
const BREATH = 0.35;      // mana a born god needs to breathe (× cosmic level)
const FIRST_AGE = 100;    // Myr: when the first gods condense
function history(snaps, present, seed, level) {
  const list = present ? snaps.concat([present]).sort((a, b) => a.age - b.age) : snaps.slice();
  const R = G.Planet.rng((seed | 0) * 131 + 7), used = new Set();
  const name = () => { let n; do n = G.Planet.makeName(R); while (used.has(n)); used.add(n); return n; };
  const poisson = lam => { let k = 0, p = Math.exp(-lam), c = p, u = R(); while (u > c && k < 50) { k++; p *= lam / k; c += p; } return k; };
  const all = [], events = [], bySnap = new Map();
  let throne = null, wars = [], reigns = [];
  let first = [], born = [], peak = 0, prev = null, firstBirthDone = false, coupleBirthDone = false, popMarks = [25, 50, 100, 200];
  const title = (dom, sex) => sex ? (sex === 'f' ? 'goddess' : 'god') + DOMAINS[dom][1].slice(3) : DOMAINS[dom][1];
  const ev = (age, icon, text, god, major) => events.push({ age, icon, text, god, major: !!major });
  for (const snap of list) {
    const ks = level > 0 ? knots(snap, seed, level) : [];
    const dt = prev == null ? 0 : snap.age - prev; prev = snap.age;
    // ---- first gods: condense once, then follow their wellsprings ----
    if (!list.firstDone && snap.age >= FIRST_AGE) {
      list.firstDone = true;
      for (const k of ks) {
        if (k.power < BORN || first.some(g => cellDist(g.cell, k.cell) < 8)) continue;
        const g = { id: all.length, kind: 'first', house: all.length, name: name(), dom: k.dom, title: DOMAINS[k.dom][1], cell: k.cell, power: k.power, born: snap.age, children: 0 };
        all.push(g); first.push(g);
      }
      if (first.length) ev(snap.age, '✨', `The first gods condense from pure mana on ${'Veyra'}: ${first.map(g => g.name).join(', ')}. No god will ever condense from mana again — every god after them will be born`, null, true);
    } else {
      const claimed = new Set(), keep = [];
      first.sort((a, b) => b.power - a.power);
      for (const g of first) {
        // a first god can flow along the ley lines to a new knot; the farther it must go, the weaker it arrives
        let best = null, bd = MOVE * 2.5;
        for (const k of ks) { if (claimed.has(k)) continue; const d = cellDist(g.cell, k.cell) - k.power * 3; if (d < bd) { bd = d; best = k; } }
        if (best) { claimed.add(best); g.cell = best.cell; g.power = 0.5 * g.power + 0.5 * best.power; } else g.power *= 0.6;
        if (g.power < STARVE) { g.died = snap.age; g.cause = best ? 'dissolved' : 'faded'; ev(snap.age, '🕯️', best ? `${g.name}, a first god, grows too weak to hold together and dissolves back into mana` : `${g.name}, a first god, fades away — the ley line that fed them has closed`, g.id, true); continue; }
        keep.push(g);
      }
      for (let i = 0; i < keep.length; i++) for (let j = i + 1; j < keep.length; j++) {
        const x = keep[i], y = keep[j]; if (x.died != null || y.died != null || cellDist(x.cell, y.cell) >= 2.5) continue;
        const [a, b] = x.power >= y.power ? [x, y] : [y, x];
        a.power += b.power * 0.5; b.died = snap.age; b.cause = 'merged'; b.mergedInto = a.id;
        ev(snap.age, '🌀', `The first gods ${b.name} and ${a.name} are drawn into the same wellspring and merge — ${a.name} absorbs ${b.name}'s mana`, a.id, true);
      }
      first = keep.filter(g => g.died == null);
    }
    if (dt > 0 && level > 0) {
      // ---- the air born gods breathe: land where the ley lines are rich enough ----
      const f = G.Tectonics.manaField(snap, seed), air = [];
      let surplus = 0;
      for (let i = 0; i < f.length; i++) if (snap.elev[i] > 0 && f[i] * level >= BREATH) { air.push(i); surplus += f[i] * level - 0.3; }
      const K = Math.max(0, surplus * 0.3), breathe = i => snap.elev[i] > 0 && f[i] * level >= BREATH;
      const nearestAir = (from, maxD) => { let best = -1, bd = maxD; for (const i of air) { const d = cellDist(from, i); if (d < bd) { bd = d; best = i; } } return best; };
      const homeNear = from => { const c = air.filter(i => cellDist(from, i) < 10); return c.length ? c[Math.floor(R() * c.length)] : nearestAir(from, 40); };
      // ---- aging, migration and suffocation ----
      let choked = 0, chokedWhere = null;
      for (const g of born) {
        g.ageMyr = snap.age - g.born;
        if (g.ageMyr >= g.life) { g.died = snap.age; g.cause = 'old age'; continue; }
        if (!breathe(g.cell)) {
          const to = nearestAir(g.cell, 45);
          if (to >= 0) { g.cell = to; g.moved = (g.moved || 0) + 1; }
          else { g.died = snap.age; g.cause = 'suffocated'; choked++; chokedWhere = g; }
        }
      }
      const dead = born.filter(g => g.died != null);
      for (const g of dead) if (g.notable) ev(snap.age, '⚰️', g.cause === 'old age' ? `${g.name}, ${g.title}, dies of old age after ${Math.round((g.died - g.born) / 10) * 10} million years and descends to Hell` : `${g.name}, ${g.title}, suffocates as the mana in Heaven's air runs out — and descends to Hell`, g.id, false);
      if (choked >= 3) ev(snap.age, '💨', `The ley lines shift and the mana in the air thins — ${choked} gods suffocate and fall to Hell`, chokedWhere.id, true);
      born = born.filter(g => g.died == null);
      // ---- births: held to what the mana can support ----
      const crowd = K > 0 ? Math.max(0, 1 - born.length / K) : 0, steps = dt / 100;
      const bear = (mother, father, kind) => {
        const home = homeNear(mother.cell); if (home < 0) return null;
        const sex = R() < 0.5 ? 'f' : 'm', dom = (father && R() < 0.5 ? father : mother).dom;
        const g = { id: all.length, kind: 'born', name: name(), sex, dom, title: title(dom, sex), cell: home, power: 0.4 + 0.6 * R() + (kind === 'firstborn' ? 0.6 : 0), born: snap.age - Math.floor(R() * dt),
          life: 150 + Math.floor(R() * 450), mother: mother.id, father: father ? father.id : null, gen: (Math.max(mother.gen || 0, father ? father.gen || 0 : 0)) + 1, children: 0 };
        g.born = Math.max(g.born, snap.age - dt + 1);
        g.house = mother.kind === 'first' ? mother.id : mother.house;   // a god belongs to their mother's house
        all.push(g); born.push(g); mother.children++; if (father) father.children++;
        return g;
      };
      // the first gods bud children from their own mana
      for (const p of first) {
        const n = poisson(1.1 * crowd * steps * Math.min(2, p.power));
        for (let k = 0; k < n; k++) {
          const c = bear(p, null, 'firstborn'); if (!c) break;
          if (p.children === 1) c.notable = true;
          if (!firstBirthDone) { firstBirthDone = true; ev(snap.age, '👶', `${p.name}, a first god, gives birth to ${c.name} — the first god ever born, a ${c.sex === 'f' ? 'daughter' : 'son'} with a living body who breathes mana`, c.id, true); }
          else if (p.children === 1) ev(snap.age, '👶', `${p.name} gives birth to a first child: ${c.name}, ${c.title}`, c.id, false);
        }
      }
      // born gods pair up, mother and father, and have children (adults: older than 20 million years)
      const men = born.filter(g => g.sex === 'm' && g.born < snap.age - 20);
      for (const mo of born.filter(g => g.sex === 'f' && g.born < snap.age - 20 && g.died == null)) {
        const n = poisson(3 * crowd * steps); if (!n) continue;
        let fa = null, bd = 30; for (const m of men) { if (mo.mother != null && m.mother === mo.mother && m.father === mo.father) continue; const d = cellDist(m.cell, mo.cell) + R() * 4; if (d < bd) { bd = d; fa = m; } }
        if (!fa) continue;
        for (let k = 0; k < n; k++) {
          const c = bear(mo, fa, 'born'); if (!c) break;
          if (!coupleBirthDone) { coupleBirthDone = true; c.notable = true; ev(snap.age, '💞', `${mo.name} and ${fa.name} have a child, ${c.name} — the first god born to a mother and a father`, c.id, true); }
        }
      }
      while (popMarks.length && born.length >= popMarks[0]) { ev(snap.age, '👪', `${born.length} born gods now live in Heaven above Veyra`, null, false); popMarks.shift(); }
    }
    // ---- HEAVEN'S HIERARCHY: it is first formed by war, out of the want for the throne ----
    // Once Heaven is crowded enough for rank to matter, every house (a first god and the born gods
    // descended from them through their mothers) wants the throne. The strongest house usually wins.
    // Wars come again when the throne falls empty, or when a house grows far stronger than the throne's.
    if (level > 0 && first.length) {
      const houses = new Map();
      for (const g of first) houses.set(g.id, { head: g, str: g.power * 4, members: [] });
      for (const g of born) { const H = houses.get(g.house); if (H) { H.members.push(g); H.str += g.power; } }
      const throneHouse = throne && houses.get(throne.id);
      const rival = throneHouse && [...houses.values()].filter(H => H !== throneHouse).sort((a, b) => b.str - a.str)[0];
      const why = !throne && !wars.length && born.length >= 25 ? 'first' : throne && throne.died != null ? 'empty' : rival && rival.str > 2.5 * throneHouse.str && R() < 0.2 ? 'rebellion' : null;
      if (why && houses.size >= 2) {
        const hs = [...houses.values()], w = hs.map(H => H.str * H.str), tot = w.reduce((a, b) => a + b, 0);
        let x = R() * tot, win = hs[0]; for (let i = 0; i < hs.length; i++) { x -= w[i]; if (x <= 0) { win = hs[i]; break; } }
        const nth = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'][wars.length] || `${wars.length + 1}th`;
        const war = { n: wars.length + 1, name: `the ${nth} War for the Throne`, age: snap.age, why, winner: win.head.id, fallen: [], dead: 0, vanquished: [] };
        const lead = why === 'first' ? `Every house in Heaven wants the throne, and none will kneel. ${war.name[0].toUpperCase() + war.name.slice(1)} begins` :
          why === 'empty' ? `The throne of Heaven stands empty after ${throne.name} is gone. ${war.name[0].toUpperCase() + war.name.slice(1)} begins` :
          `The house of ${rival.head.name} has grown far stronger than the throne's and rises against ${throne.name}. ${war.name[0].toUpperCase() + war.name.slice(1)} begins`;
        for (const H of hs) {
          const lost = H !== win;
          for (const g of H.members) if (R() < (lost ? 0.35 : 0.15)) { g.died = snap.age; g.cause = 'war'; war.dead++; }
          if (lost && R() < 0.12) { H.head.died = snap.age; H.head.cause = 'war'; war.fallen.push(H.head.name); }
          else if (lost) war.vanquished.push(H.head.id);
        }
        born = born.filter(g => g.died == null); first = first.filter(g => g.died == null);
        if (throne && throne.id !== win.head.id && throne.died == null) war.deposed = throne.name;
        reigns.push({ god: win.head.id, from: snap.age, how: war.name });
        throne = win.head; throne.everSovereign = 1; wars.push(war);
        for (const H of hs) if (H !== win && H.head.died == null) H.head.vanquishedIn = war.n; win.head.vanquishedIn = null;
        ev(snap.age, '⚔️', `${lead}. ${war.dead} born gods die and descend to Hell` + (war.fallen.length ? `; the first god${war.fallen.length > 1 ? 's' : ''} ${war.fallen.join(' and ')} ${war.fallen.length > 1 ? 'are' : 'is'} torn apart, their mana scattered into the ley lines` : '') + `. ${win.head.name}, ${win.head.title}, takes the throne` + (war.deposed ? `, casting down ${war.deposed}` : '') + (why === 'first' ? ' — and Heaven has a hierarchy for the first time' : ''), win.head.id, true);
      }
    }
    const living = first.length + born.length; if (living > peak) peak = living;
    // rank in Heaven's hierarchy (once there is one)
    const rank = g => !throne ? null : g.kind === 'first' ? (g === throne ? 'throne' : g.vanquishedIn ? 'vanquished-high' : 'high')
      : g.house === throne.id ? 'royal' : all[g.house] && all[g.house].died == null ? 'noble' : 'lesser';   // a house whose first god is gone has no one to speak for it
    bySnap.set(snap.age, first.map(g => ({ id: g.id, cell: g.cell, power: g.power, rank: rank(g) })).concat(born.map(g => ({ id: g.id, cell: g.cell, power: g.power, rank: rank(g), house: g.house }))));
  }
  return { gods: all, events, wars, reigns, bySnap: [...bySnap], level, peak, ever: all.length, firstCount: all.filter(g => g.kind === 'first').length };
}

// living gods at a geological age (Myr), from the nearest earlier snapshot
function at(H, ageMyr) {
  let best = null; for (const [age, gs] of H.bySnap) if (age <= ageMyr + 1) best = gs;
  return best || [];
}

G.Gods = { history, at, DOMAINS, BORN, STARVE, BREATH };
})(typeof window !== 'undefined' ? window : self);
