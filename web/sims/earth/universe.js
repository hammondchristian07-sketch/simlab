// UNIVERSE — the main simulation. One step is one million years.
//
// Real physics and measured values only:
//   • Expansion: the Friedmann equation with the Planck 2018 parameters (H0 67.66 km/s/Mpc, matter 31.11%,
//     dark energy 68.89%, radiation 0.0092%), which gives an age today of 13.79 billion years.
//   • Stars: the measured cosmic star-formation history (Madau & Dickinson 2014).
//   • The Sun: born 4.567 billion years ago; its brightness follows the standard solar model
//     (Sackmann, Boothroyd & Kraemer 1993; Schröder & Smith 2008 for the red-giant end).
//   • The far future: Adams & Laughlin (1997). Those entries are theory, not observation, and say so.
// Everything inside the first million years (the first second, the first atoms) happens inside step 1 and is
// logged at its true time. After 200 billion years the steps lengthen (2% of the age each), because a
// million-year step can never reach the end of the universe.
// When the Earth forms, the Universe calls on the World simulation.
//
// THE DARK SEA (rule 1, from the written canon). This universe is a bubble in an endless dark sea that has no
// time in it. A dream of the sea deepens, rises and bursts: that is the Big Bang, and the sea's own stuff sets
// hard around it as a skin. One Watcher watches. When the story it is watching ends, it blinks and the whole
// cosmos bangs again from a copy of the first moment. See SEA below for what that costs.
(function (G) {
'use strict';
const { Graph } = G.Core;
const YR = 3.15576e7, H0U = 1 / 3.0857e19 * YR;      // (km/s/Mpc) → 1/yr
const STEP = 1e6, COARSE_AFTER = 2e11;
const SETTINGS = [
  ['H0', 'Hubble constant', 67.66, 40, 100, 0.01, 'km/s/Mpc', 'Measured (Planck 2018). How fast space expands today'],
  ['omegaM', 'Matter', 0.3111, 0.05, 1.5, 0.0001, 'of critical density', 'Measured. Ordinary plus dark matter'],
  ['omegaL', 'Dark energy', 0.6889, -0.5, 1.5, 0.0001, 'of critical density', 'Measured. Negative values make the universe collapse again'],
  ['w', 'Dark energy pressure (w)', -1, -1.5, -0.5, 0.01, '', 'Measured to be about −1 (a cosmological constant). Below −1 ends in a Big Rip'],
];
// THE SEA'S ARITHMETIC. Skin and gaze are fractions of what they were at the first bang.
//   TEAR  every reset bangs the cosmos again inside the same skin, and stretches it
//   MEND  while a cycle runs the skin heals, but only as well as the Watcher's gaze holds it, and never all the way
//   WEAR  every reset wears the Watcher down a little
//   HOLD  the skin gives way when it is thinner than HOLD ÷ gaze: a fading gaze needs a thicker skin
//   DRIFT a reset is a copy of the first moment made through the skin. The thinner the skin, the less exact the copy
const SEA = { TEAR: 0.05, MEND: 0.0495, WEAR: 0.003, HOLD: 0.12, DRIFT: 0.3 };
const seaState = (cycle, skin, gaze, healed) => ({ cycle, skin, gaze, healed: healed || 0, drift: cycle > 1 ? SEA.DRIFT * (1 - skin) : 0 });
// what one more reset would leave, or null if the skin could not take it
function seaTurn(s) {
  const gaze = s.gaze - SEA.WEAR, healed = SEA.MEND * s.gaze, skin = s.skin + healed - SEA.TEAR;
  return gaze > 0 && skin >= SEA.HOLD / gaze ? seaState(s.cycle + 1, skin, gaze, healed) : null;
}
const seaLeft = s => { let n = 0; for (let x = seaTurn(s); x; x = seaTurn(x)) n++; return n; };
// the state at a given cycle, reached from the first bang one reset at a time
function seaAt(cycle) { let s = seaState(1, 1, 1); while (s.cycle < cycle) { const n = seaTurn(s); if (!n) break; s = n; } return s; }
const SEA_LAST = seaAt(1e9).cycle, SEA_NOW = SEA_LAST - 6;
SETTINGS.push(['cycle', 'Cycle', SEA_NOW, 1, SEA_LAST, 1, '', `Which turn of the world the run starts on. 1 is the first bang, with the skin whole. ${SEA_LAST} is the last the skin can take. The written canon stands where fewer than ten resets are left`, 'sea'],
  ['life', 'Life power', 1, 0, 2, 0.05, '× the canon amount', 'How much of the bang\'s raw power never split into matter and energy. Life power is what makes living things, and where it gathers thickly it becomes mana. With more, life starts sooner and there is more mana; at 0 nothing ever lives', 'sea'],
  ['watched', 'Watched', 1, 0, 1, 1, '1 = yes, 0 = no', 'With no Watcher nothing resets this world: it runs once, to the end of the universe, and dies', 'sea']);
const DEFAULTS = Object.fromEntries(SETTINGS.map(s => [s[0], s[2]]));
const OMEGA_R = 9.15e-5;

// The Sun's life (age in Gyr; luminosity and radius in today's Suns; mass in Suns)
const SUN_TRACK = [
  [0, 0.70, 0.89, 1, 'main sequence'], [1, 0.76, 0.91, 1, 'main sequence'], [2, 0.81, 0.93, 1, 'main sequence'], [3, 0.87, 0.95, 1, 'main sequence'],
  [4.57, 1.00, 1.00, 1, 'main sequence'], [6, 1.13, 1.06, 1, 'main sequence'], [8, 1.37, 1.19, 1, 'main sequence'], [9, 1.55, 1.27, 1, 'main sequence'],
  [10, 1.80, 1.37, 1, 'main sequence'], [10.9, 2.20, 1.60, 0.995, 'subgiant'], [11.6, 2.70, 2.30, 0.99, 'subgiant'],
  [12.0, 34, 20, 0.95, 'red giant'], [12.1, 400, 90, 0.85, 'red giant'], [12.167, 2730, 256, 0.668, 'red giant'],
  [12.168, 44, 10, 0.668, 'helium burning'], [12.28, 50, 11, 0.66, 'helium burning'], [12.31, 900, 70, 0.62, 'asymptotic giant'],
  [12.33, 5200, 180, 0.56, 'asymptotic giant'], [12.3305, 3000, 0.1, 0.54, 'planetary nebula'], [12.335, 100, 0.012, 0.54, 'white dwarf'],
  [12.4, 1, 0.012, 0.54, 'white dwarf'], [13.5, 0.01, 0.012, 0.54, 'white dwarf'], [20, 3e-4, 0.012, 0.54, 'white dwarf'],
  [1000, 1e-5, 0.012, 0.54, 'white dwarf'], [1e6, 1e-9, 0.012, 0.54, 'black dwarf'],
];
function sunAt(ageYr) {
  const u = ageYr / 1e9; let i = 1; while (i < SUN_TRACK.length - 1 && SUN_TRACK[i][0] < u) i++;
  const a = SUN_TRACK[i - 1], b = SUN_TRACK[i], f = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])));
  const lg = (x, y) => Math.pow(10, Math.log10(x) + (Math.log10(y) - Math.log10(x)) * f);
  return { L: lg(a[1], b[1]), R: lg(a[2], b[2]), M: a[3] + (b[3] - a[3]) * f, phase: f > 0.5 ? b[4] : a[4] };
}

