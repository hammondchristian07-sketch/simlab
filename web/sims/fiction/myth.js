// MYTH — the history of the gods, ported from the World Sim (porting guide, Reborn King Chronicle).
//
// How it works (same principles as the World Sim):
//  • A deterministic, rule-based history. The output is an ordered LEDGER of events; every event
//    names the earlier events that caused it. The ledger is canon: nothing in it is ever rewritten.
//  • The main loop steps 1 million years; each step runs an ordered list of rules (Founding Gods,
//    Great Gods, Heaven, the underworld). Some subjects zoom in with their own finer minor sims
//    (the War in Heaven runs in 100,000-year cells).
//  • DICE ARE KEYED to what they are about and the step they fall in ("god X, betrayal, step N"), never
//    drawn from one stream — so the same seed and settings always tell the same story, and changing one
//    thing does not reshuffle every later roll. STEP SIZE MATTERS (the user's rule): every step gives each
//    rule its own chance, so finer steps mean more chances and more events. Slow processes that are not
//    chances (forging skill, the thinner gods, demons breeding) still run on real time.
//  • ACTORS carry character sheets: traits (changed only by dated events), stats, feelings stored as
//    dated moments that fade when read, views of each other, goals, secrets and beliefs. Decisions read
//    the sheet AS IT WAS at the decision's date.
//  • CAUSE AND EFFECT: big acts need pressure first (grudges, claims, losses); dice only tip what is
//    already loaded. Actors decide from what they BELIEVE (reports can be false); the outcome uses the
//    TRUE state.
//  • RIPPLES carry consequences to the other sims (the cosmos, the plates, the people): each has an id,
//    a time, a kind and a severity, and a receiver never applies the same id twice.
(function (G) {
'use strict';
const MY = 1e6;

// ---------- keyed dice ----------
function h32(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 16; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489909) >>> 0; h ^= h >>> 16; return h >>> 0; }
function Dice(seed) {
  const u = (key, i = 0) => h32(seed + '|' + key + '|' + i) / 4294967296;
  return {
    u,
    pick: (key, arr, i = 0) => arr[Math.floor(u(key, i) * arr.length)],
    // every window of `win` years inside [t0, t1) gets its own roll; returns the windows that fire,
    // each with a keyed moment inside it, so the result never depends on the outer step
    windows(key, t0, t1, win, p) {
      const out = [];
      for (let w = Math.floor(t0 / win); w * win < t1; w++) {
        const at = w * win + Math.floor(u(key + '@', w) * win);
        if (at < t0 || at >= t1) continue;
        if (u(key, w) < (typeof p === 'function' ? p(at) : p)) out.push(at);
      }
      return out;
    },
  };
}

// ---------- names ----------
const SYLS = ['ka', 'ru', 'vi', 'no', 'sha', 'to', 'mi', 'la', 'de', 'ri', 'su', 'ko', 'ne', 'tha', 'vu', 'li', 'se', 'da', 'ku', 'mo', 'ta', 'ni', 'ra', 'si'];
const DOUBLE = ['aa', 'ii', 'uu', 'ee'];
function godName(D, key) {   // the Old Tongue: soft syllables and one long vowel, e.g. Noveraan, Tonuur
  const n = 2 + Math.floor(D.u(key, 1) * 2), long = Math.floor(D.u(key, 2) * n); let s = '';
  for (let i = 0; i < n; i++) { let syl = SYLS[Math.floor(D.u(key, 10 + i) * SYLS.length)]; if (i === long) syl = syl.slice(0, -1) + DOUBLE[Math.floor(D.u(key, 3) * DOUBLE.length)]; s += syl; }
  if (D.u(key, 4) < 0.5) s += D.pick(key + 'end', ['n', 'r', 'l', '']);
  return s[0].toUpperCase() + s.slice(1);
}
const HUMAN_SYL = ['fi', 'mi', 'we', 'se', 'sa', 'ri', 'ho', 'da', 'ta', 'ne', 'ka', 'vo', 'is', 'or', 'ue', 'ha', 'ru', 'le'];
function humanName(D, key) { const n = 2 + (D.u(key, 1) < 0.3 ? 1 : 0); let s = ''; for (let i = 0; i < n; i++) s += HUMAN_SYL[Math.floor(D.u(key, 2 + i) * HUMAN_SYL.length)]; return s[0].toUpperCase() + s.slice(1); }

// ---------- character sheets ----------
const TRAIT_STATS = {   // how a trait shifts the stats it touches
  gentle: { temper: -2, loyalty: 1 }, solemn: { wisdom: 1, charisma: -1 }, forgiving: { temper: -1, loyalty: 1 }, patient: { wisdom: 1, ambition: -1 },
  proud: { ambition: 2, charisma: 1 }, craven: { strength: -1, loyalty: -1 }, playful: { cunning: 1, loyalty: -1 }, treacherous: { cunning: 2, loyalty: -3 },
  curious: { wisdom: 1, cunning: 1 }, restless: { ambition: 1, loyalty: -1 }, generous: { charisma: 1, loyalty: 1 }, solitary: { charisma: -2 },
  steadfast: { loyalty: 2 }, vengeful: { temper: 2 }, fierce: { strength: 2, temper: 1 }, greedy: { ambition: 2, loyalty: -1 }, devout: { loyalty: 1 },
  maker: { wisdom: 1 }, cruel: { temper: 1, charisma: -1 }, deceitful: { cunning: 2, loyalty: -2 }, cold: { charisma: -1 }, truthful: { loyalty: 1 },
  humble: { ambition: -2 }, rash: { temper: 2, wisdom: -1 }, brave: { strength: 1 }, gregarious: { charisma: 2 }, faithful: { loyalty: 2 }, wise: { wisdom: 2 },
  bitter: { temper: 1 }, 'dark-touched': {}, oathbreaker: { loyalty: -1 },
};
const STATS = ['strength', 'wisdom', 'cunning', 'charisma', 'ambition', 'loyalty', 'temper'];
function makeActor(D, id, name, kind, traits, at, extra) {
  const a = { id, name, kind, traitLog: [], feelings: [], goals: [], secrets: [], beliefs: [], born: at, died: null, alive: true, ...extra };
  for (const t of traits) a.traitLog.push({ at, t, add: true, why: 'woke with it' });
  a.base = {}; for (const s of STATS) a.base[s] = 4 + Math.floor(D.u('stat:' + id + ':' + s) * 4);
  return a;
}
function traitsAt(a, t) { const s = new Set(); for (const e of a.traitLog) if (e.at <= t) e.add ? s.add(e.t) : s.delete(e.t); return s; }
function has(a, t, trait) { return traitsAt(a, t).has(trait); }
function gainTrait(a, t, trait, why) { if (!has(a, t, trait)) a.traitLog.push({ at: t, t: trait, add: true, why }); }
function stat(a, s, t) { let v = a.base[s]; for (const tr of traitsAt(a, t)) v += (TRAIT_STATS[tr] && TRAIT_STATS[tr][s]) || 0; return Math.max(0, v); }
// feelings are dated moments; their weight is worked out when read, so they fade the same at any step
function feel(a, toward, kind, amt, at, why, halfMy) { a.feelings.push({ toward, kind, amt, at, why, half: (halfMy || 1500) * MY }); }
function feeling(a, toward, kind, t) { let v = 0; for (const f of a.feelings) if (f.toward === toward && f.kind === kind && f.at <= t) v += f.amt * Math.pow(0.5, (t - f.at) / f.half); return v; }
// how one actor sees another: fondness and trust minus grudge and distrust
function regard(a, b, t) { return feeling(a, b, 'fond', t) + feeling(a, b, 'trust', t) - feeling(a, b, 'grudge', t) - feeling(a, b, 'distrust', t); }

// ---------- the ledger ----------
function Ledger() {
  const L = { events: [], ripples: [], n: 0, rid: 0 };
  L.ev = (t, icon, area, text, o = {}) => { const e = { id: ++L.n, t: Math.round(t), icon, area, text, causes: o.causes || [], actors: o.actors || [], major: !!o.major }; L.events.push(e); return e.id; };
  L.send = (kind, at, data, cause) => { const r = { id: 'r' + (++L.rid), kind, at: Math.round(at), cause, ...data }; L.ripples.push(r); return r; };
  return L;
}

// ---------- canon tables (the Chronicle) ----------
const FOUNDING = [
  { key: 'gentle', name: 'the Gentle One', primary: 'gentle', pool: ['solemn', 'forgiving', 'generous', 'patient'] },
  { key: 'patient', name: 'the Patient One', primary: 'patient', pool: ['proud', 'craven', 'solitary', 'steadfast'] },
  { key: 'playful', name: 'the Playful One', primary: 'playful', pool: ['treacherous', 'curious', 'generous', 'restless'] },
  { key: 'restless', name: 'the Restless One', primary: 'restless', pool: ['patient', 'generous', 'curious', 'deceitful'] },
  { key: 'curious', name: 'the Curious One', primary: 'curious', pool: ['solitary', 'steadfast', 'proud', 'patient'] },
  { key: 'solemn', name: 'the Solemn One', primary: 'solemn', pool: ['vengeful', 'solitary', 'devout', 'cold'] },
  { key: 'fierce', name: 'the Fierce One', primary: 'fierce', pool: ['greedy', 'devout', 'steadfast', 'maker', 'proud'] },
  { key: 'proud', name: 'the Proud One', primary: 'proud', pool: ['cruel', 'restless', 'deceitful', 'vengeful'] },
];
// where each nature settles, when the place exists, and why
const SETTLE = {
  curious: ['among the first stars', 'firstStars', 'because there was more there to learn than anywhere else'],
  fierce: ['at the spreading edge of the universe', 'firstStars', 'because it could hold the place against anything'],
  patient: ['in the empty dark between the galaxies', 'galaxies', 'because it had waited long enough to be sure'],
  solemn: ['in a glowing cloud of newborn stars', 'firstStars', 'because the place was silent'],
  proud: ['beside a pair of circling stars', 'firstStars', 'the grandest place it had found'],
  restless: ['on the long road between the galaxies', 'galaxies', 'only because it was tired of going'],
  gentle: ['in the heart of a great spiral galaxy', 'spiral', 'because the place was quiet and the light was kind'],
  playful: ['in the core of an old galaxy', 'oldGalaxy', 'because the place amused it'],
};
const COSMIC = { firstStars: 1.25e8, galaxies: 4.0e8, spiral: 1.02e9, oldGalaxy: 1.9e9 };
const CHILD_ROLES = ['singer of its laws', 'bearer of its messages', 'warden of its mana', 'tender of its young stars', 'watcher of the far dark', 'keeper of its borders'];
const PURPOSES = {
  curious: [['reach the place where the universe is still being made', 2.0e9, 'wisdom'], ['finish a refuge no god will ever find', 2.9e9, 'cunning']],
  playful: [['reach the place where the universe is still being made', 2.3e9, 'cunning'], ['play its greatest trick on the Curious One', 5.1e9, 'cunning']],
  gentle: [['shelter every young star of his galaxy from the dying giants', 3.4e9, 'wisdom']],
  fierce: [['hold more mana than anywhere else in the universe', 5.8e9, 'strength'], ['drive the Patient One out of its dark', 3.0e9, 'strength']],
  restless: [['set foot in every galaxy', 6.0e9, 'ambition'], ['make the long road between the galaxies a safe place to be born', 5.7e9, 'loyalty']],
  patient: [['outshine the Curious One', 1.8e9, 'charisma']],
  solemn: [['break the Proud One', 6.0e9, 'strength'], ['build a refuge', 7.0e9, 'wisdom']],
  proud: [['set foot in every galaxy', 5.0e9, 'ambition'], ['outshine the Solemn One', 6.2e9, 'charisma']],
};
const WORKS = {
  fierce: ['a ring of newborn stars', 'two stars spun into a pair that circle forever', 'a wide halo of light', 'the Shrine of the First Law', 'the Treasury', 'the Burning Wall', 'the Basin of Mana', 'the Forge'],
  gentle: ['the Cradle', 'the Long Hall', 'the Silent Field', 'the Long Light'],
  patient: ['the Still Place', 'the Throne-Star', 'the Hall of Its Light', 'the Slow Garden'],
  curious: ['the Watchpoint', 'the Collection', 'the Far Room'],
  playful: ['the Echo', 'the Maze of Lights'],
  solemn: ['the Quiet Vault'], proud: ['the Mirror of Its Light'], restless: ['the Waystones'],
};
const QUARREL_TOPICS = ['whose light was older', 'a cloud of gas both wanted', 'the right to name a star', 'a broken promise of passage', 'a trick that was not laughed at'];
// the Great Gods: one work each, made in this order, Stone first and Time last
const GREAT = [
  { d: 'Stone', the: 'Stone', pool: ['gentle', 'solemn', 'truthful', 'patient'], gift: 'strength', servants: 'stone-wardens', place: 'the great halls', part: 'raised the great halls of Heaven and the endless stairs between them' },
  { d: 'Seas', the: 'the Seas', pool: ['gentle', 'generous', 'treacherous', 'restless', 'vengeful'], gift: 'mana', servants: 'tide-keepers', place: 'the sea of glass', part: 'laid the sea of glass, through which Heaven sees the world below' },
  { d: 'Air', the: 'the Air', pool: ['forgiving', 'steadfast', 'solitary', 'cold'], gift: 'mana', servants: 'wind-heralds', place: 'the high winds', part: 'wove the winds that carry voices from hall to hall' },
  { d: 'Fire', the: 'Fire', pool: ['solemn', 'forgiving', 'cold', 'devout', 'treacherous', 'rash'], gift: 'temper', servants: 'forge-smiths', place: 'the hearth-fires', part: 'lit the hearth-fires, which have never once gone out' },
  { d: 'Worlds', the: 'Worlds', pool: ['brave', 'rash', 'humble', 'proud'], gift: 'strength', servants: 'gate-wardens', place: 'the gates', part: 'hung the gates of Heaven, which open onto the world below' },
  { d: 'Light', the: 'Light', pool: ['gentle', 'playful', 'forgiving', 'treacherous', 'proud'], gift: 'charisma', servants: 'lamp-bearers', place: 'the lamps', part: 'hung Heaven\'s lamps, so that it is never dark there' },
  { d: 'Life', the: 'Life', pool: ['gentle', 'solemn', 'gregarious', 'faithful', 'generous'], gift: 'maker', servants: 'gardeners', place: 'the gardens', part: 'planted gardens whose trees bear fruit no world has ever grown' },
  { d: 'Time', the: 'Time', pool: ['patient', 'solemn', 'forgiving', 'humble', 'fierce', 'wise'], gift: 'wisdom', servants: 'count-keepers', place: 'the great count', part: 'set up the great count, the measure by which Heaven keeps its days' },
];
// the twelve Heads Time makes from the dead: canonical names, sexes, and the pairs their domains fall into
const HEADS = [
  { d: 'Death', name: 'Druuru', sex: 'm' }, { d: 'Souls', name: 'Isiivi', sex: 'f' }, { d: 'Light', name: 'Ivediiri', sex: 'm' }, { d: 'Night', name: 'Toskodiiri', sex: 'f' },
  { d: 'War', name: 'Kaan', sex: 'm' }, { d: 'Memory', name: 'Usiin', sex: 'f' }, { d: 'Stone', name: 'Skaal', sex: 'm' }, { d: 'Seas', name: 'Mevuul', sex: 'f' },
  { d: 'Fire', name: 'Thakuun', sex: 'm' }, { d: 'Life', name: 'Kiniiri', sex: 'f' }, { d: 'Sky', name: 'Mosiil', sex: 'f' }, { d: 'Worlds', name: 'Latiiri', sex: 'f' },
];
const HOUSES = [
  { pair: ['Death', 'Souls'], name: 'the Crossing', kids: [['Noviil', 'f', 'ancestors'], ['Sosuuru', 'm', 'shades'], ['Laruun', 'm', 'ghosts']], work: 'guarded the gates of Heaven and carried messages on the winds' },
  { pair: ['Light', 'Night'], name: 'Twilight', kids: [['Dadiiri', 'f', 'eclipses'], ['Semiiri', 'm', 'evening'], ['Avuuru', 'f', 'comets']], work: 'tended the lamps of Heaven' },
  { pair: ['War', 'Memory'], name: 'Legends', kids: [['Nulaara', 'm', 'victory'], ['Uriin', 'f', 'honour']], work: 'kept the great count and waited on the Heads at the Gathering' },
  { pair: ['Stone', 'Seas'], name: 'the Shore', kids: [['Liisi', 'm', 'cliffs'], ['Deriil', 'm', 'islands'], ['Risuun', 'm', 'pearls'], ['Koniin', 'm', 'sea-foam']], work: 'watched the world through the sea of glass and mended the halls and the endless stairs' },
  { pair: ['Fire', 'Life'], name: 'the Hearth', kids: [['Diruun', 'f', 'flame'], ['Mulaara', 'm', 'embers'], ['Kriil', 'm', 'warmth'], [null, 'f', null]], work: 'kept the hearth-fires and tended the gardens' },
];
const KIVIIN = [
  ['Of the Count and the Throne', 'twelve'], ['Of the Twelve', 'twelve'], ['Of Names and Speech', 'twelve'], ['Of the Halls of Heaven', 'twelve'], ['Of the Sea of Glass and the World Below', 'twelve'], ['Of the Forbidden Dark', 'twelve'],
  ['Of Houses and Marriage', 'marriage'], ['Of the Keepers of the Law', 'keepers'], ['Of Birth and Fading', 'fading'], ['Of the Houses at War', 'houseWar'], ['Of Work', 'work'], ['Of the Fallen', 'fallen'], ['Of Empty Seats', 'raised'],
];
const LAWS = [
  ['the Law Against Rising', 'A Head who rises against Time is judged before the empty throne, and cast down or put to death.'],
  ['the Law of the Unlit Lamp', 'A god who lets a lamp of Heaven go out lights it again with its own light, and stands beside it until the next turning.'],
  ['the Law of the True Word', 'A god who lies before the empty throne has its lie counted against it, and is given no seat for a hundred turnings.'],
  ['the Law of Address', 'A god who speaks a Head\'s name to its face is made to wait a whole turning for its answer.'],
  ['the Law of the Winds', 'A god who bends a message given to the winds is silenced for a turning of the count.'],
  ['the Law of Kept Work', 'A god who takes up another house\'s work without Time\'s word is sent back to its own, and watched.'],
  ['the Law of the Gardens', 'A god who carries a fruit of Heaven\'s gardens to the gates is set to the lowest work of its house for a turning.'],
  ['the Law of the Stairs', 'A god who counts the endless stairs aloud is set to climb them in silence until the number leaves it.'],
];
const FEUD_CAUSES = ['a broken oath', 'an insult at a wedding', 'a marriage one house forbade', 'a killing no one would own', 'who would stand nearest to Time'];
const UNDER_WORKS = ['opened a river that ran with dark energy instead of water', 'lit fires that burned without giving any light', 'grew a forest of black glass in the deepest part of the dark',
  'wove a sky of shadow over the underworld', 'raised a throne of black stone that drank the light around it', 'carved great halls out of the dark beneath the world',
  'sealed the underworld\'s roof, so that Heaven could no longer see in', 'built a gate that only the fallen could pass'];

// =====================================================================================
function create(seed, opts) {
  opts = opts || {};
  const D = Dice('myth' + (seed | 0)), L = Ledger();
  const W = { seed, D, L, t: 0, step: opts.step || MY, warStep: opts.warStep || 1e5, actors: {}, founding: [], great: [], heads: [], houses: [], flags: {}, snaps: [], worldForm: null, starAt: null,
    throne: null, rightHand: null, high: [], low: [], kiviin: [], keepers: null, cases: 0, caseLog: [], war: null, wars: [], civilWars: [], feuds: [], fallen: [], under: { works: [], ruler: null, demons: 0, dark: 0 },
    heaven: null, thinCap: 0, steer: null, plates: null, lineage: null };
  const add = a => (W.actors[a.id] = a);
  // ---- the eight wake, one by one, out of the densest knots of energy ----
  for (const f of FOUNDING) {
    const extra = []; const pool = f.pool.slice();
    const n = 2 + (D.u('ftraits:' + f.key) < 0.5 ? 1 : 0);
    for (let i = 0; i < n && pool.length; i++) extra.push(pool.splice(Math.floor(D.u('ftrait:' + f.key, i) * pool.length), 1)[0]);
    const wake = 1e4 + Math.floor(D.u('wake:' + f.key) * 3.4e5);
    W.founding.push(add(makeActor(D, f.key, f.name, 'founding', [f.primary, ...extra], wake, { nature: f.key, wake, deathless: true })));
  }
  W.founding.sort((a, b) => a.wake - b.wake);
  return W;
}

// ---- helpers over the world ----
const A = (W, id) => W.actors[id];
const livingGreat = (W, t) => W.great.filter(g => g.alive && g.born <= t);
const tf = t => t < 1e6 ? Math.round(t).toLocaleString('en-US') + ' years' : t >= 1e9 ? (t / 1e9).toFixed(t >= 1e10 ? 1 : 2) + ' billion years' : Math.round(t / 1e6) + ' million years';
const cap = s => s[0].toUpperCase() + s.slice(1);
const DOM = d => ({ Seas: 'the Seas', Sky: 'the Sky' })[d] || d;
const houseTitle = n => 'House of ' + (n.startsWith('the ') ? 'the ' + cap(n.slice(4)) : n);
const title = h => `${h.sex === 'f' ? 'Goddess' : 'God'} of ${DOM(h.domain)}`;
const pr = (h, k) => ({ he: h.sex === 'f' ? 'she' : 'he', him: h.sex === 'f' ? 'her' : 'him', his: h.sex === 'f' ? 'her' : 'his' })[k];
const list = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

// =====================================================================================
// RULE 1 — the Founding Gods' lives (one minor sim each; 1-million-year windows)
function foundingRules(W, t0, t1) {
  const { D, L } = W;
  for (const g of W.founding) {
    // waking (all within the first million years)
    if (!g.woke && g.wake < t1) {
      g.woke = L.ev(g.wake, '✴️', 'founding', `${cap(g.name)} wakes out of a dense knot of energy${W.founding.indexOf(g) === 0 ? ' — the first being of all, and it takes the shape of a person: a head, two arms, two legs, a face' : ''}`, { actors: [g.id] });
      if (W.founding.indexOf(g) === 0) { W.flags.shape = 1; }
    }
    // settling: where its nature leads it, once the place exists
    if (!g.settled) {
      const [where, need, why] = SETTLE[g.nature];
      const ready = COSMIC[need];
      const delay = (has(g, ready, 'patient') ? 2.5e8 : 0) + (has(g, ready, 'restless') ? 6e8 : 0) + Math.floor(D.u('settle:' + g.id) * 1.5e8);
      const at = ready + delay;
      if (at < t1 && at >= t0) {
        g.settled = at; g.place = where;
        g.settleEv = L.ev(at, '🌌', 'founding', `${cap(g.name)} settles ${where}, ${why}`, { actors: [g.id] });
        // rule alone, or draw lesser gods out of itself: its nature decides
        const tr = traitsAt(g, at);
        const family = g.nature !== 'gentle' && (tr.has('playful') || tr.has('generous') || tr.has('proud') || tr.has('restless')) && !tr.has('solitary');
        if (family) makeChildren(W, g, at); else if (g.nature !== 'gentle') { g.alone = true; L.ev(at, '👑', 'founding', `${cap(g.name)} rules its realm alone, all-powerful`, { causes: [g.settleEv], actors: [g.id] }); }
        if (g.nature === 'gentle') makeGreatGods(W, g, at + 2e7);
      }
    }
    if (!g.settled || g.settled >= t1) continue;
    const t = Math.max(t0, g.settled);
    // the first law: forbid dark energy in its realm (orderly natures do it soon; some never do)
    const tr = traitsAt(g, t);
    const order = ['devout', 'steadfast', 'solemn', 'gentle', 'fierce', 'curious', 'proud', 'maker'].filter(x => tr.has(x)).length - ['craven', 'playful', 'treacherous', 'deceitful'].filter(x => tr.has(x)).length * 0.5;
    if (!g.banned && order >= 1) for (const at of D.windows('ban:' + g.id, t, t1, W.step, 0.004 * order)) {
      g.banned = at; g.banEv = L.ev(at, '📜', 'founding', `${cap(g.name)} forbids any being in its realm to draw on dark energy${W.flags.firstBan ? '' : ' — the first law the gods ever made'}`, { actors: [g.id] }); W.flags.firstBan = 1; break;
    }
    // temptation: a restless or curious god that banned the dark may secretly try it
    if (g.banned && !g.darkTouched && (tr.has('restless') || tr.has('deceitful')) && t > g.banned)
      for (const at of D.windows('dark:' + g.id, t, t1, W.step, 0.0003)) {
        g.darkTouched = at; gainTrait(g, at, 'dark-touched', 'drew on the dark it had forbidden');
        g.secrets.push({ what: 'drew on dark energy, against its own law', at, out: null, ev: L.ev(at, '🌑', 'founding', `${cap(g.name)} breaks its own law: it draws on the dark to feel what the forbidden thing is, and tells no one`, { causes: [g.banEv], actors: [g.id] }) });
        break;
      }
    // secrets come out: a hidden thing is found out by a curious or watchful god after enough time
    for (const s of g.secrets) if (!s.out && t1 > s.at + 5e8) for (const at of D.windows('secret:' + g.id + ':' + s.at, Math.max(t, s.at + 5e8), t1, W.step, 0.0008)) {
      s.out = at; L.ev(at, '🗝️', 'founding', `It comes out that ${g.name} ${s.what}` + (s.what.includes('dark') ? '. The gods who keep the ban turn from it' : '. The others laugh, though not to its face'), { causes: [s.ev], actors: [g.id] });
      for (const o of W.founding) if (o !== g && o.banned) feel(o, g.id, 'distrust', 3, at, 'broke the ban in secret', 4000);
      if (s.what.includes('dark')) gainTrait(g, at, 'oathbreaker', 'its secret came out');
      break;
    }
    // purposes: worked at over billions of years; success or failure is decided by its stats against the task
    if (!g.goalsSet) { g.goalsSet = 1; for (const [what, by, st] of PURPOSES[g.nature] || []) g.goals.push({ what, by: Math.max(by, g.settled + 3e8), st, from: g.settled, state: 'working' }); }
    for (const goal of g.goals) if (goal.state === 'working' && goal.by < t1) {
      const skill = stat(g, goal.st, goal.by) / 10, roll = D.u('goal:' + g.id + ':' + goal.what);
      goal.state = roll < 0.25 + skill * 0.55 ? 'achieved' : 'failed'; goal.at = goal.by;
      goal.ev = L.ev(goal.by, goal.state === 'achieved' ? '🏆' : '🥀', 'founding', goal.state === 'achieved' ? `${cap(g.name)} achieves what it set out to do: to ${goal.what}` : `${cap(g.name)} fails to ${goal.what}, and lets it go`, { actors: [g.id] });
      if (goal.state === 'failed' && (has(g, goal.by, 'proud') || has(g, goal.by, 'patient'))) g.secrets.push({ what: `had failed to ${goal.what}`, at: goal.by, out: null, ev: goal.ev });
    }
    // works: places made in its realm
    const works = WORKS[g.nature] || [];
    g.made = g.made || 0;
    if (g.made < works.length) for (const at of D.windows('work:' + g.id, t, t1, W.step, (tr.has('maker') ? 0.004 : 0.0012))) {
      if (g.made >= works.length) break;
      L.ev(at, '🏛️', 'founding', `${cap(g.name)} makes ${works[g.made]} in its realm`, { actors: [g.id] }); g.made++;
      for (const o of W.founding) if (o !== g && (has(o, at, 'greedy') || has(o, at, 'proud') || has(o, at, 'patient')) && D.u('envy:' + o.id + g.id, g.made) < 0.25) feel(o, g.id, 'envy', 1, at, 'envied its works', 2000);
    }
  }
  // meetings between wanderers: quarrels, friendships, tricks and revenge
  const F = W.founding;
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
    const a = F[i], b = F[j]; if (!a.settled || !b.settled) continue;
    const t = Math.max(t0, a.settled, b.settled); if (t >= t1) continue;
    const wander = x => (has(x, t, 'restless') ? 2 : 1) * (has(x, t, 'curious') ? 1.5 : 1) * (has(x, t, 'solitary') ? 0.4 : 1);
    for (const at of D.windows('meet:' + a.id + b.id, t, t1, W.step, 0.0009 * wander(a) * wander(b))) meeting(W, a, b, at);
  }
}
function meeting(W, a, b, at) {
  const { D, L } = W;
  const ta = traitsAt(a, at), tb = traitsAt(b, at);
  const hot = x => (x.has('proud') ? 1 : 0) + (x.has('fierce') ? 1 : 0) + (x.has('vengeful') ? 0.7 : 0) + (x.has('treacherous') ? 0.5 : 0) + (x.has('cruel') ? 0.5 : 0);
  const warm = x => (x.has('gentle') ? 1 : 0) + (x.has('generous') ? 1 : 0) + (x.has('restless') ? 0.5 : 0) + (x.has('forgiving') ? 0.5 : 0);
  const old = feeling(a, b.id, 'grudge', at) + feeling(b, a.id, 'grudge', at);   // memory: old quarrels shape new meetings
  const k = 'meetroll:' + a.id + b.id, r = D.u(k, at);
  const pQuarrel = Math.min(0.9, 0.12 + 0.22 * (hot(ta) + hot(tb)) + 0.15 * old - 0.1 * (warm(ta) + warm(tb)));
  const pFriend = Math.max(0, 0.08 + 0.18 * (warm(ta) + warm(tb)) - 0.2 * old - 0.1 * (hot(ta) + hot(tb)));
  const pair = [a.id, b.id].sort().join('|'); W.met = W.met || {}; const first = !W.met[pair]; W.met[pair] = (W.met[pair] || 0) + 1;
  // ESTRANGEMENT: gods who have quarrelled too often swear never to speak, and turn their backs when they pass.
  // It lasts until the grudges have faded and one of them is of a nature to make peace.
  W.estranged = W.estranged || {}; W.quarrels = W.quarrels || {};
  const es = W.estranged[pair];
  if (es) {
    const peacemaker = [a, b].find(x => { const tx = x === a ? ta : tb; return tx.has('forgiving') || tx.has('generous') || tx.has('gentle'); });
    if (old < 1.5 && peacemaker && D.u('mend:' + pair, at) < 0.5) {
      const other = peacemaker === a ? b : a;
      delete W.estranged[pair]; W.quarrels[pair] = [];
      L.ev(at, '🕊️', 'founding', `After ${tf(at - es.at)} of silence, ${peacemaker.name} speaks ${other.name}'s name again, and the two are reconciled`, { causes: [es.ev], actors: [a.id, b.id] });
      feel(a, b.id, 'fond', 0.8, at, 'reconciled', 3000); feel(b, a.id, 'fond', 0.8, at, 'reconciled', 3000);
    }
    return;
  }
  if (r < pQuarrel) {
    const topic = old > 0.5 && a.lastTopic && a.lastTopic[b.id] ? a.lastTopic[b.id] : D.pick('topic:' + pair, QUARREL_TOPICS, at);
    a.lastTopic = a.lastTopic || {}; a.lastTopic[b.id] = topic;
    const id = L.ev(at, '⚡', 'founding', `${cap(a.name)} and ${b.name} ${old > 0.5 ? 'meet again and quarrel again' : 'meet and quarrel'} over ${topic}, and part in anger`, { actors: [a.id, b.id] });
    (W.quarrels[pair] = W.quarrels[pair] || []).push(id);
    feel(a, b.id, 'grudge', 1 + (ta.has('vengeful') ? 1 : 0), at, 'quarrel over ' + topic, ta.has('vengeful') ? 6000 : 2500);
    feel(b, a.id, 'grudge', 1 + (tb.has('vengeful') ? 1 : 0), at, 'quarrel over ' + topic, tb.has('vengeful') ? 6000 : 2500);
    if (W.quarrels[pair].length >= 3 && old > 2.5) {
      const sw = stat(a, 'temper', at) + (ta.has('proud') ? 2 : 0) >= stat(b, 'temper', at) + (tb.has('proud') ? 2 : 0) ? a : b, ot = sw === a ? b : a;
      W.estranged[pair] = { at, ev: L.ev(at + 2, '🚫', 'founding', `After ${W.quarrels[pair].length} quarrels, ${sw.name} swears never to speak ${ot.name}'s name again. From now on the two turn their backs when they pass`, { causes: W.quarrels[pair].slice(-3), actors: [a.id, b.id] }) };
    }
    // pressure released: a grudge that has grown large enough may be paid back
    for (const [x, y, tx] of [[a, b, ta], [b, a, tb]]) {
      const g = feeling(x, y.id, 'grudge', at);
      if (g > 2.5 && (tx.has('vengeful') || tx.has('cruel') || tx.has('treacherous') || tx.has('fierce')) && D.u('revenge:' + x.id + y.id, at) < 0.6) {
        const how = tx.has('fierce') ? `drives ${y.name} off with fire and sends a burning star across its borders` : tx.has('cruel') ? `starves one of ${y.name}'s oldest stars and breaks a work it spent an age on` : tx.has('treacherous') ? `promises ${y.name} peace and breaks the promise the same age, then sells its secrets to its enemies` : `strikes ${y.name} when it is weakest and turns its own friends against it`;
        L.ev(at + 1, '🔥', 'founding', `${cap(x.name)} pays ${y.name} back: it ${how}`, { causes: [id], actors: [x.id, y.id] });
        feel(y, x.id, 'grudge', 1.5, at + 1, 'was paid back', 4000);
      }
    }
  } else if (r < pQuarrel + pFriend) {
    L.ev(at, '🤝', 'founding', `${cap(a.name)} and ${b.name} ${W.met[pair] > 1 && feeling(a, b.id, 'fond', at) > 0.3 ? 'renew their old friendship' : 'part as friends'}${D.u('gift:' + pair, at) < 0.4 ? ', and trade gifts: ' + D.pick('giftk:' + pair, ['a sphere of light', 'news of far places', 'a long silence shared'], at) : ''}`, { actors: [a.id, b.id] });
    feel(a, b.id, 'fond', 1, at, 'friendship', 3000); feel(b, a.id, 'fond', 1, at, 'friendship', 3000);
  } else if ((ta.has('playful') || tb.has('playful')) && D.u('trick:' + pair, at) < 0.5) {
    const [tk, tg] = ta.has('playful') ? [a, b] : [b, a], tgt = traitsAt(tg, at);
    const laughs = tgt.has('forgiving') || tgt.has('playful') || tgt.has('gentle');
    L.ev(at, '🎭', 'founding', `${cap(tk.name)} plays a trick on ${tg.name}, ` + (laughs ? 'who laughs it off' : 'who does not laugh, and sets the insult aside where it can find it again'), { actors: [tk.id, tg.id] });
    if (!laughs) feel(tg, tk.id, 'grudge', 1.5, at, 'a trick', 5000);
  }
}
function makeChildren(W, g, at) {
  const { D, L } = W, n = 3 + (has(g, at, 'playful') ? 1 : 0), roles = CHILD_ROLES.slice();
  g.children = [];
  for (let i = 0; i < n; i++) {
    const role = roles.splice(Math.floor(D.u('crole:' + g.id, i) * roles.length), 1)[0];
    const c = makeActor(D, g.id + ':c' + i, godName(D, 'child:' + g.id + i), 'lesser', [D.pick('ctrait:' + g.id, ['proud', 'faithful', 'curious', 'restless', 'playful', 'steadfast'], i)], at + i * 1e5, { maker: g.id, role });
    W.actors[c.id] = c; g.children.push(c.id);
  }
  L.ev(at, '✨', 'founding', `${cap(g.name)} draws ${n} lesser gods out of itself to serve it: ${list(g.children.map(id => `${A(W, id).name}, ${A(W, id).role}`))}`, { actors: [g.id] });
  // each child comes to want something of its own; its nature and its maker's decide what becomes of it
  for (const id of g.children) {
    const c = A(W, id), ct = traitsAt(c, at), mt = traitsAt(g, at), t = at + 5e7 + Math.floor(D.u('cfate:' + id) * 3e9);
    if (ct.has('proud') && mt.has('cruel')) {
      c.fate = 'cast out'; const e = L.ev(at + 2e6, '⚔️', 'founding', `${c.name} rises against ${g.name} almost at once and is cast out`, { actors: [id, g.id] });
      const host = W.founding.find(o => o !== g && (has(o, at, 'generous') || has(o, at, 'restless')));
      if (host) { L.ev(at + 3e6, '🏠', 'founding', `${cap(host.name)} takes ${c.name} in. ${cap(g.name)} does not forgive that`, { causes: [e], actors: [host.id, g.id] }); feel(g, host.id, 'grudge', 2, at + 3e6, 'sheltered its rebel child', 8000); }
    } else if (ct.has('playful') || (mt.has('playful') && D.u('ctrick:' + id) < 0.6)) {
      const seen = D.u('cseen:' + id) < 0.7; c.fate = 'stayed';
      L.ev(t, '🎭', 'founding', `${c.name} tries to play a trick on ${g.name}` + (seen ? ', is seen coming, and is ashamed' : ', and it works'), { actors: [id, g.id] });
    } else if (ct.has('curious') || ct.has('restless')) {
      c.fate = 'left'; L.ev(t, '🛤️', 'founding', `${c.name} leaves ${g.name} to ${ct.has('curious') ? 'map the far dark' : 'see the universe'}, and does not come back`, { actors: [id, g.id] });
    } else { c.fate = 'stayed'; L.ev(t, '🎁', 'founding', `${c.name} wants to give ${g.name} something it does not have, ${D.u('cgift:' + id) < 0.5 ? 'and finds it' : 'and finds nothing'}; it stays at its maker's side`, { actors: [id, g.id] }); }
  }
}