function H2(c, x) { const e = k => Math.exp(Math.min(700, k * x)); return c.H0 * c.H0 * (OMEGA_R * e(-4) + c.oM * e(-3) + c.oK * e(-2) + c.oL * e(-3 * (1 + c.w))); }
// measured star-formation rate density (solar masses per year per cubic megaparsec) at scale factor a
function sfrAt(c, a) {
  const z1 = 1 / a; if (z1 > 26) return 0;
  let s = 0.015 * Math.pow(z1, 2.7) / (1 + Math.pow(z1 / 2.9, 5.6));
  if (z1 > 21) s *= (26 - z1) / 5;
  return s * c.galaxy;
}
// move the expansion forward by dt years (midpoint steps small enough that H·ds ≤ 0.01), noting crossings
function expand(c, dt, onSub) {
  let rem = dt;
  while (rem > 0 && !c.ended) {
    const h2 = H2(c, c.lna);
    if (h2 <= 0 && c.sign > 0) { c.sign = -1; c.lna -= 1e-6; c.g.note(c.t, '↩️', 'The expansion stops. The universe begins to fall back on itself', { big: true }); }
    const H = Math.max(Math.sqrt(Math.max(0, h2)), c.sign < 0 ? 1e-3 * c.H0 : 1e-30);
    // once a cosmological constant is all that matters, the expansion is a pure exponential: no small steps needed
    if (c.w === -1 && c.sign > 0 && c.oL > 0 && c.oL * c.H0 * c.H0 > 0.999999 * h2) { c.lna += H * rem; c.t += rem; rem = 0; break; }
    const ds = Math.min(rem, 0.01 / H);
    const mid = c.lna + c.sign * H * ds / 2, Hm = Math.max(Math.sqrt(Math.max(0, H2(c, mid))), c.sign < 0 ? 1e-3 * c.H0 : 1e-30);
    const before = c.lna; c.lna += c.sign * Hm * ds; c.t += ds; rem -= ds;
    if (onSub) onSub(before, c.lna, c.t - ds, c.t);
    if (c.w < -1 && c.lna > 250) c.ended = 'Big Rip';
    if (c.sign < 0 && c.lna < -45) c.ended = 'Big Crunch';
  }
}
const SEC = 1 / YR, MIN = 60 / YR;
// THE NINE (rule 3, from the written canon). Mana is thick life power, and it keeps gathering as stars form. Where a
// knot of it grows dense enough, it wakes and becomes a self: a god. Nothing sets the date; each wakes when the
// densest mana in the cosmos (knot, below) passes what its kind of place needs. Gods are knots of power, not things
// made of matter, so a reset does not unmake them: from the second cycle on they come through the blink.
//   [id, domain, density needed, icon, where the knot forms]   (the nine domains are canon; the places are the simulation's)
const GODS = [
  ['light', 'Light and sun', 0.20, '☀️', 'in the heart of a great star'],
  ['fire', 'Fire and forge', 0.21, '🔥', 'in the blast of a dying star, where the heavy elements are forged'],
  ['death', 'Death and endings', 0.22, '🕳️', 'in what a dead star leaves behind'],
  ['time', 'Time and order', 0.23, '⏳', 'in a spinning star-corpse that keeps perfect time'],
  ['sky', 'Sky and weather', 0.25, '🌩️', 'in the storms of a great cloud of gas'],
  ['earth', 'Earth and stone', 0.27, '⛰️', 'in the first drifting rock, made of what dead stars forged'],
  ['sea', 'Sea and water', 0.28, '🌊', 'in ice, out in the cold beyond a young star'],
  ['growth', 'Growth and life', 0.30, '🌿', 'in a cloud where life power pools thickest'],
  ['souls', 'Souls and making', 0.32, '🕯️', 'last of all, in the place where the reach of the other eight overlaps'],
];
// OTHER WORLDS (rule 4, from the written canon). Life power is everywhere, so life is not special to the Earth. This
// counts the worlds of one galaxy, ours. Rocky worlds with liquid water form as stars form, once earlier stars have
// made the rock: at least 300 million of them by today (Bryson et al. 2021, from the Kepler telescope). Every such
// world is taken to run as the one world we have a record for: life after LIFE years (sooner with more life power),
// gone after LIFE_END; minds, where they come at all, after MINDS years and gone by MINDS_END. Of worlds old enough
// only SHARE ever grow minds, and of those peoples only FAR ever cross between stars: those two shares are the
// simulation's own guesses (the canon says only "some"). None of these worlds has gods.
const OTHERS = { WORLDS: 3e8, LIFE: 0.84e9, LIFE_END: 6.3e9, MINDS: 4.54e9, MINDS_END: 5.14e9, SHARE: 0.01, FAR: 0.01 };
const rocky = (c, rho) => Math.min(1, rho / (0.1 * (c.sunNeeds || SUN_NEEDS)));      // rocky worlds need what dead stars forged
function cumWorlds(c, t) { const s = c.worldLog; return s.length && t > s[0][0] ? G.Core.interp(s, t) : 0; }
// living worlds, peoples and star-faring peoples in this galaxy at time t (dated, so the World can ask about its own time)
function others(c, t) {
  if (!(c.life > 0)) return { worlds: cumWorlds(c, t), living: 0, peoples: 0, farers: 0 };
  const living = cumWorlds(c, t - OTHERS.LIFE / c.life) - cumWorlds(c, t - OTHERS.LIFE_END), late = OTHERS.LIFE * (1 / c.life - 1), peoples = OTHERS.SHARE * (cumWorlds(c, t - OTHERS.MINDS - late) - cumWorlds(c, t - OTHERS.MINDS_END - late));
  return { worlds: cumWorlds(c, t), living: Math.floor(Math.max(0, living)), peoples: Math.floor(Math.max(0, peoples)), farers: Math.floor(Math.max(0, peoples) * OTHERS.FAR) };
}
const godsAt = (c, t) => GODS.filter(G => c.g.fired['god_' + G[0]] != null && c.g.fired['god_' + G[0]] <= t).length;
// DROPS OF THE SEA (rule 12, from the written canon). The skin has thin spots of its own, and now and then a drop of
// the dark sea gets in through one: mindless hunger. A thinner skin lets in more (DROPS per billion years with a
// whole skin, rising as it thins). Each drop settles somewhere and eats what is dead: burnt-out stars, cold planets.
// What it eats goes back out to the sea through the skin, which wears the skin a little more (EAT, share of the
// first thickness per drop per billion years). A reset clears them all, and then they leak in again.
const HUNGER = { DROPS: 3, EAT: 2e-6 };
const dropRate = c => HUNGER.DROPS * (1 + 3 * (1 - c.sea.skin));
const drops = (c, t) => Math.floor(dropRate(c) * Math.max(0, t) / 1e9);
const GODS_REACH = 0.58;      // the densest mana gets before a cycle's story ends (× the Life power setting)
const numWord = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n] || String(n);
// The record. t = years after the Big Bang. NOW is filled in at start-up (the age at which the default
// universe reaches today's size), so the real "years ago" dates below can be placed.
function record(NOW, sea, life) {
  const ago = y => NOW - y, first = !sea || sea.cycle <= 1, has = () => life > 0;
  return [
    { id: 'planck', t: 5.4e-44 * SEC, kind: 'caused', icon: '💥', big: true, text: first ? 'In the dark sea outside time a dream deepens, rises as a bubble and bursts: the Big Bang. The first thing out is raw power: one formless force, not yet matter or light. Around it the sea\'s own stuff sets hard: the skin of the bubble' : 'The eye opens. The same bang bursts again from a copy of the first moment: raw power again, inside the same skin, now thinner', src: 'the dark sea (written canon)' },
    { id: 'manaspread', t: 1e-32 * SEC, kind: 'caused', after: 'inflation', icon: '🌱', big: true, text: life > 0 ? 'Inflation ends, and the raw power that drove it splits. Nearly all of it becomes hot energy, and a little of that will become matter. The part that does not split stays as it was: life power, the stuff that will one day make things live. There will never be more of it or less. For now it lies thin and even through all of space' : 'Inflation ends, and the raw power that drove it splits into hot energy, and a little of that will become matter. In this universe none is left over: there is no life power, and nothing in it will ever live', src: 'the written canon; reheating is standard cosmology' },
    { id: 'inflation', t: 1e-33 * SEC, kind: 'caused', after: 'planck', icon: '🎈', text: 'Inflation: driven by the raw power, space swells enormously in a fraction of a second, smoothing the universe and leaving tiny ripples that will become galaxies', src: 'theory supported by the CMB' },
    { id: 'electroweak', t: 1e-12 * SEC, kind: 'caused', after: 'manaspread', icon: '⚡', text: 'The electromagnetic and weak forces separate; particles gain mass from the Higgs field' },
    { id: 'hadrons', t: 2e-5 * SEC, kind: 'caused', after: 'electroweak', icon: '🔵', text: 'Quarks bind into protons and neutrons. A one-in-a-billion surplus of matter over antimatter is all that survives' },
    { id: 'neutrinos', t: 1 * SEC, kind: 'caused', after: 'hadrons', icon: '👻', text: 'Neutrinos stop interacting and stream freely, as they still do' },
    { id: 'bbn', t: 3 * MIN, kind: 'caused', after: 'neutrinos', icon: '⚛️', big: true, text: 'The first nuclei form in about twenty minutes: 75% hydrogen, 25% helium and a trace of lithium by mass' },
    ...(first ? [] : (back => back.length ? [{ id: 'godsreturn', t: 1e-30 * SEC, kind: 'caused', after: 'manaspread', icon: '👁️‍🗨️', big: true, text: `${back.length === 9 ? 'The nine' : numWord(back.length)[0].toUpperCase() + numWord(back.length).slice(1)} primordial god${back.length === 1 ? '' : 's'} come${back.length === 1 ? 's' : ''} through the blink. They are knots of power, and a reset does not unmake them: ${back.map(G => G[1]).join('; ')}. They know the world has begun again. They do not know why`, src: 'the written canon', fx: (c, t) => { for (const G of back) { c.g.fired['god_' + G[0]] = t; c.gods.push(G[1]); } } }] : [])(GODS.filter(G => G[2] <= GODS_REACH * life))),
    ...GODS.map((G, i) => ({ id: 'god_' + G[0], t: 3.85e9 + (G[2] - 0.2) * 1.2e10, open: true, after: 'managather', icon: G[3], big: true, text: `${G[4][0].toUpperCase() + G[4].slice(1)}, a knot of mana has grown dense enough to wake. It becomes a self: the primordial god of ${G[1].toLowerCase()}${i === 0 ? '. It is the first god' : i === 8 ? '. The nine are complete' : ` (${numWord(i + 1)} of nine)`}`, src: 'the written canon; the place is the simulation\'s own' })),
    { id: 'firstdrop', t: 1e8, open: true, after: 'planck', icon: '⚫', big: true, text: 'Somewhere the skin of the bubble is thin, and a drop of the dark sea comes through it. It has no mind, only want. It settles among dead stars and begins to eat. From far off it will look like a patch of sky where the stars go out one by one. Nothing inside the cosmos knows what it is. More will follow', src: 'the written canon' },
    { id: 'otherlife', t: 2.4e9, open: true, after: 'manaspread', icon: '🦠', big: true, text: 'Somewhere in this galaxy a rocky world has kept its seas long enough, and life power sparks the first living things anywhere. Life power is everywhere, so the same will happen on every world that holds water', src: 'the written canon; world counts from Bryson et al. 2021' },
    { id: 'otherlife6', t: 3.5e9, open: true, after: 'otherlife', icon: '🪐', text: 'A million worlds in this galaxy now have life. On nearly all of them it is simple' },
    { id: 'otherminds', t: 6.1e9, open: true, after: 'otherlife', icon: '👽', big: true, text: 'On one of the living worlds, minds have woken: the first people anywhere, and nothing like humans. They have an inner essence of their own, which is not a soul, and beliefs of their own. No god hears them', src: 'the written canon' },
    { id: 'starfarers', t: 6.6e9, open: true, after: 'otherminds', icon: '🚀', text: 'One of the peoples of this galaxy has learned to cross between the stars. Most never will', src: 'the written canon' },
    // matter–radiation equality and the first atoms are found from the expansion itself (see step)
    { id: 'firststars', t: 1.29e8, open: true, icon: '⭐', big: true, text: 'The first stars ignite: huge, hot and short-lived, made of hydrogen and helium only' },
    { id: 'milkyway', t: ago(13.6e9), kind: 'caused', after: 'firststars', icon: '🌀', text: 'The Milky Way begins to assemble: its oldest known stars date from this time' },
    { id: 'galaxies', t: 2.9e8, kind: 'caused', after: 'firststars', icon: '🌌', text: 'Bright galaxies already exist (the most distant confirmed by the James Webb telescope is seen at this age)', src: 'JADES-GS-z14-0' },
    { id: 'reion', t: 6.91e8, open: true, icon: '💡', text: 'Starlight has stripped the electrons from half the hydrogen between the galaxies: the universe is becoming transparent again (reionisation)' },
    { id: 'thickdisc', t: ago(12.8e9), kind: 'caused', after: 'milkyway', icon: '🌀', text: 'The Milky Way\'s thick disc of stars forms' },
    { id: 'noon', t: 3.51e9, open: true, icon: '🌞', big: true, text: 'Cosmic noon: stars are forming faster than at any time before or since' },
    { id: 'gse', t: ago(10e9), kind: 'chance', name: 'Gaia-Enceladus merger', needs: ['milkyway'], icon: '💫', text: 'A dwarf galaxy (Gaia–Sausage–Enceladus) collides with the young Milky Way and is absorbed. Its stars still orbit in our halo' },
    { id: 'thindisc', t: ago(8.8e9), kind: 'caused', after: 'thickdisc', icon: '🌀', text: 'The Milky Way\'s thin disc, where the Sun will form, settles' },
    { id: 'accel', t: 7.64e9, open: true, icon: '🚀', big: true, text: 'Dark energy begins to win: the expansion of the universe stops slowing and starts to speed up' },
    { id: 'sun', t: ago(4.567e9), kind: 'caused', after: 'thindisc', cond: c => c.rhoStar >= c.sunNeeds, icon: '☀️', big: true, text: 'A cloud of gas and dust, enriched by earlier generations of stars, collapses. The Sun ignites', fx: (c, t) => { c.sun = { born: t }; } },
    { id: 'managather', t: 2.0e8, kind: 'caused', after: 'manaspread', needs: ['firststars'], cond: has, icon: '✨', big: true, text: 'Life power follows mass. Inside the first stars and galaxies it gathers so thickly that it changes: thick life power is mana, a power that can be drawn on and used. Every star will have mana at its heart. Between the stars the life power stays thin', src: 'the written canon' },
    { id: 'earth', t: ago(4.54e9), kind: 'caused', after: 'sun', icon: '🌍', big: true, text: 'The Earth has gathered from the dust and rock around the young Sun', fx: (c, t) => { c.earthBorn = t; c.callWorld = t; } },
    { id: 'lambda', t: 1.023e10, open: true, icon: '🌑', text: 'Dark energy now outweighs all the matter in the universe' },
    { id: 'today', t: NOW, kind: 'caused', after: 'planck', icon: '📍', big: true, text: 'Today: 13.79 billion years after the Big Bang. The glow of the Big Bang has cooled to 2.725 K. Everything after this line is projection, not record' },
    { id: 'andromeda', t: NOW + 4.5e9, kind: 'caused', after: 'milkyway', needs: ['today'], icon: '💞', text: 'The Milky Way and the Andromeda galaxy meet and begin to merge (the measured motions make this likely but not certain)', src: 'van der Marel et al. 2012; Sawala et al. 2025' },
    { id: 'isolated', t: NOW + 1.5e11, kind: 'caused', after: 'accel', icon: '🫥', text: 'Every galaxy beyond our own merged group has been carried out of sight by the expansion. The sky beyond is empty', src: 'Nagamine & Loeb 2003' },
    { id: 'laststarform', t: 1e12, kind: 'caused', after: 'noon', icon: '🕯️', text: 'The gas is running out: star formation has all but stopped', src: 'theory (Adams & Laughlin 1997)' },
    { id: 'laststars', t: 1e14, kind: 'caused', after: 'laststarform', icon: '🌘', big: true, text: 'The last small red stars burn out. Only white dwarfs, neutron stars, black holes and cold planets remain', src: 'theory' },
    { id: 'protons', t: 1e36, kind: 'caused', after: 'laststars', icon: '🫧', text: 'If protons decay (not yet observed; they last at least 10³⁴ years), ordinary matter is gone by about now', src: 'theory' },
    { id: 'stellarbh', t: 1e67, kind: 'caused', after: 'laststars', icon: '🕳️', text: 'Black holes the mass of stars have evaporated by Hawking radiation', src: 'theory' },
    { id: 'smbh', t: 1e100, kind: 'caused', after: 'stellarbh', icon: '🌑', big: true, text: 'The largest black holes have evaporated. Nothing is left but thin, cold energy', src: 'theory' },
    { id: 'dreamends', t: 1.2e100, kind: 'caused', after: 'smbh', icon: '🫧', big: true, text: 'Nobody resets this world. The dream ends: the bubble bursts, and its empty husk drifts toward the bone-white shore of the dark sea', src: 'the dark sea (written canon)', fx: c => { c.ended = 'The dream ended'; } },
  ];
}
// find today's age for the default universe once (the age when the scale factor reaches 1)
function ageOf(p) { const c = bare(p); c.g = { note() {} }; while (c.lna < 0 && c.t < 1e11) expand(c, 1e6); return c.t; }
function bare(p) {
  const H0 = p.H0 * H0U, c = { p, H0, oM: +p.omegaM, oL: +p.omegaL, w: +p.w, t: 1, sign: 1, ended: null };
  c.oK = 1 - c.oM - c.oL - OMEGA_R;
  c.lna = 0.5 * Math.log(2 * H0 * Math.sqrt(OMEGA_R) * c.t);       // radiation era
  const aL = c.oL > 0 ? Math.pow(c.oM / c.oL, 1 / 3) : 10, ref = Math.pow(DEFAULTS.omegaM / DEFAULTS.omegaL, 1 / 3);
  c.galaxy = Math.max(0, Math.min(1, (Math.log10(Math.min(1, aL / ref)) + 2.5) / 2.5)) * Math.min(3, c.oM / DEFAULTS.omegaM);   // galaxies need matter to win for long enough
  return c;
}
let NOW = null, SUN_NEEDS = null, RHO_REION = null, WORLD_NORM = 1;
function calibrate() {
  if (NOW) return;
  NOW = ageOf(DEFAULTS);
  // how much star formation the real universe had seen when the Sun formed / when reionisation was half done
  const c = bare(DEFAULTS); c.g = { note() {} }; let rho = 0;
  while (c.t < NOW - 4.567e9) { const t0 = c.t; expand(c, 1e6); rho += sfrAt(c, Math.exp(c.lna)) * (c.t - t0) * 0.73; if (RHO_REION == null && c.t >= 6.9e8) RHO_REION = rho; }
  SUN_NEEDS = rho * 0.999;
  // scale world-making so that the real universe has made 300 million such worlds in this galaxy by today
  { const d = bare(DEFAULTS); d.g = { note() {} }; let r = 0, n = 0; while (d.t < NOW) { const t0 = d.t; expand(d, 1e6); const s = sfrAt(d, Math.exp(d.lna)); r += s * (d.t - t0) * 0.73; n += s * rocky(d, r) * (d.t - t0); } WORLD_NORM = OTHERS.WORLDS / n; }
}

function create(settings, o) {
  calibrate(); o = o || {};
  const p = { ...DEFAULTS, ...settings }, c = bare(p);
  Object.assign(c, { eaten: 0, worlds: 0, worldLog: [], gods: [], step: 0, rhoStar: 0, sfr: 0, sfrPeak: 0, sun: null, earthBorn: null, callWorld: null, history: [], sunNeeds: SUN_NEEDS, NOW, changed: [] });
  c.sea = o.sea || seaAt(Math.round(+p.cycle) || 1); c.watched = +p.watched !== 0; c.life = Math.max(0, Math.min(2, +p.life));
  c.g = Graph(c, record(NOW, c.sea, c.life), { name: 'universe', prevent: o.prevent });
  if (o.last) c.g.note(0, '👁️', o.last, { kind: 'caused', big: true, src: 'the dark sea (written canon)' });
  for (const st of SETTINGS) if (st[8] !== 'sea' && +p[st[0]] !== DEFAULTS[st[0]]) c.changed.push(st[0]);
  if (c.changed.length) c.g.diverge(0, 'the laws of this universe differ from ours (' + c.changed.join(', ') + ')');
  if (o.butterfly != null) c.butterfly = +o.butterfly;
  derive(c);
  return c;
}
function derive(c) {
  c.a = Math.exp(c.lna); c.T = 2.7255 / c.a;
  c.Hkm = c.sign * Math.sqrt(Math.max(0, H2(c, c.lna))) / H0U;
  if (c.sun) { const s = sunAt(c.t - c.sun.born); c.sun.L = s.L * (c.sunBoost || 1); c.sun.R = s.R; c.sun.M = s.M; c.sun.phase = s.phase; c.sun.age = c.t - c.sun.born; }
}
function fmtAge(y) {
  const s = y * YR;
  if (!(s > 0)) return '0 s';
  if (s < 1e-3) return '10^' + Math.round(Math.log10(s)) + ' s';
  if (s < 60) return (s < 10 ? s.toPrecision(2) : Math.round(s)) + ' s';
  if (s < 3600) return Math.round(s / 60) + ' min';
  if (y < 1) return Math.round(s / 86400) + ' days';
  if (y < 1e4) return Math.round(y).toLocaleString('en-US') + ' years';
  if (y < 1e6) return Math.round(y / 1e3) + ' thousand years';
  if (y < 1e9) return (y / 1e6).toFixed(y < 1e7 ? 1 : 0) + ' million years';
  if (y < 1e12) return (y / 1e9).toFixed(y < 1e11 ? 2 : 0) + ' billion years';
  if (y < 1e15) return (y / 1e12).toFixed(1) + ' trillion years';
  return '10^' + Math.log10(y).toFixed(0) + ' years';
}