// =====================================================================================
// RULE 2 — the Great Gods, the forging of the world, Heaven, the vow
function makeGreatGods(W, gentle, at) {
  const { D, L } = W;
  for (let i = 0; i < GREAT.length; i++) {
    const s = GREAT[i], pool = s.pool.slice(), tr = [];
    if (s.d === 'Time') tr.push('patient', 'humble', 'wise');   // Time is made last, and already wise
    const n = s.d === 'Time' ? 1 : 2 + (D.u('gtn:' + s.d) < 0.5 ? 1 : 0);
    for (let k = 0; k < n && pool.length; k++) { const x = pool.splice(Math.floor(D.u('gtr:' + s.d, k) * pool.length), 1)[0]; if (!tr.includes(x)) tr.push(x); }
    const g = makeActor(D, 'gg:' + s.d, 'the Great God of ' + s.d, 'great', tr, at + i * 2e5, { domain: s.d, the: s.the, wounds: 0, captive: null, side: null, deathless: false });
    g.base.strength += s.gift === 'strength' ? 3 : 0; g.base.wisdom += s.d === 'Time' ? 4 : 0; g.base.cunning += s.d === 'Time' ? 3 : 0;
    g.champion = godName(D, 'champ:' + s.d);
    W.actors[g.id] = g; W.great.push(g);
    feel(g, gentle.id, 'fond', 2, at, 'its maker', 9000);
  }
  // affinities: some are drawn to each other from the first, some cannot abide each other
  for (let i = 0; i < W.great.length; i++) for (let j = i + 1; j < W.great.length; j++) {
    const a = W.great[i], b = W.great[j], r = D.u('aff:' + a.id + b.id);
    if (r < 0.12) { feel(a, b.id, 'fond', 2, at, 'drawn to each other from the first', 20000); feel(b, a.id, 'fond', 2, at, 'drawn to each other from the first', 20000); W.flags['drawn:' + a.id + b.id] = 1; }
    else if (r > 0.9) { feel(a, b.id, 'grudge', 1.5, at, 'could not abide each other', 20000); feel(b, a.id, 'grudge', 1.5, at, 'could not abide each other', 20000); }
  }
  W.gentleMade = L.ev(at, '🌟', 'founding', `${cap(gentle.name)} makes eight Great Gods to live beside him: human-shaped figures of light, the Gods of Formation, each with one work — ${W.great.map(g => g.the).join(', ')} — and he loves them as a maker loves what he has made`, { causes: [gentle.settleEv], actors: [gentle.id], major: true });
}
function greatRules(W, t0, t1) {
  const { D, L } = W, gentle = A(W, 'gentle');
  if (!W.great.length || W.great[0].born >= t1) return;
  // ---- the forging: skill grows with practice; each world made deepens their quarrels ----
  if (!W.worldForm) {
    const t = Math.max(t0, W.great[0].born + 1e8);
    W.forgeSkill = W.forgeSkill || 0;
    for (const at of D.windows('forge', t, t1, MY, 1)) {
      W.forgeSkill += 1;
      // quarrels while forging: hot tempers, and the one made to give way remembers
      for (const at2 of D.windows('fq', at, at + MY, MY, 0.012)) {
        const live = W.great.filter(g => g.domain !== 'Time');
        const a = live[Math.floor(D.u('fqa', at2) * live.length)], b = live[Math.floor(D.u('fqb', at2) * live.length)];
        if (a === b) continue;
        const topic = D.pick('fqt', ['how fast a new world should turn', 'whether a world needed life at all', 'where a world\'s seas should lie', 'how hot a young star should burn'], at2);
        const loser = stat(a, 'temper', at2) + D.u('fql', at2) * 4 > stat(b, 'temper', at2) + 2 ? b : a, winner = loser === a ? b : a;
        const id = L.ev(at2, '⚖️', 'heaven', `While forging, ${winner.the} and ${loser.the} quarrel over ${topic}. The Gentle One settles it, but no one forgets that ${loser.the} was made to give way`, { actors: [a.id, b.id] });
        feel(loser, winner.id, 'grudge', 2, at2, 'made to give way over ' + topic, 6000);
        W.forgeQuarrels = (W.forgeQuarrels || 0) + 1; W.lastForgeQuarrel = id;
      }
      if (W.forgeSkill === 700) L.ev(at, '🌊', 'heaven', 'The Great Gods make their first world: an ocean world with no land at all, made on purpose. No other galaxy has worlds made on purpose', { causes: [W.gentleMade] });
      if (W.forgeSkill === 820) L.ev(at, '⚙️', 'heaven', 'The Great Gods forge a world of iron plains', {});
      if (W.forgeSkill >= 900 + Math.floor(D.u('ourworld') * 120)) {
        // our world: Light lights the star, Worlds gathers the dust, the rest follow at once
        W.starAt = at; W.worldForm = at + 1.2e7;
        W.forgeEv = L.ev(at, '☀️', 'world', 'The Great God of Light sets a yellow star alight, meant for a world', { major: true });
        W.formEv = L.ev(W.worldForm, '🌍', 'world', 'The Great God of Worlds gathers the star\'s dust into a rocky ball, on purpose, where chance would have made nothing — a large world, about three times the size of Earth. Fire lights a fire in its heart; Time sets it turning and gives it days, nights and seasons; Stone raises its first continents out of the cooling crust; the Air weaves a thick, steady sky around it. Mana soaks into it with the dust, and its molten core drinks the mana in and will never run dry', { causes: [W.forgeEv], major: true });
        L.send('forge', at, { starAt: at, formAt: W.worldForm }, W.forgeEv);
        break;
      }
    }
    return;
  }
  // ---- after our world: seas, life, Heaven, the vow ----
  if (!W.flags.seas && W.worldForm + 1.4e8 < t1) { W.flags.seas = L.ev(W.worldForm + 1.4e8, '🌧️', 'world', 'The rain comes, and the Great God of the Seas gathers it into great seas', { causes: [W.formEv] }); }
  if (!W.flags.sow && W.worldForm + 4.4e8 < t1) {
    const life = A(W, 'gg:Life');
    if (life.alive) { W.flags.sow = L.ev(W.worldForm + 4.4e8, '🌱', 'world', 'The climate settles, and the Great God of Life sows the warm seas with the makings of life', { causes: [W.flags.seas], actors: [life.id] }); L.send('sowLife', W.worldForm + 4.4e8, {}, W.flags.sow); }
  }
  // the Gentle One cannot look away from this world; when his love for it is strong enough he makes it a Heaven
  if (W.flags.sow && !W.heaven) {
    for (const at of D.windows('heaven', Math.max(t0, W.worldForm + 4.5e8), t1, W.step, 0.02)) {
      W.heaven = { made: at, ev: L.ev(at, '☁️', 'heaven', 'Of all the worlds forged in his galaxy, the Gentle One finds he cannot look away from this one. He makes a realm for it and lays it over the world like a second sky: Heaven', { causes: [W.flags.sow], actors: ['gentle'], major: true }) };
      W.heaven.moved = at + 5e6;
      L.ev(at + 5e6, '🏛️', 'heaven', 'The eight Great Gods leave the galaxy\'s heart and make Heaven their home', { causes: [W.heaven.ev] });
      W.great.forEach((g, i) => { g.built = L.ev(at + 6e6 + i * 1.5e6, '🔨', 'heaven', `${cap(g.the)} ${GREAT.find(x => x.d === g.domain).part}`, { causes: [W.heaven.ev], actors: [g.id] }); });
      break;
    }
  }
  if (!W.heaven || W.heaven.made >= t1) return;
  // Time's count draws the others: they bring their quarrels to him before the throne
  const time = A(W, 'gg:Time');
  if (!W.vow) for (const g of W.great) if (g !== time && g.alive && !W.flags['toTime:' + g.id]) {
    const pull = feeling(g, time.id, 'trust', t0) + (has(g, t0, 'forgiving') || has(g, t0, 'solemn') ? 0.5 : 0);
    for (const at of D.windows('toTime:' + g.id, Math.max(t0, W.heaven.moved + 1e7), t1, W.step, 0.0012 + 0.001 * pull)) { W.flags['toTime:' + g.id] = at; feel(g, time.id, 'trust', 1.5, at, 'settled its quarrels', 9000); break; }
  }
  // the vow: weary of settling their quarrels, the Gentle One gives the world over and swears off
  if (!W.vow && (W.forgeQuarrels || 0) >= 3) for (const at of D.windows('vow', Math.max(t0, W.heaven.moved + 3e7), t1, W.step, 0.01)) {
    const went = W.great.filter(g => W.flags['toTime:' + g.id] && W.flags['toTime:' + g.id] <= at).map(g => g.the);
    if (went.length) L.ev(at - 1, '🕰️', 'heaven', `${cap(list(went))} have begun to bring their quarrels to Time before they bring them to the throne. Time notices, and says nothing`, { actors: [time.id] });
    W.vow = { at, ev: L.ev(at, '🤲', 'heaven', 'The Gentle One gives the world over to the Great Gods, and vows never to meddle in their affairs again. Now the empty throne is empty in earnest. The Great Gods look at the throne, and then at each other', { causes: [W.heaven.ev, W.lastForgeQuarrel], actors: ['gentle'], major: true }) };
    break;
  }
  // after the vow, the empty throne is pressure: ambition plus old grievances. A blow comes when a god's
  // grievance against another, sharpened by temper and by wanting the throne, is past bearing.
  if (W.vow && !W.war) {
    for (const at of D.windows('gathering', Math.max(t0, W.vow.at + 5e6), t1, W.step, 0.05)) {
      let best = null, bv = 0;
      for (const a of livingGreat(W, at)) for (const b of livingGreat(W, at)) if (a !== b && a !== time && b !== time) {
        const p = feeling(a, b.id, 'grudge', at) * (1 + stat(a, 'temper', at) / 8) * (1 + stat(a, 'ambition', at) / 10);
        if (p > bv) { bv = p; best = [a, b]; }
      }
      if (best && bv > 2.2 && D.u('blow', at) < Math.min(0.9, bv / 8)) { startWar(W, best[0], best[1], at); break; }
      // pressure keeps building while the throne stays empty
      for (const a of livingGreat(W, at)) for (const b of livingGreat(W, at)) if (a !== b && D.u('rub:' + a.id + b.id, at) < 0.01) feel(a, b.id, 'grudge', 0.6, at, 'rivalry before the empty throne', 4000);
    }
  }
}