function step(c) {
  if (c.ended) return;
  const t0 = c.t, target = c.t < COARSE_AFTER ? (Math.floor(c.t / STEP + 1e-9) + 1) * STEP : c.t * 1.02;
  const g = c.g, eq = Math.log(OMEGA_R / c.oM), rec = Math.log(2.7255 / 3000);
  expand(c, target - t0, (x0, x1, s0, s1) => {
    // found inside the step from the expansion itself
    if (x0 < eq && x1 >= eq && !g.fired.equality) { g.fired.equality = s1; g.note(s1, '⚖️', 'Matter now outweighs radiation. From here gravity can start pulling matter into clumps', { id: 'equality', kind: 'caused', causes: ['bbn'] }); }
    if (x0 < rec && x1 >= rec && !g.fired.atoms) { g.fired.atoms = s1; g.note(s1, '🌕', 'The universe has cooled to 3,000 K. Electrons join nuclei to make the first atoms, and light travels freely for the first time: this glow is the cosmic microwave background we still see', { id: 'atoms', kind: 'caused', causes: ['bbn'], big: true }); g.note(s1 + 1, '🌑', 'The Dark Ages begin: atoms, but no stars yet', { id: 'darkages', kind: 'caused', causes: ['atoms'] }); }
  });
  c.step++;
  derive(c);
  const dt = c.t - t0, was = c.sfr;
  c.sfr = sfrAt(c, c.a) * (c.starFormation ?? 1); c.rhoStar += c.sfr * dt * 0.73;
  // events that follow from the state of the universe
  if (c.sfr > 0 && g.fired.firststars == null) g.fire('firststars', c.t);
  // drops of the sea: they keep coming in, and what they eat wears the skin
  { const n = drops(c, c.t); c.eaten += n * HUNGER.EAT * dt / 1e9; if (n >= 1 && g.fired.firstdrop == null) g.fire('firstdrop', c.t); }
  // other worlds: rocky worlds with seas form with the stars; life, minds and star-farers follow in their time
  c.worlds += c.sfr * rocky(c, c.rhoStar) * dt * WORLD_NORM;
  if (!c.worldLog.length || c.t - c.worldLog[c.worldLog.length - 1][0] >= 5e6) c.worldLog.push([c.t, c.worlds]);
  if (g.fired.starfarers == null && c.life > 0) { const o = others(c, c.t);
    if (o.living >= 1 && g.fired.otherlife == null) g.fire('otherlife', c.t);
    if (o.living >= 1e6 && g.fired.otherlife6 == null) g.fire('otherlife6', c.t);
    if (o.peoples >= 1 && g.fired.otherminds == null) g.fire('otherminds', c.t);
    if (o.farers >= 1) g.fire('starfarers', c.t); }
  if (c.gods.length && !c.earthTold && g.fired.earth == null) { c.earthTold = true; g.by.earth.text = 'A large rocky world has gathered from the dust around the young Sun, wrapped around a great knot of mana. It is still molten. The gods are watching it'; }
  // the nine: each wakes when the densest mana passes what its kind of place needs
  if (c.life > 0 && c.gods.length < GODS.length) { const d = knot(c); for (const G of GODS) if (d >= G[2] && g.fired['god_' + G[0]] == null) { c.gods.push(G[1]); g.fire('god_' + G[0], c.t); } }
  if (c.rhoStar >= RHO_REION && g.fired.reion == null) g.fire('reion', c.t);
  if (c.sfr < was && was > 0 && c.t > 1e9 && g.fired.noon == null) g.fire('noon', t0);
  const e = k => Math.exp(Math.min(700, k * c.lna)), rm = c.oM * e(-3), rl = c.oL * e(-3 * (1 + c.w)), rr = OMEGA_R * e(-4);
  if (g.fired.accel == null && c.sign > 0 && rl > 0 && rm + 2 * rr + (1 + 3 * c.w) * rl < 0) g.fire('accel', c.t);
  if (g.fired.lambda == null && rl > rm && c.t > 1e9) g.fire('lambda', c.t);
  g.step(t0, c.t, c);
  // the Sun's life
  if (c.sun) {
    const ph = c.sun.phase;
    if (ph !== c.sunPhase) {
      const say = { subgiant: ['🌅', 'The Sun has used up the hydrogen in its core and begins to swell'], 'red giant': ['🔴', 'The Sun becomes a red giant, hundreds of times its present size'], 'helium burning': ['🟠', 'The Sun ignites helium in its core and shrinks back for a while'], 'asymptotic giant': ['🔴', 'The Sun swells for the last time and blows its outer layers into space'], 'white dwarf': ['⚪', 'The Sun is a white dwarf: an Earth-sized ember that will cool for trillions of years'], 'black dwarf': ['⚫', 'The Sun has gone cold and dark'] }[ph];
      if (say && c.sunPhase) g.note(c.t, say[0], say[1], { kind: 'caused', causes: ['sun'], big: ph === 'red giant' || ph === 'white dwarf' });
      c.sunPhase = ph;
    }
  }
  if (c.ended === 'Big Rip') g.note(c.t, '💥', 'The Big Rip: runaway dark energy tears apart galaxies, stars, planets and finally atoms', { big: true });
  if (c.ended === 'Big Crunch') g.note(c.t, '💥', 'The Big Crunch: everything falls back into a single point', { big: true });
  if (c.step < 21000 || c.step % 50 === 0 || c.t >= COARSE_AFTER) c.history.push({ t: c.t, T: c.T, a: c.lna, sfr: c.sfr, sunL: c.sun ? c.sun.L : null, H: c.Hkm });
}
// the Sun's brightness at a time (for the World, which reads dated values, never the future)
function sunLAt(c, t) { return c.sun && t >= c.sun.born ? sunAt(t - c.sun.born).L * (c.sunBoost || 1) : 0; }
function sunPhaseAt(c, t) { return c.sun && t >= c.sun.born ? sunAt(t - c.sun.born) : null; }

// LIFE POWER AND MANA (rule 2). The raw power of the bang drove inflation. When inflation ended it split: nearly all
// of it became hot energy, and a little of that became matter (this is real physics: reheating). The part that never
// split is LIFE POWER: it is what makes living things. Its amount is fixed from then on. It lies everywhere, thin.
// It follows mass, and where it gathers thickly (stars, the cores of worlds) it becomes MANA: power that can be
// drawn on. Life power creates living beings; mana enhances and powers them.
// how much of the universe's life power has thickened into mana (0 = all still thin, 1 = all of it)
const manaGathered = c => !(c.life > 0) || c.g.fired.managather == null ? 0 : Math.min(0.95, 0.5 * Math.min(1.9, (c.rhoStar || 0) / (c.sunNeeds || 1)));
// the densest mana in the cosmos (0 to 1): how much has thickened, times how much life power there was to thicken
const knot = c => Math.min(1, manaGathered(c) * c.life);
G.Universe = { HUNGER, drops, OTHERS, others, godsAt, GODS, knot, SEA, seaAt, seaTurn, seaLeft, SEA_LAST, SEA_NOW, manaGathered, create, step, SETTINGS, DEFAULTS, fmtAge, sunLAt, sunPhaseAt, sunAt, STEP, get NOW() { calibrate(); return NOW; }, YR };
})(typeof window !== 'undefined' ? window : self);