// =====================================================================================
// RULE 3 — the War in Heaven (minor sim, 100,000-year cells)
function startWar(W, striker, struck, at) {
  const { D, L } = W, time = A(W, 'gg:Time');
  const cause = L.ev(at, '⚔️', 'heaven', `At the Gathering, before the empty throne, ${striker.the} strikes ${struck.the}. Their quarrel is old; the blow is new. It is the first time one Great God has raised a hand against another, and the Gentle One's last law breaks with it. Within the hour Heaven is at war`, { causes: [W.vow.ev], actors: [striker.id, struck.id], major: true });
  const war = W.war = { start: at, cause, sides: { A: [striker.id], B: [struck.id] }, battles: 0, dead: [], log: [], truce: null, cell: Math.floor(at / W.warStep), over: false, rumours: 0, found: 0 };
  striker.side = 'A'; struck.side = 'B'; war.shift = { at, ev: cause };
  for (const g of W.great) {
    if (g === striker || g === struck) continue;
    if (g === time) { g.side = 'count'; continue; }   // Time keeps the count; he takes no side, so every side thinks he might yet be won
    const lean = regard(g, striker.id, at) - regard(g, struck.id, at) + (D.u('lean:' + g.id) - 0.5);
    g.side = Math.abs(lean) < 1.2 ? (war.sides.A.length <= war.sides.B.length ? 'A' : 'B') : lean >= 0 ? 'A' : 'B'; war.sides[g.side].push(g.id);
    // what each goes in wanting: to keep a friend alive, to break an enemy, or only to live through it
    const friend = W.great.filter(o => o !== g && o !== time && feeling(g, o.id, 'fond', at) > 1).sort((x, y) => feeling(g, y.id, 'fond', at) - feeling(g, x.id, 'fond', at))[0];
    g.aim = friend ? { keep: friend.id } : feeling(g, (g.side === 'A' ? struck : striker).id, 'grudge', at) > 1.5 ? { break: (g.side === 'A' ? struck : striker).id } : { live: true };
  }
  striker.aim = { break: struck.id }; struck.aim = { break: striker.id };
  const names = s => list(war.sides[s].map(id => A(W, id).the));
  L.ev(at + 1, '🛡️', 'heaven', `Heaven splits two ways. ${cap(names('A'))} stand with ${striker.the}; ${names('B')} stand against it. Each Great God calls up the servants it made, and each goes in wanting something: ${W.great.filter(g => g.aim).map(g => g.aim.keep ? `${g.the} means to keep ${A(W, g.aim.keep).the} alive` : g.aim.break ? `${g.the} means to break ${A(W, g.aim.break).the}` : `${g.the} only wants to live through it`).join('; ')}. Time takes no side: he says he will keep the count of the war, as he keeps the count of everything`, { causes: [cause], major: true });
}
const PLACE = d => GREAT.find(x => x.d === d).place;
function power(W, g, t) { return stat(g, 'strength', t) * 1.0 + stat(g, 'cunning', t) * 0.4 + 2 - g.wounds * 1.6; }
function warRules(W, t0, t1) {
  if (!W.war || W.war.over) return;
  const { D, L } = W, war = W.war, time = A(W, 'gg:Time');
  const CELL = W.warStep;
  for (let c = Math.max(war.cell, Math.floor(t0 / CELL)); c * CELL < t1 && !war.over; c++) {
    const at = c * CELL + Math.floor(D.u('cellAt', c) * CELL);
    if (at < Math.max(t0, war.start + 1)) continue;
    war.cell = c + 1;
    const fighters = livingGreat(W, at).filter(g => g !== time);
    // wounds close slowly (gardens heal faster while Life lives on that side)
    for (const g of fighters) if (g.wounds > 0 && D.u('heal:' + g.id, c) < 0.006 + (A(W, 'gg:Life').alive && A(W, 'gg:Life').side === g.side ? 0.03 : 0)) g.wounds--;
    // captives: escape by cunning, or are let go for a price
    for (const g of fighters) if (g.captive && D.u('esc:' + g.id, c) < 0.01 + stat(g, 'cunning', at) * 0.003) { const where = g.captive; g.captive = null; L.ev(at, '🗝️', 'heaven', `${cap(g.the)} slips out of ${where} and goes back to its side`, { actors: [g.id] }); }
    // captives held long may come to see the war as their captor sees it
    for (const g of fighters) if (g.captive && g.captor && (has(g, at, 'forgiving') || stat(g, 'loyalty', at) < 4) && D.u('turn:' + g.id, c) < 0.008) {
      const captor = A(W, g.captor); g.side = captor.side; g.captive = null; feel(g, captor.id, 'trust', 2, at, 'came to see the war as its captor did', 5000);
      L.ev(at, '🔄', 'heaven', `Long held by ${captor.the}, ${g.the} comes to see the war as ${captor.the} sees it, and fights for it after that`, { actors: [g.id, captor.id] });
    }
    // Time's hidden hand: a false report that an ally means to betray (beliefs, not truth). He never acts
    // at random: he moves when the balance of the war has just shifted (a death, a capture, the first blow)
    // and one side looks like winning, and he aims at the weakest bond inside that side.
    if (war.shift && !war.shift.used && at >= war.shift.at + 2e5 && war.rumours < 4 && war.found < 2 && stat(time, 'cunning', at) >= 6) {
      war.shift.used = true;
      const sidesNow = {}; for (const g of fighters) if (!g.captive) (sidesNow[g.side] = sidesNow[g.side] || []).push(g);
      const pw = l => l.reduce((x, g) => x + power(W, g, at), 0);
      const lead = Object.values(sidesNow).sort((x, y) => pw(y) - pw(x))[0] || [];
      let target = null, ally = null, low = Infinity;
      if (Object.keys(sidesNow).length >= 2 && lead.length >= 2) for (const x of lead) for (const y of lead) if (x !== y) { const r = regard(x, y.id, at); if (r < low) { low = r; target = x; ally = y; } }
      if (target) {
        const shiftEv = war.shift.ev;
        war.rumours++;
        const believes = regard(target, ally.id, at) < 1.5 || has(target, at, 'rash');
        target.beliefs.push({ about: ally.id, claim: 'means to betray', at, src: 'rumour', true: false, conf: believes ? 0.8 : 0.2 });
        if (believes) feel(target, ally.id, 'distrust', 2, at, 'a rumour that it meant to betray', 1500);
        const rid = L.ev(at, '🕰️', 'heaven', `${cap(list(lead.map(g => g.the)))} are gaining the upper hand. A rumour reaches ${target.the} that ${ally.the} means to betray it. No one sees whose hand is in it` + (believes ? `; ${target.the} believes it` : `; ${target.the} does not believe it`), { causes: [shiftEv], actors: [target.id, ally.id] });
        // the rumour can be traced back: by the Seas' sea of glass, or by a cunning god
        const seer = fighters.find(g => (g.domain === 'Seas' || stat(g, 'cunning', at) >= 8) && D.u('trace:' + g.id, c) < 0.35);
        if (seer) { war.found++; for (const g of fighters) feel(g, time.id, 'distrust', 1.5, at + 1, 'found Time\'s hand in a rumour', 5000);
          L.ev(at + 1, '🔍', 'heaven', `${cap(seer.the)} finds Time's hand in the rumour and tells the others. ${war.found === 1 ? 'For the first time the Great Gods look at the one who keeps the count as a player in the war' : 'They begin to wonder what else he has done'}`, { causes: [rid], actors: [seer.id, time.id] }); }
      }
    }
    // envoys to Time: each side offers him anything; he answers that the count does not take sides
    if (D.u('envoy', c) < 0.004) { const g = fighters[Math.floor(D.u('envG', c) * fighters.length)]; if (g && !W.flags['envoy:' + g.id]) { W.flags['envoy:' + g.id] = 1; L.ev(at, '📨', 'heaven', `${cap(g.the)} sends to Time, offering anything he asks for if he joins it. He answers that the count does not take sides`, { actors: [g.id, time.id] }); } }
    // truce: when every side is bled, they stop — and the ambitious only wait to be stronger
    if (war.truce && at < war.truce.until) {
      const breaker = fighters.find(g => stat(g, 'ambition', at) >= 7 && g.wounds === 0 && D.u('break:' + g.id, c) < 0.03);
      if (breaker) { L.ev(at, '💢', 'heaven', `${cap(breaker.the)} breaks the truce. It had only ever been waiting to be stronger, and now it thinks it is`, { causes: [war.truce.ev], actors: [breaker.id] }); war.truce = null; }
      continue;
    }
    const sides = [...new Set(fighters.filter(g => !g.captive).map(g => g.side))];
    const avgW = fighters.reduce((a, g) => a + g.wounds, 0) / Math.max(1, fighters.length);
    if (sides.length >= 2 && avgW >= 1.6 && !war.truced && D.u('truce', c) < 0.05) {
      war.truced = 1; war.truce = { until: at + 5e6, ev: L.ev(at, '🕊️', 'heaven', `The war stops. ${cap(list(fighters.map(g => g.the)))} meet at the Gathering among the ruins and agree to fight no more for 5 million years. Time keeps the count of it`, { major: true }) };
      continue;
    }
    // one side has no one left free: the alliance breaks, every god wants the throne for itself
    if (sides.length < 2 && fighters.length >= 2 && !war.broken) {
      war.broken = at; fighters.forEach((g, i) => { g.side = 'own:' + g.id; });
      L.ev(at, '💔', 'heaven', `With no enemy left, ${list(fighters.map(g => g.the))} look at each other across the empty throne. Each still wants the throne for itself, and the alliance breaks without a word`, { major: true });
    }
    // betrayal: a god with low loyalty, high ambition and distrust of an ally strikes it from behind in council
    for (const g of (at - war.start > 1.5e7 ? fighters : [])) {
      if (g.captive) continue;
      const allies = fighters.filter(o => o !== g && o.side === g.side && !o.captive);
      for (const o of allies) {
        const pressure = (feeling(g, o.id, 'distrust', at) + feeling(g, o.id, 'grudge', at)) * (has(g, at, 'treacherous') ? 2 : 0.6) * (stat(g, 'ambition', at) + 2 - stat(g, 'loyalty', at)) / 6;
        if (pressure > 1.2 && D.u('betray:' + g.id + o.id, c) < 0.02 * pressure) {
          const kills = o.wounds >= 1 || D.u('betrayK:' + g.id + o.id, c) < 0.5;
          const id = L.ev(at, '🗡️', 'heaven', `${cap(g.the)} turns on its own side. In the middle of a council it strikes ${o.the} from behind` + (kills ? `, its ally, and kills it` : `, and wounds it`), { actors: [g.id, o.id], major: kills });
          if (kills) kill(W, o, g, at, id, `struck from behind in council by ${g.the}`); else { o.wounds += 2; feel(o, g.id, 'grudge', 4, at, 'betrayed', 8000); }
          g.side = 'turn:' + g.id; for (const f of fighters) if (f !== g) feel(f, g.id, 'distrust', 2, at, 'a betrayer', 6000);
          break;
        }
      }
    }
    // battles: the most aggressive free god leads its side against an enemy at the enemy's own place
    const free = fighters.filter(g => !g.captive && g.alive);
    if (free.length < 2) { if (free.length <= 1) return endWar(W, at, free[0]); continue; }
    const aggr = g => stat(g, 'temper', at) + (has(g, at, 'rash') ? 3 : 0) + (has(g, at, 'brave') ? 2 : 0) - g.wounds * 2;
    const leader = free.slice().sort((a, b) => aggr(b) - aggr(a))[0];
    if (D.u('battle', c) > 0.006 + Math.max(0, aggr(leader)) * 0.0012 + 0.004 * Math.min(5, (at - war.start) / 2e7)) continue;   // the longer it drags on, the more the ambitious want it settled
    const enemies = free.filter(g => g.side !== leader.side);
    if (!enemies.length) continue;
    const target = (leader.aim && leader.aim.break && enemies.find(e => e.id === leader.aim.break)) || enemies.slice().sort((a, b) => feeling(leader, b.id, 'grudge', at) - feeling(leader, a.id, 'grudge', at) || a.wounds - b.wounds)[0];
    battle(W, leader, target, at, c);
    if (!livingGreat(W, at).some(g => g !== time && g.alive && g.side !== livingGreat(W, at).find(x => x !== time && x.alive).side) && livingGreat(W, at).filter(g => g !== time).length <= 1) return endWar(W, at, livingGreat(W, at).find(g => g !== time));
  }
}
function battle(W, att, def, at, c) {
  const { D, L } = W, war = W.war;
  const live = livingGreat(W, at).filter(g => !g.captive && g.domain !== 'Time');
  const attSide = live.filter(g => g.side === att.side && g.wounds < 3), defSide = live.filter(g => g.side === def.side && g.wounds < 3);
  const seas = live.find(g => g.domain === 'Seas');
  const foresight = seas && seas.side === def.side ? 2.5 : 0;   // through the sea of glass the Seas see every army before it moves
  const home = 2;                                                // fighting at one's own place
  const pa = attSide.reduce((a, g) => a + power(W, g, at) * (g === att ? 1 : 0.35), 0) + D.u('ba', c) * 6;
  const pd = defSide.reduce((a, g) => a + power(W, g, at) * (g === def ? 1 : 0.35), 0) + home + foresight + D.u('bd', c) * 6;
  war.battles++;
  const n = (W.flags['bn:' + def.domain] = (W.flags['bn:' + def.domain] || 0) + 1);
  const where = PLACE(def.domain), bname = `the ${['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'][n - 1] || 'Last'} Battle of ${where.replace(/\b\w/g, c => c.toUpperCase()).replace(/^The /, 'the ').replace(/ Of /g, ' of ')}`;
  const win = pa > pd ? att : def, lose = win === att ? def : att, margin = Math.abs(pa - pd);
  lose.wounds += margin > 6 ? 2 : 1;
  let text = `${cap(bname)}: ${att.the} leads its side against ${def.the} at ${where}. ` + (win === att ? `${cap(def.the)} is ${margin > 6 ? 'badly wounded and driven from its own place' : 'wounded and thrown back'}` : `${cap(att.the)} is ${margin > 6 ? 'badly wounded' : 'thrown back wounded'}` + (foresight && def.side === seas.side ? ' — the Seas saw it coming in the sea of glass' : ''));
  if (D.u('champ', c) < 0.25) { const ch = D.u('champW', c) < 0.5 ? win : lose; text += `. ${ch.champion}, champion of ${ch.the}'s ${GREAT.find(x => x.d === ch.domain).servants}, holds the line alone while the rest regroup`; }
  const id = L.ev(at, '⚔️', 'heaven', text, { actors: [att.id, def.id], causes: [war.cause] });
  ripple(W, lose, at, id, margin);
  // beaten to its knees: killed by one who hates it or wants the throne, otherwise taken captive
  if (lose.wounds >= 3) {
    const hate = feeling(win, lose.id, 'grudge', at) + stat(win, 'ambition', at) / 4 + (has(win, at, 'cruel') || has(win, at, 'vengeful') ? 2 : 0);
    if (hate > 2.5 || war.broken || D.u('mercy', c) < 0.3) kill(W, lose, win, at + 1, id, `killed by ${win.the} at ${where}`);
    else { lose.captive = PLACE(win.domain); lose.captor = win.id; L.ev(at + 1, '⛓️', 'heaven', `${cap(win.the)} beats ${lose.the} to its knees and takes it captive in ${lose.captive}. ${cap(lose.the)}'s ${GREAT.find(x => x.d === lose.domain).servants} slip away in the night`, { causes: [id], actors: [win.id, lose.id] }); L.send('captive', at + 1, { domain: lose.domain, sev: 0.6 }, id); war.shift = { at: at + 1, ev: id }; }
  } else if (margin > 6 && lose.domain === 'Worlds' && D.u('flee', c) < 0.6) {
    L.ev(at + 1, '🚪', 'heaven', `${cap(lose.the)} flees through its own gates into the world below, where no other god can follow, and comes back only when its wounds have closed a little`, { causes: [id] }); lose.wounds = Math.max(0, lose.wounds - 1);
  }
}
const DEATH_BELOW = { Life: 'The gardens of Heaven stop bearing fruit, sickness runs through the beasts below, and life on the world is left to chance', Fire: 'The hearth-fires of Heaven, which had never once gone out, go out. Below, the world\'s heart flares and fire runs through the crust', Light: 'The lamps of Heaven go dark, and for the first time it is night in Heaven', Air: 'The winds of Heaven fall still; voices no longer carry from hall to hall, and storms tear across the world below for an age', Stone: 'The great halls stand empty, the endless stairs begin, slowly, to crack, and no god moves the continents any more', Seas: 'The sea of glass clouds over, and for a long while the gods cannot see the world below', Worlds: 'No more worlds are forged in the galaxy', Time: 'The great count stops' };
function kill(W, g, by, at, cause, how) {
  const { L } = W; g.alive = false; g.died = at; g.killedBy = by && by.id; W.war.dead.push(g.id);
  const kin = by && by.side === g.side ? ', its own kin' : '';
  const id = L.ev(at, '💀', 'heaven', `${by ? cap(by.the) : 'Time'} kills ${g.the}${kin}. ${DEATH_BELOW[g.domain]}. Time writes the death into the great count${W.war.dead.length === 1 ? ': the first a Great God has ever had' : ''}. Far away the Gentle One feels it, and holds to his vow`, { causes: [cause], actors: [g.id, by && by.id].filter(Boolean), major: true });
  for (const o of W.great) if (o.alive && o.domain !== 'Time' && feeling(o, g.id, 'fond', at) > 1) { feel(o, (by || {}).id, 'grudge', 5, at, `killed ${g.the}`, 20000); L.ev(at + 1, '🩸', 'heaven', `${cap(o.the)} had meant to keep ${g.the} alive, and failed. It swears over the death that ${by ? by.the : 'Time'} will answer for it`, { causes: [id], actors: [o.id] }); }
  feel(A(W, 'gentle'), 'grief', 'grief', 1, at, 'lost a god he made', 30000);
  L.send('greatDeath', at, { domain: g.domain, sev: 1 }, id);
  W.war.shift = { at, ev: id };
  return id;
}
// what Heaven's wounds do to the world below
function ripple(W, g, at, cause, margin) {
  const sev = Math.min(1, margin / 10);
  const kinds = { Fire: 'volcanoes', Light: 'sunDim', Worlds: 'wobble', Air: 'storms', Life: 'sickness', Stone: 'quakes', Seas: 'tides' };
  if (kinds[g.domain]) W.L.send(kinds[g.domain], at, { domain: g.domain, sev }, cause);
}
function endWar(W, at, last) {
  const { L, D } = W, war = W.war, time = A(W, 'gg:Time');
  war.over = true;
  if (last && last.alive) {
    // Time steps out of the count and meets the last of them
    const pt = power(W, time, at) + 4 + D.u('timeFight') * 4, pl = power(W, last, at) + D.u('lastFight') * 4;
    at += 2e6 + Math.floor(D.u('lastStand') * 3e6);
    L.ev(at - 1, '🕰️', 'heaven', `${cap(last.the)} is the last of them, with ${war.battles} battles behind it. It climbs toward the empty throne through the ruins — and before it reaches the throne, Time steps out of the count. He has fought in none of the battles; he has only kept the count of them`, { causes: [war.cause], major: true });
    if (pt >= pl) kill(W, last, time, at, war.cause, 'ended by Time');
    else { time.alive = false; time.died = at; W.throne = last.id; L.ev(at, '👑', 'heaven', `Time steps out of the count to end it — and ${last.the} kills him. ${cap(last.the)} climbs to the empty throne alone`, { major: true }); }
  }
  war.end = at;
  if (time.alive) {
    W.throne = time.id;
    const order = war.dead.map(id => A(W, id).the.replace(/^the /, ''));
    W.reignEv = L.ev(at + 2, '👑', 'heaven', `The war in Heaven is over after ${Math.round((at - war.start) / 1e6)} million years and ${war.battles} battles. Of the eight Great Gods only Time remains, and the top spot is his. He does not sit on the empty throne; he stands before it and counts the dead aloud, in the order they fell: ${list(order)}. His first law is the old one: no god of Heaven is ever to touch dark energy`, { causes: [war.cause], actors: [time.id], major: true });
  }
  const gentle = A(W, 'gentle'); gainTrait(gentle, at, 'bitter', 'kept his vow while his gods died');
  L.ev(at + 3, '🖤', 'founding', 'Far away, the Gentle One has kept his vow, though he came close to breaking it, and the grief leaves him bitter' + (['proud', 'solemn'].length ? '. ' + cap(list(W.founding.filter(f => has(f, at, 'proud') || has(f, at, 'cruel') || has(f, at, 'vengeful')).map(f => f.name))) + ' are glad to see the Great Gods fall' : ''), { causes: [W.reignEv || war.cause] });
  W.wars.push({ name: 'the War in Heaven', start: war.start, end: at, battles: war.battles, dead: war.dead.slice(), rumours: war.rumours });
}

// =====================================================================================
// RULE 4 — the reign of Time: the Twelve, their houses, the hierarchy, the Kiviin, feuds, civil wars
function heavenRules(W, t0, t1) {
  const { D, L } = W;
  if (!W.war || !W.war.over || W.throne !== 'gg:Time') return;
  const time = A(W, 'gg:Time');
  // the Twelve, made from the dead gods' energy
  if (!W.heads.length) {
    const at = W.war.end + 3.5e7; if (at >= t1) return;
    makeTwelve(W, at);
  }
  if (W.twelveAt >= t1) return;
  const t = Math.max(t0, W.twelveAt + 1);
  // the thinner gods: born and fade; Heaven holds as many as the dead gods' energy can hold
  for (const h of W.houses) h.gens = Math.floor((t1 - W.twelveAt) / 8806);
  // SEATS are not reshuffled on a timer: Time's regard for a Head changes only through events (its house is
  // judged, breaks the peace, stands with him or against him), and reorder() is called when that happens.
  const headsOf = hs => W.heads.filter(h => h.alive && !h.cast && h.house === hs.name);
  // the Kiviin: the keepers judge lesser gods who break it; a judged house may call the judgment unjust
  for (const at of D.windows('case', t, t1, W.step, 0.06)) {
    if (!W.keepers) break;
    const [law] = LAWS[1 + Math.floor(D.u('caseLaw', at) * (LAWS.length - 1))], house = W.houses[Math.floor(D.u('caseH', at) * W.houses.length)];
    W.cases++; W.lawBroken = W.lawBroken || {}; W.lawBroken[law] = (W.lawBroken[law] || 0) + 1;
    const unjust = house !== W.keepers && D.u('unjust', at) < 0.08 + 0.2 * Math.min(1, tension(W, house.name, W.keepers.name, at));
    let id = null;
    if (W.cases <= 3 || W.cases % 25 === 0 || unjust) id = L.ev(at, '⚖️', 'heaven', `The keepers of the law, ${W.keepers.name}, judge a god of ${house.name} under ${law}${W.cases % 25 === 0 ? ` — the ${W.cases}th judgment` : ''}` + (unjust ? `. ${cap(house.name)} calls the judgment unjust` : ''), {});
    if (unjust) {
      grievance(W, house.name, W.keepers.name, 0.7, 'a judgment its gods called unjust', id, at);
      for (const h of headsOf(house)) feel(time, h.id, 'distrust', 0.6, at, 'its house was judged under the Kiviin', 1500);
      for (const h of headsOf(W.keepers)) feel(time, h.id, 'trust', 0.2, at, 'its house kept the law', 1500);
      reorder(W, at + 1, false, id);
    }
  }
  // GRIEVANCES BETWEEN HOUSES. Every one comes from a real, dated event: a judgment called unjust, a seat
  // lost to a rival house, a marriage forbidden, an insult at a wedding, work taken over, the dead of the
  // last war. They fade over ages; a good marriage eases them. War comes only when they are past bearing.
  for (let i = 0; i < W.houses.length; i++) for (let j = i + 1; j < W.houses.length; j++) {
    const a = W.houses[i], b = W.houses[j], key = hkey(a.name, b.name);
    const big = a.share >= b.share ? a : b, small = big === a ? b : a;
    for (const at of D.windows('wed:' + key, t, t1, W.step, 0.003)) {          // two of their gods mean to marry
      const ten = tension(W, a.name, b.name, at);
      if (ten > 1.2 || (big.share > 4 * small.share && ten < 0.5)) {
        const id = L.ev(at, '💔', 'heaven', `A god of ${small.name} and a goddess of ${big.name} mean to marry. ${cap(big.name)} forbids it, ${ten > 1.2 ? 'for the bad blood between the two houses' : 'thinking the match beneath it'}`, { causes: topGrief(W, key, at).map(g => g.ev).filter(Boolean) });
        grievance(W, small.name, big.name, 1, 'a marriage one house forbade', id, at);
      } else if (ten > 0.3) {
        const id = L.ev(at, '🍷', 'heaven', `At a wedding between ${a.name} and ${b.name}, old grievances come out, and a god of ${big.name} insults ${small.name} before the guests`, { causes: topGrief(W, key, at).map(g => g.ev).filter(Boolean) });
        grievance(W, small.name, big.name, 0.8, 'an insult at a wedding', id, at);
      } else for (const g of (W.grief || {})[key] || []) g.w *= 0.6;                 // a good marriage binds the houses
    }
    if (small.share < 0.07 && big === W.houses.reduce((x, y) => y.share > x.share ? y : x) && !topGrief(W, key, t).some(g => g.what.startsWith('work'))) for (const at of D.windows('work:' + key, t, t1, W.step, 0.002)) {
      const id = L.ev(at, '🧹', 'heaven', `${cap(small.name)}, brought low, can no longer do all its work. ${cap(big.name)} takes up part of it without Time's word, against the Law of Kept Work`, {});
      W.lawBroken = W.lawBroken || {}; W.lawBroken['the Law of Kept Work'] = (W.lawBroken['the Law of Kept Work'] || 0) + 1;
      grievance(W, small.name, big.name, 1, 'work taken from it without Time\'s word', id, at);
    }
    if (tension(W, a.name, b.name, t) >= 2.6) for (const at of D.windows('fight:' + key, t, t1, W.step, 0.03)) { if (tension(W, a.name, b.name, at) >= 2.6) houseWar(W, a, b, at); break; }
  }
  // civil wars: a Head rises against Time when its grievances are past bearing
  for (const h of W.heads) if (h.alive && !h.cast) {
    for (const at of D.windows('rise:' + h.id, t, t1, W.step, 0.003)) {
      const grievance = feeling(h, time.id, 'grudge', at);
      const pressure = grievance * (stat(h, 'ambition', at) + 3) / 10 + (has(h, at, 'proud') ? 0.5 : 0);
      if (pressure > 2.2 && D.u('riseRoll:' + h.id, at) < 0.25) { civilWar(W, h, at); break; }
    }
  }
  // the underworld: the first cast-down god to go deeper builds a realm of dark energy; demons crawl out of it
  const U = W.under;
  if (U.ruler) {
    const r = A(W, U.ruler);
    for (const at of D.windows('uwork', Math.max(t, U.since + 1), t1, W.step, 0.009)) {
      if (U.works.length >= UNDER_WORKS.length) break;
      U.works.push({ at, what: UNDER_WORKS[U.works.length] }); U.dark += 1;
      L.ev(at, '🌑', 'underworld', `With dark energy ${r.name} ${U.works[U.works.length - 1].what}`, { causes: [U.ev], actors: [r.id] });
      if (U.works.length === 7) L.send('sealed', at, {}, U.ev);
    }
    if (!U.demonsAt && U.dark >= 4) for (const at of D.windows('demons', Math.max(t, U.since + 1), t1, W.step, 0.004 * U.dark)) {
      U.demonsAt = at; U.demonEv = L.ev(at, '👹', 'underworld', `Something new crawls up out of the dark ${r.name} has worked beneath the world: the first demons. They are not gods and not beasts. They are made of the underworld's dark, and they hunger for the world above`, { causes: [U.ev], major: true });
      L.send('demons', at, {}, U.demonEv); break;
    }
    if (U.demonsAt) U.demons = Math.floor(40 * Math.sqrt(Math.max(0, (t1 - U.demonsAt) / MY)) * (1 + U.dark / 4));
  }
  // Stone and the Seas guide the plates (the world's plates read back as dated state)
  steerRules(W, t0, t1);
}
function makeTwelve(W, at) {
  const { D, L } = W, time = A(W, 'gg:Time');
  W.twelveAt = at;
  W.thinCap = Math.round(W.war.dead.reduce((a, id) => a + stat(A(W, id), 'strength', at) + 3, 0) * 50);
  const ev = L.ev(at, '✨', 'heaven', `The dead have left their energy behind. The Great God of Time gathers it up and makes twelve gods from it to follow him. Seven carry on the dead gods' work — Stone, the Seas, the Sky, Light, Fire, Worlds and Life — and from what is left over he makes five domains no god has held: War, Memory, Death, Souls and Night`, { causes: [W.reignEv], actors: [time.id], major: true });
  for (const s of HEADS) {
    const pool = ['proud', 'patient', 'gentle', 'vengeful', 'steadfast', 'ambitious', 'faithful', 'cold', 'generous', 'fierce', 'restless', 'solemn'].filter(x => TRAIT_STATS[x]);
    const tr = [pool[Math.floor(D.u('htr:' + s.d, 0) * pool.length)], pool[Math.floor(D.u('htr:' + s.d, 1) * pool.length)]];
    const h = makeActor(D, 'h:' + s.d, s.name, 'head', [...new Set(tr)], at, { domain: s.d, sex: s.sex, deathless: true, seat: 'low', origin: 'made' });
    feel(h, time.id, 'trust', 2, at, 'made by him', 3000);
    W.actors[h.id] = h; W.heads.push(h);
  }
  L.ev(at + 1, '👫', 'heaven', `Time gives his twelve Heads of Heaven names and sexes. Five become gods and seven goddesses, and each can birth a few gods of its own, but only a few. They pair by what they rule`, { causes: [ev] });
  W.kiviin = []; addChapters(W, at + 2e6, 'twelve');
  for (const hs of HOUSES) {
    const [x, y] = hs.pair.map(d => W.heads.find(h => h.domain === d));
    const house = { name: hs.name, founders: [x.id, y.id], share: 0, gens: 0, work: hs.work, low: 0, wars: 0, kids: [] };
    x.house = y.house = hs.name; feel(x, y.id, 'fond', 3, at, 'wed', 30000); feel(y, x.id, 'fond', 3, at, 'wed', 30000);
    const n = hs.kids.length;
    for (let i = 0; i < n; i++) { const [nm, sx, piece] = hs.kids[i]; house.kids.push({ name: nm, sex: sx, piece }); }
    house.share = n;
    W.houses.push(house);
  }
  for (const h of W.heads) if (!h.house) h.unwed = true;
  L.ev(at + 2, '🏠', 'heaven', `${W.houses.map(h => `${A(W, h.founders[0]).name}, ${title(A(W, h.founders[0]))}, and ${A(W, h.founders[1]).name}, ${title(A(W, h.founders[1]))}, found the ${houseTitle(h.name)}`).join('; ')}. ${list(W.heads.filter(h => h.unwed).map(h => h.name))} find no partner among the twelve and birth no one`, { causes: [ev] });
  const kids = W.houses.reduce((a, h) => a + h.kids.length, 0);
  L.ev(at + 3, '👶', 'heaven', `The Heads have ${kids} children between them, each named for a small piece of its parents' domains: ${W.houses.map(h => `${h.name} ${h.kids.map(k => k.name ? `${k.name}, ${k.sex === 'f' ? 'goddess' : 'god'} of ${k.piece}` : 'a goddess with no name').join('; ')}`).join(' — ')}. Unlike their parents, they will not last forever`, { causes: [ev] });
  addChapters(W, at + 4e6, 'marriage');
  L.ev(at + 5e6, '💍', 'heaven', 'The children look across the houses and marry; those who find no wife in their own generation take wives from among the thinner gods, so their houses go on', {});
  const tot = W.houses.reduce((a, h) => a + h.share, 0); for (const h of W.houses) h.share /= tot;
  L.ev(at + 6e6, '🌫️', 'heaven', `The children of these marriages are made of thinner stuff. They live only about 8,800 years, are born, and fade. Heaven fills fast — a hundred gods, then a thousand — and then it is full: the energy the dead Great Gods left can hold about ${W.thinCap.toLocaleString('en-US')} gods at once, and from then on a god is born only when another fades`, {});
  addChapters(W, at + 6e6, 'fading');
  L.ev(at + 7e6, '🧹', 'heaven', `Heaven has work: lamps to tend, fires to keep, gates to guard, halls to mend. Each house is set to the work that fits its founders: ${W.houses.map(h => `${h.name} ${h.work}`).join('; ')}. The Great God of Time and his twelve Heads do none of it, then or ever after`, {});
  addChapters(W, at + 7e6, 'work');
  // the keepers: the house whose founders Time trusts most
  const keep = W.houses.slice().sort((a, b) => houseFavor(W, b, at) - houseFavor(W, a, at))[0];
  W.keepers = keep; W.keepersLog = [{ house: keep.name, from: at + 8e6 }];
  L.ev(at + 8e6, '📖', 'heaven', `A law must be kept, and Time gives its keeping to the ${houseTitle(keep.name)}. Its gods read the Kiviin aloud at every Gathering, witness every lawful war they do not fight in, and judge the lesser gods who break it`, {});
  addChapters(W, at + 8e6, 'keepers');
  reorder(W, at + 1e7, true);
}
function addChapters(W, at, trig) {
  for (const [name, t] of KIVIIN) if (t === trig && !W.kiviin.find(k => k.name === name)) {
    W.kiviin.push({ name, at });
    if (trig === 'twelve' && name === 'Of the Count and the Throne') W.L.ev(at, '📜', 'heaven', 'Gods are bound by law too. Time writes Heaven\'s law down in a book: the Kiviin, the Law of the Count. Its first chapter is Of the Count and the Throne, and its first law is this: the count is the law, and the law is the count', {});
    else if (trig !== 'twelve') W.L.ev(at, '📜', 'heaven', `Time adds a chapter to the Kiviin: ${name}`, {});
  }
}
const hkey = (a, b) => [a, b].sort().join('|');
function grievance(W, by, against, w, what, ev, at) { if (!by || !against || by === against) return; W.grief = W.grief || {}; (W.grief[hkey(by, against)] = W.grief[hkey(by, against)] || []).push({ at, w, what, ev, by }); }
const gw = (g, t) => g.w * Math.pow(0.5, Math.max(0, t - g.at) / 4e8);
function tension(W, a, b, t) { return ((W.grief || {})[hkey(a, b)] || []).reduce((s, g) => s + (g.at <= t ? gw(g, t) : 0), 0); }
function topGrief(W, key, t) { return ((W.grief || {})[key] || []).filter(g => g.at <= t && gw(g, t) > 0.1).sort((x, y) => gw(y, t) - gw(x, t)).slice(0, 3); }
function houseFavor(W, h, t) { return h.founders.reduce((a, id) => { const x = A(W, id); return a + (x.alive ? regard(A(W, 'gg:Time'), id, t) + stat(x, 'loyalty', t) : 0); }, 0); }
// Time's regard for a Head: its nature, what he feels toward it and it toward him (both changed only by events), and the seat it already holds
function favor(W, h, t) { const time = A(W, 'gg:Time'); return (h.seat === 'right' ? 1.2 : h.seat === 'high' ? 0.6 : 0) + stat(h, 'loyalty', t) + stat(h, 'wisdom', t) * 0.5 + regard(time, h.id, t) + regard(h, time.id, t) * 0.5; }
function reorder(W, at, first, cause) {
  const { L } = W, live = W.heads.filter(h => h.alive && !h.cast);
  const ranked = live.slice().sort((a, b) => favor(W, b, at) - favor(W, a, at) || (a.id < b.id ? -1 : 1));
  const right = ranked[0], high = ranked.slice(1, 4);
  const before = { right: W.rightHand, high: W.high.slice() };
  W.rightHand = right.id; W.high = high.map(h => h.id); W.low = ranked.slice(4).map(h => h.id);
  for (const h of live) h.seat = h.id === W.rightHand ? 'right' : W.high.includes(h.id) ? 'high' : 'low';
  if (first) { W.orderEv = L.ev(at, '🪜', 'heaven', `Time does not leave them equal. He names ${right.name} of ${DOM(right.domain)} his right hand, second only to himself. ${list(high.map(h => `${h.name} of ${DOM(h.domain)}`))} form a high circle beneath them, and the other ${ranked.length - 4} take the lower seats. Heaven has a hierarchy for the first time, and it never stands still`, { major: true }); return; }
  // whoever fell is passed over, and remembers it against Time — and its house against the house that rose
  const time = A(W, 'gg:Time'), causes = cause ? [cause] : [], rose = [], fell = [];
  for (const h of live) {
    const was = before.right === h.id ? 2 : before.high.includes(h.id) ? 1 : 0, now = h.seat === 'right' ? 2 : h.seat === 'high' ? 1 : 0;
    if (now < was) { feel(h, time.id, 'grudge', 1.5 + (has(h, at, 'proud') ? 1 : 0), at, 'passed over for a seat', 3000); fell.push([h, L.ev(at, '⬇️', 'heaven', `Time names a new seat: ${h.name} of ${DOM(h.domain)} is pushed down ${was === 2 ? 'from his right hand' : 'out of the high circle'}`, { causes, actors: [h.id] })]); }
    else if (now > was) { rose.push(h); L.ev(at, '⬆️', 'heaven', `${h.name} of ${DOM(h.domain)} rises ${now === 2 ? 'to Time\'s right hand' : 'into the high circle'}`, { causes, actors: [h.id] }); }
  }
  for (const [f, id] of fell) for (const r of rose) if (f.house && r.house && f.house !== r.house) grievance(W, f.house, r.house, 1, 'who would stand nearest to Time', id, at);
}
function houseWar(W, a, b, at) {
  const { D, L } = W, key = hkey(a.name, b.name), time = A(W, 'gg:Time');
  const top = topGrief(W, key, at); if (!top.length) return;
  // the house with the heavier grievances starts it
  const wt = n => ((W.grief || {})[key] || []).reduce((s2, g) => s2 + (g.by === n ? gw(g, at) : 0), 0);
  const starter = wt(a.name) >= wt(b.name) ? a : b, other = starter === a ? b : a;
  const whats = [...new Set(top.map(g => g.what))].slice(0, 2);
  W.lastHW = W.lastHW || {}; const oath = W.lastHW[key] && at - W.lastHW[key] < 3e8;
  const cause = whats.join(' and ') + (oath ? ', breaking the oath of peace sworn after their last war' : '');
  const pa = a.share + D.u('hwa', at) * 0.25, pb = b.share + D.u('hwb', at) * 0.25;
  const [win, lose] = pa >= pb ? [a, b] : [b, a];
  const loss = Math.min(lose.share - 0.02, lose.share * (0.15 + D.u('hwl', at) * 0.3));
  lose.share -= loss; win.share += loss; win.wars++; lose.wars++; lose.dead = (lose.dead || 0) + 1; lose.lastLoss = at;
  if (!W.flags.houseWar) { W.flags.houseWar = 1; addChapters(W, at, 'houseWar'); }
  const id = L.ev(at, '⚔️', 'heaven', `${cap(starter.name)} goes to war with ${other.name} in the halls of Heaven over ${cause}. ${cap(win.name)} wins${lose.share < 0.04 ? `; ${lose.name} is brought low, to a handful of gods in the lowest corners of Heaven, but it does not die out` : `, and many of ${lose.name}'s gods fall`}. The two houses swear peace before the empty throne`, { causes: top.map(g => g.ev).filter(Boolean) });
  W.feuds.push({ at, a: starter.name, b: other.name, cause, winner: win.name });
  W.lastHW[key] = at; W.grief[key] = [];
  grievance(W, lose.name, win.name, 1.0, 'its dead in the last war, never avenged', id, at);
  // the losing house's Heads carry unavenged dead — a grievance against Time, who let it happen;
  // and Time thinks less of the house that broke the peace of Heaven
  for (const h of W.heads) if (h.alive && !h.cast) {
    if (h.house === lose.name) feel(h, 'gg:Time', 'grudge', 1.0, at, 'the war-dead of its house went unavenged', 2500);
    if (h.house === starter.name) feel(time, h.id, 'distrust', 1.5, at, 'its house broke the peace of Heaven', 1500);
  }
  reorder(W, at + 2, false, id);
  return id;
}
function civilWar(W, rebel, at) {
  const { D, L } = W, time = A(W, 'gg:Time');
  const n = W.civilWars.length + 1, nth = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n - 1] || `${n}th`;
  const why = feeling(rebel, time.id, 'grudge', at);
  const reasons = rebel.feelings.filter(f => f.toward === time.id && f.kind === 'grudge' && f.at <= at).sort((x, y) => y.amt * Math.pow(0.5, (at - y.at) / y.half) - x.amt * Math.pow(0.5, (at - x.at) / x.half));
  const reason = reasons[0] ? reasons[0].why : 'Time had grown silent';
  const say = { 'passed over for a seat': 'refuses to bow when Time names a new seat', 'the war-dead of its house went unavenged': `swears that the war-dead of ${pr(rebel, 'his')} house have gone unavenged`, 'made by him': 'claims that Time has grown silent and Heaven needs a new voice' }[reason] || 'accuses Time\'s order of favouring one house over the rest';
  // houses join by their own grievance against Time
  const rebelsH = W.houses.filter(h => h.name === rebel.house || h.founders.some(id => A(W, id).alive && feeling(A(W, id), time.id, 'grudge', at) > 1 && D.u('join:' + h.name + n) < 0.7));
  const loyalH = W.houses.filter(h => !rebelsH.includes(h));
  const ps = rebelsH.reduce((a, h) => a + h.share, 0) * 10 + stat(rebel, 'strength', at) + D.u('cwR' + n) * 8;
  const pt = loyalH.reduce((a, h) => a + h.share, 0) * 10 + stat(time, 'strength', at) + stat(time, 'wisdom', at) + 4 + D.u('cwT' + n) * 8;
  const dur = Math.round(4 + D.u('cwD' + n) * 20);
  const start = L.ev(at, '🔥', 'heaven', `Heaven breaks in two for the ${nth} time. ${rebel.name}, ${title(rebel)}, ${say}, and rises against Time. ${rebelsH.length ? cap(list(rebelsH.map(h => h.name))) + (rebelsH.length === 1 ? ' rises with ' : ' rise with ') + (rebel.sex === 'f' ? 'her' : 'him') : 'No house rises with ' + (rebel.sex === 'f' ? 'her' : 'him')}; ${loyalH.length ? list(loyalH.map(h => h.name)) + ', with Time\'s right hand, stand with Time' : 'only Time\'s right hand stands with Time'}`, { actors: [rebel.id, time.id], major: true });
  const end = at + dur * MY, cw = { n, at, end, rebel: rebel.id, rebels: rebelsH.map(h => h.name), loyal: loyalH.map(h => h.name), won: pt >= ps ? 'Time' : 'rebels', killed: [], fate: null };
  W.civilWars.push(cw);
  // Heads die in it: a Head cannot fade, but it can die
  for (const h of W.heads) if (h.alive && !h.cast && h !== rebel && h.id !== W.rightHand && D.u('cwK:' + h.id, n) < (rebelsH.some(x => x.name === h.house) ? 0.07 : 0.03)) { h.alive = false; h.died = end; cw.killed.push(h.name); }
  for (const hs of rebelsH) { const l = Math.min(hs.share - 0.02, hs.share * 0.3); hs.share -= l; loyalH.length && loyalH.forEach(x => x.share += l / loyalH.length); }
  if (cw.won === 'Time') {
    // judged before the empty throne under the Law Against Rising
    // the judgment follows from the war: a rebel with a Head's blood on its hands, or one Time judges would only rise again, dies
    const death = cw.killed.length > 0 || has(rebel, end, 'vengeful');
    if (death) { rebel.alive = false; rebel.died = end; cw.fate = 'put to death'; }
    else castDown(W, rebel, end, cw);
    L.ev(end, '⚖️', 'heaven', `After ${dur} million years Time wins. ${rebel.name} is judged before the empty throne under the Law Against Rising and ${death ? 'put to death' : cw.fate}, and the rebel houses pay for it in seats and in gods` + (cw.killed.length ? `. ${list(cw.killed)} ${cw.killed.length > 1 ? 'are' : 'is'} killed in the war${W.flags.headDied ? '' : ' — the first Head of Heaven ever to die. A Head cannot fade, but it can die'}` : ''), { causes: [start], major: true });
    if (cw.killed.length) W.flags.headDied = 1;
    // the keepers lose the keeping if they rose against Time
    if (W.keepers && rebelsH.includes(W.keepers) && loyalH.length) { const nk = loyalH.slice().sort((a, b) => houseFavor(W, b, end) - houseFavor(W, a, end))[0]; L.ev(end + 1, '📖', 'heaven', `The keepers of the law, ${W.keepers.name}, had risen against Time. Time takes the Kiviin from them and gives its keeping to ${nk.name}, which stood with him`, {}); W.keepers = nk; W.keepersLog.push({ house: nk.name, from: end + 1 }); }
    for (const h of W.heads) if (h.alive && loyalH.some(x => x.name === h.house)) feel(time, h.id, 'trust', 1.5, end, 'stood with him', 3000);
  } else {
    // the rebels win: Time keeps his throne, but not his order
    cw.fate = 'won';
    L.ev(end, '🌗', 'heaven', `This time the rebels win, in ${dur} million years. Time keeps his throne, but not his order: ${rebel.name} takes the right hand's seat${W.rightHand && A(W, W.rightHand).alive && W.rightHand !== rebel.id ? ', and ' + A(W, W.rightHand).name + ' falls to the high circle' : ''}`, { causes: [start], major: true });
    W.rightHand = rebel.id; rebel.seat = 'right'; rebel.feelings = rebel.feelings.filter(f => f.toward !== time.id || f.kind !== 'grudge');
  }
  if (!W.flags.fallenCh && cw.fate !== 'won') { W.flags.fallenCh = 1; addChapters(W, end + 2, 'fallen'); }
  // empty seats are filled by raising a short-lived god of a loyal house
  for (const h of W.heads.filter(x => (!x.alive || x.cast) && !x.replaced && x.died <= end + 1 || (x.cast && !x.replaced))) raise(W, h, end + 3, loyalH.length ? loyalH : W.houses);
  for (const hs of rebelsH) for (const id of hs.founders) { const h = A(W, id); h.feelings = h.feelings.filter(f => !(f.toward === time.id && f.kind === 'grudge')); }   // the grievance is spent, one way or the other
  reorder(W, end + 4);
  W.L.send('civilWar', at, { n, end }, start);
}
function castDown(W, h, at, cw) {
  const { L, D } = W;
  h.cast = at; W.fallen.push(h.id);
  // the proud and the vengeful go deeper, into the dark beneath the world; others fall to the world as mortals
  // a cast-down god chooses: one still burning against Time will not die a mortal, and goes down into the dark instead
  const deeper = feeling(h, 'gg:Time', 'grudge', at) >= 3 || has(h, at, 'proud') || has(h, at, 'fierce');
  if (deeper) {
    cw.fate = 'cast down into the underworld';
    if (!W.under.ruler) {
      W.under.ruler = h.id; W.under.since = at;
      W.under.ev = L.ev(at + 1, '🕳️', 'underworld', `${h.name} does not go to the world as a mortal. ${h.sex === 'f' ? 'She' : 'He'} goes deeper, into the underworld, a third layer of the world beneath the ground — the first god ever to enter it. ${h.sex === 'f' ? 'She' : 'He'} finds it dark and empty. There, where no law of Heaven reaches, ${h.sex === 'f' ? 'she' : 'he'} draws on dark energy: the first being in the universe known to use it`, { actors: [h.id], major: true });
    } else L.ev(at + 1, '🕳️', 'underworld', `${h.name} is cast down, and goes into the underworld where ${A(W, W.under.ruler).name} went before, and learns to draw on dark energy as well`, { actors: [h.id] });
    h.where = 'underworld';
  } else {
    cw.fate = 'cast down out of Heaven';
    const life = 2000 + Math.floor(D.u('mortal:' + h.id) * 1500);
    L.ev(at + 1, '⬇️', 'world', `${h.name} falls to the world as a mortal, and dies there after ${life.toLocaleString('en-US')} mortal years, as mortals do`, { actors: [h.id] });
    h.where = 'world'; h.alive = false; h.died = at + life;
  }
}
function raise(W, h, at, from) {
  const { L, D } = W;
  h.replaced = true;
  const house = from.slice().sort((a, b) => b.share - a.share)[Math.floor(D.u('raiseH:' + h.id) * Math.min(2, from.length))];
  const sex = D.u('raiseS:' + h.id) < 0.5 ? 'f' : 'm', nm = godName(W.D, 'raised:' + h.id);
  const r = makeActor(D, 'h:' + h.domain + ':' + at, nm, 'head', [D.pick('raiseT:' + h.id, ['steadfast', 'faithful', 'humble', 'proud', 'patient'])], at, { domain: h.domain, sex, deathless: true, seat: 'low', origin: 'raised', house: house.name, raised: true });
  feel(r, 'gg:Time', 'trust', 3, at, 'raised by him', 3000); feel(A(W, 'gg:Time'), r.id, 'trust', 1, at, 'raised it', 3000);
  W.actors[r.id] = r; W.heads.push(r);
  if (!W.flags.raised) { W.flags.raised = 1; addChapters(W, at, 'raised'); }
  L.ev(at, '🌟', 'heaven', `Heaven cannot stand with an empty seat. Time reaches down among the short-lived gods and lifts one up: ${nm} the Raised, of ${house.name}, becomes the new ${sex === 'f' ? 'Goddess' : 'God'} of ${DOM(h.domain)}. ${sex === 'f' ? 'She' : 'He'} lays down ${sex === 'f' ? 'her' : 'his'} house's work and never lifts a hand again, and from that day will never fade`, {});
}
// ---- Stone and the Seas steer the plates: read the world's plates (dated), send ripples to the tectonics ----
function steerRules(W, t0, t1) {
  if (!W.plates) return;   // the world's plates are reported each step by the tectonics sim
  const { D, L } = W, p = W.plates, stone = W.heads.find(h => h.domain === 'Stone' && h.alive && !h.cast), seas = W.heads.find(h => h.domain === 'Seas' && h.alive && !h.cast);
  if (p.at > t1) return;   // never read a fact from the future
  const t = Math.max(t0, p.at);
  if (stone && !W.steer) { W.steer = { mode: 'assemble', by: stone.id, from: t }; W.steer.ev = L.ev(t, '🗺️', 'world', `${stone.name}, God of Stone${seas ? `, and ${seas.name}, Goddess of the Seas,` : ''} begin to guide the plates. They cannot make land in a day; they can only steer what the world already does`, { actors: [stone.id] }); L.send('steer', t, { mode: 'assemble' }, W.steer.ev); }
  if (W.steer && W.steer.mode === 'assemble' && p.superName) { W.steer.mode = 'wait'; W.steer.superAt = t; W.superEv = L.ev(t, '🧩', 'world', `Steered by ${stone ? stone.name : 'the God of Stone'}, the continents meet and weld into one supercontinent, ${p.superName}, the greatest the world has ever made`, { causes: [W.steer.ev] }); L.send('steer', t, { mode: 'hold' }, W.superEv); }
  // Mevuul tears the supercontinent: one rift, then the next once the last has had time to open
  const nRift = W.steer ? W.steer.rifts || 0 : 0;
  if (W.steer && (W.steer.mode === 'wait' || W.steer.mode === 'rifting') && seas && p.continents < 4 && nRift < 5 && t > (W.steer.superAt || 0) + 3e8 && t > (W.steer.lastRift || 0) + (nRift < 3 ? 4e7 : 3e8)) {
    for (const at of D.windows('rift', t, t1, W.step, 0.02)) {
      W.steer.lastRift = at;
      W.steer.mode = 'rifting'; W.steer.rifts = (W.steer.rifts || 0) + 1;
      const n = W.steer.rifts, which = ['in the north', 'in the south', 'down the middle of what is left', 'across the largest land', 'through an old seam'][Math.min(4, n - 1)];
      L.ev(at, '🌊', 'world', `Under ${seas.name}'s hand ${n === 1 ? (p.superName || 'the supercontinent') + ' begins to tear along a great rift ' + which + ', and the first of the new seas floods in behind it' : 'another rift opens ' + which + ', and another sea fills the gap'}. The rift lays veins of mana open along its floor`, { causes: [W.superEv || W.steer.ev], actors: [seas.id] });
      L.send('rift', at, { n }, W.superEv); L.send('steer', at, { mode: 'keep' }, W.superEv); break;
    }
  }
  if (W.steer && W.steer.mode === 'rifting' && p.continents >= 4 && !W.flags.fourLands) {
    W.flags.fourLands = L.ev(t, '🗺️', 'world', `The world now has four large continents, and three young seas between them, still widening a few centimetres every year. ${stone ? `The God of Stone goes on working: folding mountain ranges, raising chains of islands out of the deep` : ''}`, { major: true });
    W.steer.mode = 'keep'; L.send('steer', t, { mode: 'keep' }, W.flags.fourLands);
  }
  if (W.steer && !stone && W.steer.mode !== 'none') { W.steer.mode = 'none'; L.ev(t, '🪨', 'world', 'No god of Stone holds the plates now; the world goes its own way', {}); L.send('steer', t, { mode: 'none' }, null); }
  if (W.steer && stone && W.steer.mode === 'none') { W.steer.mode = 'keep'; L.send('steer', t, { mode: 'keep' }, null); }
}

// =====================================================================================
// snapshots of Heaven, read later by the map and the people
function snapshot(W, t) {
  const time = A(W, 'gg:Time');
  W.snaps.push({ t, throne: W.throne, right: W.rightHand, high: W.high.slice(), low: W.low.slice(),
    heads: W.heads.filter(h => h.alive && !h.cast).map(h => ({ id: h.id, name: h.name, domain: h.domain, sex: h.sex, seat: h.seat, house: h.house || null, raised: !!h.raised })),
    houses: W.houses.map(h => ({ name: h.name, share: h.share, gens: Math.max(0, Math.floor((t - (W.twelveAt || t)) / 8806)) })),
    thin: W.twelveAt && t > W.twelveAt + 6e6 ? W.thinCap : 0, demons: W.under.demons, underRuler: W.under.ruler ? A(W, W.under.ruler).name : null,
    fallenBelow: W.heads.filter(h => h.where === 'underworld').map(h => h.name), keepers: W.keepers ? W.keepers.name : null, chapters: W.kiviin.length,
    great: W.great.filter(g => g.alive).map(g => g.domain), timeAlive: time ? time.alive : false });
}
function snapAt(W, t) { let s = null; for (const x of W.snaps) { if (x.t <= t) s = x; else break; } return s; }

// the main loop: steady 1-million-year steps, rules in a fixed order
function advance(W, until) {
  const step = W.step;
  while (W.t < until) {
    const t0 = W.t, t1 = Math.min(until, W.t + step);
    foundingRules(W, t0, t1);
    greatRules(W, t0, t1);
    warRules(W, t0, t1);
    heavenRules(W, t0, t1);
    W.t = t1;
    if (Math.floor(t1 / 1e7) !== Math.floor(t0 / 1e7) && W.twelveAt) snapshot(W, t1);
  }
  return W;
}
// the plates report their state (dated); the next steps read it
function reportPlates(W, at, info) { W.plates = { at, ...info }; }
function ledger(W) { return W.L.events.slice().sort((a, b) => a.t - b.t || a.id - b.id); }

// a plain summary for the page (sheets as they stand at time t)
function summary(W, t) {
  const yes = (a, k) => traitsAt(a, t).has(k);
  const ppl = (a, kind, min) => W.founding.filter(o => o !== a && feeling(a, o.id, kind, t) > min).map(o => o.name);
  return {
    founding: W.founding.map(a => ({ id: a.id, name: a.name, traits: [...traitsAt(a, t)], place: a.place, settled: a.settled, wake: a.wake, alone: !!a.alone,
      children: (a.children || []).map(id => ({ name: A(W, id).name, role: A(W, id).role, fate: A(W, id).fate })), banned: a.banned || null, darkTouched: a.darkTouched || null,
      goals: a.goals.map(g => ({ what: g.what, state: g.state, at: g.at || null })), friends: ppl(a, 'fond', 0.6), enemies: ppl(a, 'grudge', 0.8), made: (WORKS[a.nature] || []).slice(0, a.made || 0) })),
    great: W.great.map(g => ({ id: g.id, the: g.the, domain: g.domain, traits: [...traitsAt(g, g.died || t)], alive: g.alive, died: g.died, killedBy: g.killedBy ? A(W, g.killedBy).the : null, champion: g.champion, servants: GREAT.find(x => x.d === g.domain).servants })),
    war: W.wars[0] ? { ...W.wars[0], dead: W.wars[0].dead.map(id => A(W, id).the) } : null,
    worldForm: W.worldForm, starAt: W.starAt, heavenMade: W.heaven ? W.heaven.made : null, vow: W.vow ? W.vow.at : null, twelveAt: W.twelveAt || null, thinCap: W.thinCap,
    kiviin: W.kiviin, laws: LAWS.map(([n, txt]) => ({ name: n, text: txt, broken: (W.lawBroken || {})[n] || 0 })), keepers: W.keepersLog || [], cases: W.cases,
    civilWars: W.civilWars.map(c => ({ ...c, rebel: A(W, c.rebel).name, rebelDomain: A(W, c.rebel).domain })), feuds: W.feuds.length,
    fallen: W.heads.filter(h => h.cast).map(h => ({ name: h.name, domain: h.domain, at: h.cast, where: h.where })),
    under: { ruler: W.under.ruler ? A(W, W.under.ruler).name : null, since: W.under.since || null, works: W.under.works, demonsAt: W.under.demonsAt || null },
    heads: W.heads.map(h => ({ id: h.id, name: h.name, domain: h.domain, sex: h.sex, house: h.house || null, raised: !!h.raised, born: h.born, alive: h.alive, cast: h.cast || null, died: h.died, traits: [...traitsAt(h, t)] })),
    houses: W.houses.map(h => ({ name: h.name, founders: h.founders.map(id => A(W, id).name), kids: h.kids, work: h.work })),
  };
}
const SETTINGS = [
  ['step', 'Gods\' step', 1, 0.1, 10, 0.1, 'million yr', 'How often each rule of the gods\' history gets a chance. Smaller steps = more chances = more events'],
  ['warStep', 'War in Heaven step', 100, 10, 1000, 10, 'thousand yr', 'How often the war gets a chance at battles, betrayals and rumours'],
];
G.Myth = { SETTINGS, summary, create, advance, reportPlates, ledger, snapAt, A, traitsAt, stat, regard, feeling, Dice, godName, humanName, tf, MY };
})(typeof window !== 'undefined' ? window : self);
