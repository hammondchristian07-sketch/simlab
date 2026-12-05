// AGENTS — the people inside the People simulation, as actors.
//
// Two levels. COMMUNITIES are the lands of the real map (today's borders, used only as outlines). Each has
// people, a harvest, grain stores and a level of unrest, and each tries to stay fed: when it cannot, people
// leave for the least crowded neighbouring land. STATES are groups of lands under one capital. Each tries to
// stay secure and to grow: it takes a neighbouring land when it is much the stronger and has a reason to
// (hunger at home, disorder next door, or overwhelming strength), allies with another against a stronger
// neighbour, and loses lands that are too far away or too unhappy to hold.
//
// Nothing here is scripted and nothing is random. Wars, alliances, migrations, rebellions and collapses
// happen when the pressures produce them:  failed harvest -> empty stores -> famine -> flight -> unrest ->
// rebellion or conquest -> ruined fields -> failed harvest ...
//
// While history is on the real record, the agents run alongside it as a reading of the pressures (they do
// not change the recorded numbers). Once history has diverged, the wars, famines and rebellions still to
// come in the record are dropped, and what the agents do becomes the history: their dead are counted.
(function (G) {
'use strict';
const { interp } = G.Core;
// when each region first had states (record years; compared with the region's own clock)
const STATEHOOD = { MEA: -3500, SAS: -2600, EAS: -1600, EUR: -1600, NAM: -1200, SAM: -900, AFR: -780, CAS: -700, SEA: 100, OCE: 1788 };
// how far a capital can hold land, km, by the region's clock (messengers on foot, horses and roads, ships, telegraph)
const REACH = [[-3500, 500], [-1500, 900], [-500, 2200], [1000, 2600], [1500, 4000], [1850, 6000], [1950, 8000]];
// how many lands one government can run, by the same clock
const SPAN = [[-3500, 3], [-500, 9], [1500, 12], [1900, 20]];
const NEW = { NAM: 1, SAM: 1 };
// VEINS: where the crust is thin and broken, veins of mana come near the surface. The ground there is lush (harvests
// are up to 8% better). These are real
// plate boundaries, rifts and hot spots [lat, lon]; a land's vein strength falls off with distance from the nearest.
const LEY = [[65, -18], [38, 15], [38, 25], [39, 35], [33, 47], [28, 84], [35, 76], [36, 138], [13, 122], [-5, 110], [-3, 140], [-40, 175], [56, 160], [61, -150], [44, -110], [37, -121], [19, -99], [14, -90], [15, -61], [-1, -78], [-16, -70], [-34, -71], [8, 38], [-3, 36], [12, 43], [4, 9], [46, 10], [43, 43], [30, 35], [-21, 56], [64, -21], [40, 100], [22, 96], [52, 104]];
const PIT = 2000;      // how far the Deadland reaches from the pit, in km (the simulation's own number)
const RISE = 0.0015;      // chance of a rising in one ordinary land in one ordinary year (the simulation's own number)
const THIN = 0.006;      // chance of a thin spot in one land in one year, at full pressure (the simulation's own number)
const leyOf = l => { let best = 1e9; for (const [la, lo] of LEY) { const d = km(l, { lat: la, lon: lo }); if (d < best) best = d; } return +Math.max(0.05, Math.exp(-best / 900)).toFixed(3); };
const km = (a, b) => { const r = Math.PI / 180, dl = (b.lon - a.lon) * r, p1 = a.lat * r, p2 = b.lat * r, h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };

// Iveskaal's lands are several times the size of the countries the distances were tuned for, so between their centres
// a kilometre counts for half: neighbours are still neighbours, and an army still reaches the land next door.
const far = (a, b) => km(a, b) * (a.continent ? 0.5 : 1);
function create(p, lands, seed, sea, races) {
  const L = lands.map(c => ({ id: c.id, name: c.name, r: G.People.regionOfCountry(c), lat: c.lat, lon: c.lon, area: c.area || 1e5, pop25: c.pop || 1e5, continent: c.continent || null, vein0: c.vein })).filter(l => l.r).map(l => ({ ...l, ley: Math.min(1, (l.vein0 != null ? l.vein0 : leyOf(l)) * Math.min(1.5, p.W.k ?? 1)) }))
    .map((l, i) => ({ ...l, i, pop: 0, x: 1, stores: 0.3, crowd: 1, harvest: 1, unrest: 0, famine: 0, ruin: 0, ruinUntil: -1e9, state: -1, nb: [], lastFamine: -1e9 }));
  // THE SCARS of the war in heaven (rule 10). Scars come back in the same places every cycle, so the first cycle's dice
  // place them. Within PIT km of the pit the land is the Deadland: its veins are dry and it feeds few. Three old
  // battlefields are dry too, less badly. (On this borrowed map the places are today's countries.)
  let scars = null;
  if (p.W.pit && L.length) { const d0 = G.Core.Dice(String(seed ?? 1)), at = k => L[Math.floor(d0.u('scar', k) * L.length)]; scars = { pit: at(0), fields: [at(1), at(2), at(3)] };
    if (L[0].continent) { const live = L.filter(l => l.continent !== 'Deadland'); scars = { pit: L.find(l => l.name === 'the Glassfield') || L.find(l => l.continent === 'Deadland'), fields: [0, 1, 2].map(k => live[Math.floor(d0.u('scar', k + 1) * live.length)]) }; }
    for (const l of L) { l.scar = (L[0].continent ? l.continent === 'Deadland' : km(l, scars.pit) < PIT) ? 1 : (L[0].continent ? scars.fields.includes(l) : scars.fields.some(f => km(l, f) < 600)) ? 0.6 : 0; l.ley = +(l.ley * (1 - l.scar)).toFixed(3); } }
  for (const a of L) { const d = L.filter(b => b !== a && !!NEW[a.r] === !!NEW[b.r]).map(b => [far(a, b), b.i]).sort((x, y) => x[0] - y[0]); a.nb = d.filter((e, k) => k < 1 || (k < 3 && e[0] < 3000) || e[0] < 1800).slice(0, 8).map(e => e[1]); a.dist = {}; }
  for (const a of L) for (const j of a.nb) if (!L[j].nb.includes(a.i)) L[j].nb.push(a.i);
  const byR = {}; for (const l of L) (byR[l.r] = byR[l.r] || []).push(l);
  // FOLK SPIRITS (rule 12): the spirits that fled the below. About a quarter of lands have a kindly one bound to them
  // (harvests a little better), a fifth a trickster (its own weather twice as fickle), a quarter one that ignores people.
  if (p.W.folk) { const d0 = G.Core.Dice(String(seed ?? 1), sea ? sea.cycle : 1, sea ? sea.drift : 0); for (const l of L) { const u = d0.u('spirit', l.i); l.spirit = u < 0.25 ? 'kind' : u < 0.45 ? 'trick' : u < 0.7 ? 'aloof' : null; } }
  // scarred land feeds few: it holds a smaller share of its region's people (three-tenths, in the Deadland)
  const thin = l => 1 - 0.7 * (l.scar || 0);
  for (const r in byR) { const A = byR[r].reduce((s, l) => s + Math.pow(Math.min(l.area, 3e6), 0.7) * thin(l), 0), P = byR[r].reduce((s, l) => s + l.pop25 * thin(l), 0); for (const l of byR[r]) { l.wA = Math.pow(Math.min(l.area, 3e6), 0.7) * thin(l) / A; l.wP = l.pop25 * thin(l) / P; } }
  for (const r in byR) p.regions[r].ley = +byR[r].reduce((s, l) => s + l.ley * l.wP, 0).toFixed(3);
  if (p.W.folk) p.g.note(p.y, '🫧', `The folk spirits were here first. Of ${L.length} lands, ${L.filter(l => l.spirit === 'kind').length} have a kindly spirit bound to them, ${L.filter(l => l.spirit === 'trick').length} a trickster, and ${L.filter(l => l.spirit === 'aloof').length} one that takes no notice of people. The rest have only wanderers`, { kind: 'caused', why2: 'they fled up from the below when the hunger rotted it' });
  if (scars) p.g.note(p.y, '🕳️', `People inherit a scarred world. The pit lies in ${landName(scars.pit)}; around it is the Deadland, ${L.filter(l => l.scar === 1).length} lands of grey country where the veins are dry and little grows. Old battlefields of the war in heaven lie in ${[...new Set(scars.fields.map(landName))].join(', ')}`, { kind: 'caused', big: true, why2: 'the war in heaven, long before people; scars return in the same places every cycle' });
  const R = makeRaces(p, L, races, G.Core.Dice(String(seed ?? 1), sea ? sea.cycle : 1, sea ? sea.drift : 0));
  return { races: R, scars, dice: G.Core.Dice(String(seed ?? 1), sea ? sea.cycle : 1, sea ? sea.drift : 0), p, L, byR, states: [], log: [], lastTick: null, wars: 0, thin: { up: 0, down: 0, all: 0 }, lastEpi: {}, climate: [], live: false, allied: {} };
}
// RACES (rule 14). People began as one kind, humans, in the Cradle. A group that settles a homeland and stays there
// becomes a people of its own: a first people after about BRANCH years, sooner on strong veins (mana's small push), and
// the dice say exactly when. A beast-born race wakes when near-minded beasts have lived beside people on a vein for about
// WAKE years: minds wake where there are minds already, and where there is mana. The elder races were made by the gods
// before the war in heaven and are few. A race can die out: of its own canon cause where that is built, or when a
// famine, war or plague takes an eighth or more of its homeland at once.
const BRANCH = 30000, WAKE = 22000;
const LIFE = { 'the Shellkeepers': 2.2, 'the Rootborn': 6, 'the Stoneheld': 5, 'the Hourkeepers': 10, 'the Firstmade': 6, 'the Gilded': 3, 'the Emberkin': 3, 'the Windborn': 3, 'the Tidekin': 4, 'the Mousekin': 0.5, 'the Mothkin': 0.5, 'the Beekin': 0.5, 'the Antkin': 0.6, 'the Harekin': 0.7 };
// THE BEAST-BORN AND EVOLUTION. The canon names its beast-born races for animals of the Earth. Here no animal is given
// in advance: Evolution makes what it makes. So each of those races can wake only if a living animal of about that
// shape has in fact evolved: where it lives (0 deep sea, 1 sea, 2 land, 3 air), what it eats (0 plants to 1 flesh),
// how heavy it is (log10 of grams), and, where it matters, whether its blood is warm.
const BEAST = { Horsekin: [[2], [0, 0.33], [5.3, 6]], Oxkin: [[2], [0, 0.33], [5.5, 6.2]], Crowkin: [[3], [0.34, 0.66], [2.3, 3.1]], Houndkin: [[2], [0.67, 1], [4, 4.8]], Ravenkin: [[3], [0.34, 0.66], [2.7, 3.3]], Ratkin: [[2], [0.34, 0.66], [2, 2.8]],
  Mousekin: [[2], [0, 0.66], [1, 1.6]], Beekin: [[3], [0, 0.33], [-1.5, -0.5]], Batkin: [[3], [0.67, 1], [0.7, 1.7]], Frogkin: [[2], [0.67, 1], [0.5, 2], false], Crabkin: [[0, 1], [0.34, 0.66], [1.5, 3.5]], Hawkkin: [[3], [0.67, 1], [2.5, 3.2]],
  Snakekin: [[2], [0.67, 1], [2, 4], false], Dogkin: [[2], [0.67, 1], [3.8, 4.6]], Catkin: [[2], [0.67, 1], [3.3, 3.9]], Deerkin: [[2], [0, 0.33], [4.6, 5.4]], Lizardkin: [[2], [0.34, 1], [1, 3], false], Bearkin: [[2], [0.34, 0.66], [5, 5.8]],
  Goatkin: [[2], [0, 0.33], [4.4, 5]], Eaglekin: [[3], [0.67, 1], [3.3, 3.9]], Harekin: [[2], [0, 0.33], [3.2, 3.8]], Beaverkin: [[2], [0, 0.33], [4.1, 4.6]], Boarkin: [[2], [0.34, 0.66], [4.7, 5.3]], Wolfkin: [[2], [0.67, 1], [4.3, 4.9]],
  Owlkin: [[3], [0.67, 1], [2.3, 3.5]], Antkin: [[2], [0.34, 0.66], [-3, -2]], Badgerkin: [[2], [0.34, 0.66], [3.8, 4.3]], Foxkin: [[2], [0.67, 1], [3.5, 4]], Mothkin: [[3], [0, 0.33], [-1.5, 0]], Stagkin: [[2], [0, 0.33], [4.9, 5.5]],
  Otterkin: [[1, 2], [0.67, 1], [3.7, 4.2]], Sealkin: [[0, 1], [0.67, 1], [4.8, 5.5], true], Sharkkin: [[0, 1], [0.67, 1], [4.7, 6.3], false], Gullkin: [[3], [0.34, 0.66], [2.6, 3.2]], Whalekin: [[0, 1], [0, 1], [6.8, 8.3], true] };
function makeRaces(p, L, races, dice) {
  if (!races || !L.length || !L[0].continent) return null;
  const byId = Object.fromEntries(L.map(l => [l.id, l])), list = races.map((r, i) => ({ ...r, i, land: r.home ? byId[r.home] : null, woke: null, gone: null, life: LIFE[r.name] || (r.kind === 'elder' ? 4 : r.kind === 'beast-born' ? 0.9 : 1), u: dice.u('race', i) }));
  const R = { list, human: list.find(r => r.name === 'Humans'), byLand: {}, woken: 0, lost: 0 }; for (const r of list) if (r.land) (R.byLand[r.land.i] = R.byLand[r.land.i] || []).push(r);
  for (const r of list) {
    if (r.name === 'Humans') r.woke = p.y;
    else if (r.kind === 'elder' && !r.lost) r.woke = p.y;
    else if (r.name === 'the Lastwardens') { r.gone = p.y; r.why = 'made to guide the dead; they died out when their god was chained and death went wild'; }
    else if (r.name === 'the Struck') { r.gone = p.y; r.why = 'the people of the land the weapon destroyed; nothing is left of it but the Struck Sea'; } }
  const evo = p.W.evo;
  if (evo) {
    // which beasts are there to wake? Only those Evolution has in fact brought forth
    const have = [], lack = [];
    for (const r of list) { if (r.kind !== 'beast-born') continue; const b = BEAST[r.name.replace(/^the /, '')]; if (!b) continue; const m = G.Evolution.match(evo, { home: b[0], diet: b[1], size: b[2], warm: b[3] }); if (m) { r.beast = m; have.push(r.name); } else { r.never = true; r.why = 'no beast of that shape ever evolved on this world'; lack.push(r.name); } }
    if (evo.mind) { R.human.form = evo.mind.desc; p.g.note(p.y, '🧍', `The people the canon calls humans are, on this world, ${evo.mind.desc}: one of the ${evo.mind.kind}. ` + (evo.mind.humanlike ? 'In size, and in what they eat, they are close to the humans the canon describes' : 'They are not the shape the canon gives them. Evolution came to a mind by its own road, and this is where the road ended'), { kind: 'caused', big: true, why2: 'Evolution: the first line of descent to come to a mind' }); }
    if (have.length + lack.length) p.g.note(p.y, '🧬', `The canon's beast-born races are named for beasts, and a race can only wake from a beast that exists. Of ${have.length + lack.length}, this world has a living animal of the right shape for ${have.length}` + (lack.length ? `. It never grew one for ${lack.length}: ${lack.slice(0, 12).join(', ')}${lack.length > 12 ? ' and others' : ''}. Those races will never wake here` : ''), { kind: 'caused', big: lack.length > 0, why2: 'Evolution: what lives is what evolved, not what was listed' });
  }
  const elder = list.filter(r => r.kind === 'elder' && r.woke != null);
  p.g.note(p.y, '🧬', `Humans are not the first minds on Iveskaal. Before the war in heaven each god made a people of its own, and ${elder.length} of those elder peoples are still here, few and long-lived: ${elder.map(r => r.name).join(', ')}. The Lastwardens, made to guide the dead, died out when their god was chained`, { kind: 'caused', big: true, why2: 'the draft race list: the elder line' });
  return R;
}
// the race that holds a land: the first awake, living race whose home it is; otherwise humans, if anyone lives there
function domOf(A, l) { const R = A.races; if (!R) return null; const here = (R.byLand[l.i] || []).filter(r => r.woke != null && r.gone == null); return here.find(r => r.kind === 'first people' && r.name !== 'Humans') || here.find(r => r.kind === 'beast-born') || (l.pop > 0 ? R.human : null) || here.find(r => r.kind === 'elder') || null; }
const lifeOf = (A, l) => { const d = domOf(A, l); return d ? d.life : 1; };
// old grudges and old friendships between races (the dice set them once), and the scorn the beast-born meet
function relOf(A, a, b) { if (!a || !b || a === b) return 0; const k = Math.min(a.i, b.i) * 1000 + Math.max(a.i, b.i); return A.dice.n('rel', k) - ((a.kind === 'beast-born') !== (b.kind === 'beast-born') ? 0.4 : 0); }
const warBar = (A, from, to) => { if (!A.races) return 1.4; const v = relOf(A, domOf(A, from), domOf(A, to)); return v < -0.8 ? 1.25 : v > 0.8 ? 1.7 : 1.4; };
function goneRace(p, y, r, why, big) { const A = p.agents; r.gone = y; r.why = why; A.races.lost++; p.g.note(y, '🥀', `${r.name[0].toUpperCase() + r.name.slice(1)} of ${r.homeName} are gone: ${why}`, { kind: 'emergent', big: big !== false, why2: `a ${r.kind} race, ${r.woke != null ? Math.round(y - r.woke).toLocaleString('en-US') + ' years old' : ''}` }); }
function raceTick(p, y) {
  const A = p.agents, R = A.races, g = p.g; if (!R) return;
  for (const r of R.list) { if (r.gone != null) continue; const l = r.land;
    if (r.woke == null) {
      if (r.never) continue;
      if (!l) { if (r.name === 'the Roadfolk' && g.fired.cities != null && y >= g.fired.cities + 500) { r.woke = y; R.woken++; g.note(y, '🧬', 'Traders, tinkers and players who have lived on the road for twenty generations no longer belong to any land: the Roadfolk', { kind: 'emergent', why2: 'five hundred years after the first cities gave the roads something to carry' }); } continue; }
      if (!(l.pop > 0)) continue; if (l.since == null) l.since = y;
      const beast = r.kind === 'beast-born', T = (beast ? WAKE : BRANCH) * (1.3 - Math.min(1, 2 * l.ley)) * (0.6 + 0.8 * r.u);
      if (y - l.since >= T) { r.woke = y; R.woken++; const first = !R['told' + r.kind]; R['told' + r.kind] = true;
        if (first || R.woken % 12 === 0) g.note(y, '🧬', beast ? `In ${l.name} a kind of beast that has lived beside people for ${Math.round(T / 1000)},000 years, on ground where mana rises, has woken to a mind of its own: ${r.name}${r.beast ? ' (here the beast is ' + r.beast.desc + ')' : ''}. Each of them is born with a full soul now. Their unwoken kin still live in the wild beside them` + (first ? '. People will call such races beast-born, and mean it as an insult' : '') : `The people of ${l.name} have lived apart there for ${Math.round(T / 1000)},000 years, and are no longer quite human: ${r.name}` + (first ? '. They are the first people to branch from the human root. There will be dozens' : ''), { kind: 'emergent', big: first, why2: `${beast ? 'minds wake where there are minds already and where there is mana' : 'a people that stays in one homeland becomes its own'}; vein strength there ${l.ley.toFixed(2)}; ${R.woken} races have arisen so far` }); }
    } else if (r.lost) {
      // the canon's own endings, where their cause is already in the simulation
      if (r.name === 'the Founders' && g.fired.cities != null && y >= g.fired.cities + 300) goneRace(p, y, r, 'they raised the first city, and three hundred years later its streets stand empty. Nobody knows where they went');
      if (r.name === 'the Crystal-eaten' && g.fired.engines != null && y >= g.fired.engines + 150) goneRace(p, y, r, 'a mining people, they dug crystal for the engines until crystal sickness took every one of them. Their last tunnels are sealed');
    } }
}
// a great dying in a homeland can end a small race for good (never humans, who are everywhere)
function raceLoss(p, y, l, depth) { const A = p.agents, R = A.races; if (!R) return; for (const r of R.byLand[l.i] || []) if (r.woke != null && r.gone == null && r.name !== 'Humans' && A.dice.u('raceloss', y * 200 + r.i) < depth * (r.kind === 'elder' ? 0.6 : 0.3)) goneRace(p, y, r, `the dying in ${l.name} took about ${Math.round(depth * 100)}% of everyone there, and they were too few to come back from it`); }
const D = (A, a, b) => a.dist[b.i] ?? (a.dist[b.i] = b.dist[a.i] = far(a, b));
const landName = l => l.continent ? l.name : 'what is now ' + l.name;
const stName = (A, s) => (s.lands.length >= 8 ? 'the empire' : s.lands.length >= 3 ? 'the kingdom' : 'the state') + ' centred on ' + landName(A.L[s.cap]);
// a state's strength: its people, its order, its craft, and the mana its lands can put in trained hands
const strength = (A, s) => s.lands.reduce((t, i) => t + A.L[i].pop * (1 - A.L[i].unrest) * (1 + 2 * (A.L[i].mana || 0) * (1 + (A.L[i].school || 0))), 0) * s.tech;

function note(p, y, icon, text, why, big) {
  const A = p.agents;
  if (A.live) p.g.note(y, icon, text, { kind: 'emergent', why2: why, big: !!big });
  else { A.log.push({ t: y, icon, text, why }); if (A.log.length > 300) A.log.splice(0, 100); }
}
// people lost in one land: counted only once history is the agents' to make
// WILD DEATH (rule 11): with no god ruling it, the same famine, war or plague kills unevenly: from four-tenths to a
// little over twice what it should, mostly near what it should. Which way is for the dice.
function loss(p, y, l, depth, onset, rec) { const A = p.agents, R = p.regions[l.r]; if (!A.live || R.pop <= 0) return 0; l.lastDeath = y; if (depth >= 0.12) raceLoss(p, y, l, depth);
  if (p.W.wildDeath) depth = Math.min(0.9, depth * Math.max(0.4, Math.min(2.2, Math.exp(0.35 * A.dice.n('uneven', y * 200 + l.i))))); const share = Math.min(1, l.pop / R.pop); G.People.shock(p, y, { [l.r]: Math.min(0.9, depth * share) }, onset, rec); return depth * l.pop; }
// ---- CHARACTER ------------------------------------------------------------------------------------------
// A land has a character, made by what has happened to it: hardship (famines), pride (wars won), grievance (times
// conquered). A state is led by a person with a sheet: NERVE 1..10, TRAITS that drift slowly, SKILLS that grow
// with use and fade without. Each year the ruler weighs up to four options; nerve decides which one is taken
// (8-10 the most sensible, 5-7 the second, 2-4 the third, 1 the fourth). Nothing is random: a ruler is made by
// the land's character and by the ruler before, and changed by what the reign brings.
const SYL = ['ka', 'ri', 'mo', 'ten', 'sa', 'lu', 've', 'dor', 'an', 'im', 'ba', 'she', 'ko', 'ra', 'el', 'tu', 'ni', 'har', 'os', 'ye'];
const cl = (x, a = 0, b = 10) => Math.max(a, Math.min(b, x));
const chr = l => l.char || (l.char = { hardship: 0, pride: 0, grievance: 0 });
function newRuler(A, l, prev) {
  const c = chr(l), gen = l.gens = (l.gens || 0) + 1, inh = k => prev ? (prev.traits[k] - 5) * 0.5 : 0, R = A.p.regions[l.r];
  const dz = k => A.dice.n(k, l.i * 1000 + gen) * 1.3;                                // the part of a person that no circumstance explains
  const nm = SYL[Math.floor(A.dice.u('n1', l.i * 1000 + gen) * 20)] + SYL[Math.floor(A.dice.u('n2', l.i * 1000 + gen) * 20)], traits = {
    ambition: cl(5 + c.pride * 0.6 - c.hardship * 0.2 + inh('ambition') + (prev ? Math.min(2, (A.now - prev.since) / 20) - 1 : 0) + dz('amb')), caution: cl(4 + c.hardship * 0.6 + c.grievance * 0.2 + inh('caution') + (l.crowd > 1.02 ? 1 : 0) + (prev && prev.nerve < 5 ? 1.5 : 0) + dz('cau')),
    mercy: cl(5 + c.hardship * 0.3 - c.pride * 0.3 + inh('mercy') + (l.famine ? 1.5 : 0) + (l.ley - 0.3) * 2 + dz('mer')), honour: cl(5 - c.grievance * 0.3 + inh('honour') + dz('hon')), stubborn: cl(4 + c.grievance * 0.5 + inh('stubborn') + dz('stu')) };
  const nerve0 = cl(7.6 + (traits.ambition - 5) * 0.2 - c.hardship * 0.3 - c.grievance * 0.2 + (l.unrest < 0.2 ? 0.4 : -1.2) + dz('nerve') * 0.9, 2, 10);   // born to a quiet land, or to a troubled one
  return { name: nm[0].toUpperCase() + nm.slice(1), woman: A.dice.u('sex', l.i * 1000 + gen) < 0.5, gen, span: A.p.W.wildDeath ? Math.max(-16, Math.min(20, A.dice.n('span', l.i * 1000 + gen) * 9)) : Math.max(-8, Math.min(10, A.dice.n('span', l.i * 1000 + gen) * 5)), age: Math.round(20 + A.dice.u('age', l.i * 1000 + gen) * 14), since: A.now, nerve: nerve0, nerve0, traits,
    skills: { war: cl(2 + c.pride + dz('war')), rule: cl(2 + (prev ? prev.skills.rule * 0.3 : 0) + dz('rule')), craft: cl(2 + traits.honour * 0.2 + dz('craft')), mana: R.mana != null && A.dice.u('core', l.i * 1000 + gen) < (A.p.cored || 0) ? cl(1 + l.ley * 6) : 0 }, cored: A.dice.u('core', l.i * 1000 + gen) < (A.p.cored || 0), used: {}, last: 'hold', lastNote: -1e9 };
}
const title = (s, r) => (s.lands.length >= 8 ? (r.woman ? 'Empress ' : 'Emperor ') : s.lands.length >= 3 ? (r.woman ? 'Queen ' : 'King ') : 'Chief ') + r.name;
const useSkill = (r, k, amt, y) => { r.skills[k] = cl(r.skills[k] + amt); r.used[k] = y; };
const shake = (r, d) => { r.nerve = cl(r.nerve + d, 1, 10); };
function found(A, l, tech) { const s = { id: A.states.length, cap: l.i, lands: [l.i], weary: 0.3, ally: -1, tech, alive: true, near: [] }; A.states.push(s); l.state = s.id; s.ruler = newRuler(A, l, null); s.S = strength(A, s); return s; }
// the council: what the ruler could do this year, how much sense each makes, and which one the ruler's nerve lets them take
function council(p, y, dt, s, reach) {
  const A = p.agents, L = A.L, r = s.ruler, t = r.traits, cap = L[s.cap], R = p.regions[cap.r];
  // a life: age, the slow drift back to one's usual nerve, skills fading when unused, and death
  r.age += dt; r.nerve += (r.nerve0 - r.nerve) * Math.min(1, 0.12 * dt); for (const k in r.skills) if (r.skills[k] > 1 && y - (r.used[k] ?? r.since) > 15) r.skills[k] = Math.max(1, r.skills[k] - 0.03 * dt);
  t.stubborn = cl(t.stubborn + 0.02 * dt); useSkill(r, 'rule', 0.03 * dt, y);
  if (r.age >= (50 + r.span) * lifeOf(A, cap) + r.skills.rule * 1.5 + Math.max(0, p.lifeExp - 30) * 0.5 + r.skills.mana) { const old = r, big = dt <= 1 && s.lands.length >= 8; s.ruler = newRuler(A, cap, old);
    if (cap.unrest > 0.4) { cap.unrest = Math.min(1, cap.unrest + 0.25); if (big) note(p, y, '👑', `${title(s, old)} of ${stName(A, s)} dies after ${Math.round(y - old.since)} years. The succession is fought over before ${title(s, s.ruler)} holds the capital`, `unrest in the capital ${Math.round(cap.unrest * 100)}% at the death`); }
    else if (big) note(p, y, '👑', `${title(s, old)} of ${stName(A, s)} dies at ${Math.round(old.age)}, after ${Math.round(y - old.since)} years. ${title(s, s.ruler)} succeeds: ${sheetLine(s.ruler)}`, 'made by the land\'s character and by the ruler before');
    return council(p, y, 0, s, reach); }
  const pop = s.lands.reduce((a, i) => a + L[i].pop, 0) || 1, hungry = s.lands.reduce((a, i) => a + (L[i].famine ? L[i].pop : 0), 0) / pop, unrest = s.lands.reduce((a, i) => a + L[i].unrest * L[i].pop, 0) / pop;
  const near = s.near.map(i => A.states[i]).filter(o => o && o.alive), weak = near.filter(o => s.S * (1 + r.skills.war * 0.04) > 1.4 * o.S), threat = near.filter(o => o.S > 1.4 * s.S).sort((a, b) => b.S - a.S)[0];
  const opts = [{ k: 'hold', label: 'keep the peace and put the realm in order', u: 0.35 + t.caution * 0.04 + unrest * 0.8 + s.weary }];
  if (weak.length && s.weary <= 0.25) opts.push({ k: 'war', label: 'take a neighbour\'s land', u: 0.3 + t.ambition * 0.08 - t.caution * 0.04 + r.skills.war * 0.03 + Math.max(0, cap.crowd - 1) * 2 + (weak.some(o => s.S > 3 * o.S) ? 0.3 : 0) - unrest * 0.6 });
  if (hungry > 0.02) opts.push({ k: 'relief', label: 'open the stores to the hungry', u: 0.3 + hungry * 3 + t.mercy * 0.07 });
  if (threat && s.ally < 0) opts.push({ k: 'ally', label: 'seek an ally against a stronger neighbour', u: 0.35 + Math.min(1, threat.S / s.S / 4) + r.skills.craft * 0.04 + t.honour * 0.02 - t.stubborn * 0.04 });
  if (R.mana != null) opts.push({ k: 'train', label: 'found schools to train the core', u: 0.3 + cap.ley * 0.6 + r.skills.mana * 0.04 - unrest * 0.5 });
  opts.sort((a, b) => b.u - a.u); const four = opts.slice(0, 4), k = Math.min(four.length - 1, Math.floor((10 - Math.round(r.nerve)) / 3)), pick = four[k];
  s.choice = pick.k; r.options = four.map((o, i) => (i === k ? '▶ ' : '') + o.label); r.last = pick.label; r.wise = k === 0;
  if (k > 0 && dt <= 1 && s.lands.length >= 8 && s.lands.reduce((t, i) => t + L[i].pop, 0) > p.pop * 0.08 && !r.noted) { r.noted = true; note(p, y, '🎭', `${title(s, r)} of ${stName(A, s)} chooses to ${pick.label}, though the wiser course was to ${four[0].label}`, `nerve ${Math.round(r.nerve)} of 10 (${sheetLine(r)})`); }
  r.lastKey = pick.k;
  // a ruler with a trained core can throw mana into a war or a relief. The pool (training, and the veins of the capital)
  // goes first; past it the ruler pays in years; and the mind strains whenever it is used
  if (r.cored && r.skills.mana >= 1 && (pick.k === 'war' || pick.k === 'relief')) { const pool = 0.4 + r.skills.mana / 5 + cap.ley * 2, ask = pick.k === 'war' ? 1.5 : 1, over = Math.max(0, ask - pool);
    r.drew = y; r.age += over * 2 * dt; r.spent = (r.spent || 0) + over * 2 * dt; r.strain = (r.strain || 0) + 0.04 * ask * ask * dt; useSkill(r, 'mana', 0.05 * dt, y);
    if (pick.k === 'relief') for (const i of s.lands) L[i].unrest = Math.max(0, L[i].unrest - 0.03 * r.skills.mana / 5);
    if (r.strain >= 1) { r.strain = 0; r.nerve0 = Math.max(1, r.nerve0 - 0.7); r.broke = (r.broke || 0) + 1; if (dt <= 1 && s.lands.length >= 8) note(p, y, '🌀', `${title(s, r)} of ${stName(A, s)} has leaned on mana too long. There are days now that the ruler cannot remember, and decisions nobody will own to having made`, `the mind strains whenever mana is used; this is the ${r.broke === 1 ? 'first' : 'next'} time it has given way; ${Math.round(r.spent || 0)} years of life force spent past the pool so far`); } }
  if (pick.k === 'hold') { for (const i of s.lands) L[i].unrest *= Math.pow(0.93, dt); }
  else if (pick.k === 'relief') { for (const i of s.lands) if (L[i].famine) { L[i].unrest = Math.max(0, L[i].unrest - 0.2); L[i].stores += 0.1; } t.mercy = cl(t.mercy + 0.05); useSkill(r, 'rule', 0.1, y); }
  else if (pick.k === 'train') { for (const i of s.lands) L[i].school = Math.min(1, (L[i].school || 0) + 0.02 * dt); if (r.cored) useSkill(r, 'mana', 0.1 * dt, y); }
}
const sheetLine = r => `nerve ${Math.round(r.nerve)}; ` + (Object.entries(r.traits).filter(([, v]) => v >= 6.5 || v <= 3).map(([k, v]) => (v >= 6.5 ? 'much ' : 'little ') + k).join(', ') || 'an even temper') + `; war ${Math.round(r.skills.war)}, rule ${Math.round(r.skills.rule)}, craft ${Math.round(r.skills.craft)}` + (r.skills.mana >= 1 ? `, mana ${Math.round(r.skills.mana)}` : '') + (r.spent >= 1 ? `; has spent ${Math.round(r.spent)} years of life on magic` : '') + (r.broke ? `; mind has given way ${r.broke} time${r.broke > 1 ? 's' : ''}` : '');
function take(A, s, l) { const o = l.state >= 0 ? A.states[l.state] : null; if (o) { o.lands = o.lands.filter(i => i !== l.i); if (!o.lands.length) o.alive = false; else if (o.cap === l.i) o.cap = o.lands.reduce((b, i) => A.L[i].pop > A.L[b].pop ? i : b, o.lands[0]); } l.state = s.id; s.lands.push(l.i); }

function tick(p, y, dt) {
  const A = p.agents, g = p.g, L = A.L; A.now = y;
  for (const l of L) if (l.char) for (const k in l.char) l.char[k] *= Math.pow(0.99, dt);
  // history has left the record: from here the agents make it
  if (!A.live && g.div && y >= g.div.at) { A.live = true; for (const d of g.defs) if (d.emergent && g.fired[d.id] == null) g.drop(d.id, 'left to the agents: it happens only if the pressures produce it'); }
  const buffer = g.fired.green != null ? 0.2 : g.fired.industrial != null ? 0.5 : 1;       // trade and fertiliser soften a bad harvest
  const cap = g.fired.green != null ? 2 : g.fired.industrial != null ? 0.8 : 0.3;            // years of food in store
  const peace = g.fired.nuclear != null;                                                     // conquest no longer pays between armed states
  const industrial = g.fired.industrial != null;
  A.thin.up = 0; A.thin.down = 0;
  raceTick(p, y);
  // THE LAST TITANS sleep in the deep trenches. About once in a generation one comes up. Usually it is only seen.
  // Sometimes a ship does not come home, and now and then a coast is flooded. When and where is for the dice.
  if (dt <= 1 && p.W.titansLeft && A.dice.u('titan', y) < 1 / 30) { A.titanSeen = (A.titanSeen || 0) + 1;
    const pool = L.filter(l => l.pop > 1e4), l = pool.length ? pool[Math.floor(A.dice.u('titanAt', y) * pool.length)] : null, kind = A.dice.u('titanDo', y), ships = g.fired.writing != null;
    if (l && kind < 0.08) { const dead = loss(p, y, l, 0.004, 1, 15); l.unrest = Math.min(1, l.unrest + 0.1); chr(l).hardship += 0.3; note(p, y, '🌊', `A titan surfaces off ${landName(l)} and the sea comes in over the coast` + (dead >= 50 ? `: about ${(Math.round(dead / (dead >= 1000 ? 1000 : 50)) * (dead >= 1000 ? 1000 : 50)).toLocaleString('en-US')} drown` : '') + '. It is gone again by morning. For a generation that shore is left empty', 'a few titans outlived the age of titans in the deep trenches, where the veins still run rich; one surfaces about once in a generation', true); }
    else if (l && y - (A.titanTold || -1e9) >= 120) { A.titanTold = y; note(p, y, '🐋', ships && kind < 0.4 ? `A ship out of ${landName(l)} does not come home. A second ship saw what took it: something the size of an island, rising and going down again` : `Fishers off ${landName(l)} see a titan surface, far out: a back like a line of hills. Nobody is hurt. It will be talked about for a lifetime`, 'a few titans outlived the age of titans in the deep trenches; one surfaces about once in a generation'); } }
  for (const r in A.byR) {
    const R = p.regions[r], lands = A.byR[r]; if (!R.settled || R.pop <= 0) { for (const l of lands) l.pop = 0; continue; }
    const m = Math.max(0, Math.min(1, (R.clock + 10000) / 12025)); let W = 0;
    for (const l of lands) { l.w = Math.pow(l.wA, 1 - m) * Math.pow(l.wP, m) * l.x; W += l.w; }
    let cut = 0; for (const c of A.climate) if (y >= c.y && y < c.y + c.dur && c.cut[r]) cut += c.cut[r];
    const ratio = R.base > 0 ? R.pop / R.base : 1;                                           // people compared with what the land was feeding
    for (const l of lands) {
      l.x += (1 - l.x) * Math.min(1, 0.03 * dt);                                             // newcomers settle in; the land adjusts
      l.pop = R.pop * l.w / W;
      l.ruin = y < l.ruinUntil ? l.ruin : 0;
      // weather: a region's good and bad years (about one year in twenty is a tenth short), and each land's own luck
      l.harvest = Math.max(0.2, 1 + 0.08 * l.ley + (l.spirit === 'kind' ? 0.02 : 0) - cut * buffer - l.ruin + (dt <= 1 ? (0.05 * A.dice.n('wx' + r, y) + 0.025 * (l.spirit === 'trick' ? 2 : 1) * A.dice.n('wl', y * 200 + l.i)) * (p.W.harsh || 1) * buffer : 0));
      // THIN SPOTS: in a year, in a land, a spot may open to the layer below (more often on strong veins) or to the one
      // above. Which land and which year is for the dice; how often follows how hard the layers press.
      if (dt <= 1 && (p.W.thinDown || p.W.thinUp)) { const u = A.dice.u('thin', y * 200 + l.i), big = l.pop > 2e4 && l.pop > p.pop * 0.02;
        if (u < THIN * p.W.thinDown * (0.5 + l.ley) * (1 + 4 * (l.scar === 1 ? 1 : 0))) { const rot = p.W.rot || 0, sw = 0.15 * A.dice.n('thinw', y * 200 + l.i) - 0.12 * rot; if (rot > 0.5) chr(l).hardship += 0.2; l.harvest = Math.max(0.2, l.harvest * (1 + sw)); A.thin.down++; A.thin.all++;
          if (big && Math.abs(sw) > 0.1 && y - (A.thin.told || -1e9) >= 150) { A.thin.told = y; note(p, y, '🌫️', `A thin spot opens in ${landName(l)}, and for a season the weather there obeys nothing: ${sw < 0 ? (rot > 0.5 ? 'and something comes up with it from Uldaska: blight on the grain, black water in the wells' : 'frost in summer, rain that will not stop') : 'a warm winter and a harvest nobody can explain'}. Then it closes. The harvest is ${Math.round(l.harvest * 100)}% of normal`, `${p.W.uldaska ? 'Uldaska' : 'the below'} presses on the mortal world (${Math.round(p.W.thinDown * 100)}%); vein strength here ${l.ley.toFixed(2)}`); } }
        else if (u > 1 - THIN * p.W.thinUp) { l.harvest *= 1.03; chr(l).pride += 0.2; A.thin.up++; A.thin.all++;
          if (big && y - (A.thin.toldUp || -1e9) >= 150) { A.thin.toldUp = y; note(p, y, '🌟', `For some weeks a light with no source hangs over ${landName(l)}: a thin spot to Ammaruun. People take it for a sign, and the land thinks better of itself for a generation`, `Ammaruun presses on the mortal world (${Math.round(p.W.thinUp * 100)}%)`); } } }
      // THE DEAD RISE: anywhere, rarely; five times as often in the Deadland; twelve times as often for three years
      // after many have died in one place. A rising frightens more than it kills.
      if (dt <= 1 && p.W.wildDeath && l.pop > 1e3 && A.dice.u('rise', y * 200 + l.i) < RISE * (l.scar === 1 ? 5 : 1) * (y - (l.lastDeath ?? -1e9) <= 3 ? 12 : 1)) {
        const after = y - (l.lastDeath ?? -1e9) <= 3; A.risen = (A.risen || 0) + 1; l.unrest = Math.min(1, l.unrest + 0.15); chr(l).hardship += 0.3; if (l.state >= 0) shake(A.states[l.state].ruler, -0.3);
        const dead = loss(p, y, l, Math.min(0.002, 3000 / l.pop), 1, 10); l.lastDeath = after ? l.lastDeath : -1e9;      // a rising kills hundreds or a few thousand, however large the land
        if (l.pop > 2e4 && l.pop > p.pop * 0.02 && y - (A.riseTold || -1e9) >= 120) { A.riseTold = y; note(p, y, '🧟', `In ${landName(l)} some of the dead get up` + (after ? ', days after so many were buried at once' : ', for no reason anyone can find') + `. They are put down again, at a cost` + (dead >= 50 ? ` of about ${(Math.round(dead / (dead >= 1000 ? 1000 : 50)) * (dead >= 1000 ? 1000 : 50)).toLocaleString('en-US')} lives` : '') + `. Nobody there trusts a grave for a generation`, `no god rules death since the war in heaven` + (l.scar === 1 ? '; this is the Deadland, where it happens five times as often' : '') + (after ? '; it happens twelve times as often where many have just died' : '')); } }
      l.crowd = ratio * l.x / l.harvest;
      l.stores += (1 / l.crowd - 1) * dt; let short = 0; if (l.stores < 0) { short = -l.stores / dt; l.stores = 0; } if (l.stores > cap) l.stores = cap;
      l.unrest *= Math.pow(0.9, dt);
      const was = l.famine; l.famine = short > 0.05 ? short : 0;
      if (l.famine && !was && y - l.lastFamine > 3) {
        // FAMINE -> deaths, flight to the least crowded neighbour, unrest at both ends
        l.lastFamine = y; l.unrest = Math.min(1, l.unrest + 0.25 + short); chr(l).hardship += 0.5; if (l.state >= 0) shake(A.states[l.state].ruler, -0.5);
        const dead = loss(p, y, l, Math.min(0.25, 0.25 * short), 3, 60);
        const to = l.nb.map(j => L[j]).filter(n => n.pop > 0).sort((a, b) => a.crowd - b.crowd)[0], share = Math.min(0.1, 0.3 * short);
        if (to && to.crowd < l.crowd) { const moved = share * l.pop; if (to.r === l.r) { to.x += Math.min(0.15, share * l.x * l.pop / Math.max(1, to.pop)); } l.x *= 1 - share; to.unrest = Math.min(1, to.unrest + 0.1 + share); 
          if (l.pop > 2e4 && l.pop > p.pop * 0.02) note(p, y, '🥀', `Famine in ${landName(l)}` + (dead ? `: about ${G.People.fmtPop(dead)} die` : '') + `. About ${G.People.fmtPop(moved)} people leave for ${landName(to)}`, `harvest ${Math.round(l.harvest * 100)}% of normal, stores empty, ${Math.round(short * 100)}% short of food`, l.pop > p.pop * 0.03); }
        epidemic(p, y, l, 'famine and flight');
      }
    }
    // STATES: where the region has reached statehood, every land is someone's
    if (R.clock >= STATEHOOD[r]) { const tech = interp(G.People.GDPT, R.clock, true) / 700; for (const l of lands) l.mana = R.mana != null ? l.ley * Math.min(1, R.mages / 0.02) : 0; for (const l of lands) { if (l.state < 0 && l.pop > 0) found(A, l, tech); } for (const s of A.states) if (s.alive && L[s.cap].r === r) s.tech = tech; }
  }
  if (!A.states.length) return;
  const reachOf = s => interp(REACH, p.regions[L[s.cap].r].clock);
  for (const s of A.states) if (s.alive) { s.S = strength(A, s); s.weary = Math.max(0, s.weary - 0.05 * dt); s.ally = -1; }
  // ALLIANCES: two states that share a neighbour stronger than either, but not than both together
  for (const s of A.states) { if (!s.alive) continue; const seen = new Set();
    for (const i of s.lands) for (const j of L[i].nb) { const o = L[j].state; if (o >= 0 && o !== s.id) seen.add(o); }
    s.near = [...seen]; }
  for (const s of A.states) if (s.alive) council(p, y, dt, s, reachOf(s));
  for (const b of A.states) { if (!b.alive || b.ally >= 0 || b.choice !== 'ally') continue;
    const threat = b.near.map(i => A.states[i]).filter(a => a.alive && a.S > 1.4 * b.S).sort((x, y) => y.S - x.S)[0]; if (!threat) continue;
    const friend = threat.near.map(i => A.states[i]).filter(c => c.alive && c !== b && c.ally < 0 && c.S < threat.S && b.S + c.S > threat.S / 1.4).sort((x, y) => y.S - x.S)[0];
    if (friend) { b.ally = friend.id; friend.ally = b.id; useSkill(b.ruler, 'craft', 0.3, y); const key = Math.min(b.id, friend.id) + ':' + Math.max(b.id, friend.id) + ':' + threat.id; if (y - (A.allied[key] ?? -1e9) > 150 && b.S / b.tech + friend.S / friend.tech > p.pop * 0.2) { A.allied[key] = y; note(p, y, '🤝', `${cap1(stName(A, b))} and ${stName(A, friend)} ally against ${stName(A, threat)}`, `each is weaker than their neighbour; together they are not`); } } }
  // REBELLION and COLLAPSE: lands too unhappy, or too far from the capital, to hold
  for (const s of A.states) { if (!s.alive) continue; const reach = reachOf(s), c = L[s.cap], clock = p.regions[c.r].clock, over = Math.max(0, s.lands.length - interp(SPAN, clock) * (1 + s.ruler.skills.rule * 0.05));
    for (const i of s.lands.slice()) { const l = L[i]; if (i === s.cap) continue; const km_ = D(A, c, l), far = km_ / reach; if (far > 0.6) l.unrest = Math.min(1, l.unrest + 0.04 * (far - 0.6) * dt);
      if (over) l.unrest = Math.min(1, l.unrest + 0.006 * over * far * dt);                 // too many lands for one government
      if (p.regions[l.r].clock >= 1850 && km_ > 1200) l.unrest = Math.min(1, l.unrest + 0.06 * dt);   // readers of newspapers do not stay ruled from far away
      l.nation = p.regions[l.r].clock >= 1850 && km_ > 1200;
      if (l.unrest > 0.6 && s.lands.length > 1) { const big = l.pop > p.pop * 0.01; s.lands = s.lands.filter(k => k !== i); l.state = -1; found(A, l, s.tech); l.unrest = 0.2; l.freeSince = y; s.weary += 0.2; shake(s.ruler, -1); loss(p, y, l, 0.01, 3, 30);
        if (big) note(p, y, '✊', `${cap1(landName(l))} breaks away from ${stName(A, s)}`, l.nation ? 'its people will no longer be ruled from a distant capital' : far > 1 ? `it lies ${Math.round(D(A, c, l))} km from the capital, beyond what could be held` : over ? 'the state had grown too large to govern' : `unrest after ${l.lastFamine > y - 15 ? 'famine' : 'war and hardship'}`); } }
    if (c.unrest > 0.75 && s.lands.length > 2) { const n = s.lands.length; for (const i of s.lands.slice()) if (i !== s.cap) { L[i].state = -1; found(A, L[i], s.tech); L[i].unrest = 0.3; } s.lands = [s.cap]; c.unrest = 0.4;
      note(p, y, '🏚️', `${cap1(stName(A, { ...s, lands: new Array(n) }))} collapses into ${n} separate lands`, `disorder in the capital after ${c.lastFamine > y - 15 ? 'famine' : 'defeat and hardship'}`, n >= 6); } }
  // WAR: a state takes a neighbouring land when it is much the stronger and has a reason to
  for (const a of A.states) { if (!a.alive || a.weary > 0.25 || a.choice !== 'war') continue; const reach = reachOf(a), c = L[a.cap];
    const hungry = a.lands.reduce((t, i) => t + Math.max(0, L[i].crowd - 1) * L[i].pop, 0) / Math.max(1, a.lands.reduce((t, i) => t + L[i].pop, 0));
    let best = null;
    for (const i of a.lands) for (const j of L[i].nb) { const l = L[j]; if (l.state === a.id || l.state < 0 || l.pop <= 0 || D(A, c, l) > reach || y - (l.freeSince ?? -1e9) < 40 || y - (l.takenAt ?? -1e9) < 10) continue;
      // the attacker's strength fades with distance from its capital
      const b = A.states[l.state]; if (b.ally === a.id) continue; const def = b.S + (b.ally >= 0 ? A.states[b.ally].S : 0), ratio = a.S * (1 + a.ruler.skills.war * 0.04) * (1 + 0.1 * A.dice.n('battle', y * 200 + a.id)) * Math.exp(-1.5 * D(A, c, l) / reach) / Math.max(1, def); if (!(ratio >= warBar(A, c, l))) continue;
      if (peace && b.tech > 3) continue;
      const motive = 2 * hungry + l.unrest * 0.8 + (ratio > 3 ? 0.35 : 0) + (l.crowd < 0.85 ? 0.2 : 0); if (motive < 0.3) continue;
      const score = motive * Math.min(ratio, 5); if (!best || score > best.score) best = { l, b, ratio, motive, score, hungry }; }
    if (!best) continue;
    const { l, b, ratio } = best; l.nation = false; const even = Math.min(1, 1.4 / ratio), depth = (0.02 + 0.06 * even) * (industrial ? 1.5 : 1);
    const dead = loss(p, y, l, depth, 4, 40) + loss(p, y, L[a.cap], depth * 0.3, 4, 40);
    const big = l.pop > p.pop * 0.01, why = [best.hungry > 0.05 ? 'hunger at home' : '', l.unrest > 0.3 ? 'disorder in the land taken' : '', ratio > 3 ? `${ratio.toFixed(1)} times the strength` : `${ratio.toFixed(1)} times the strength`, l.crowd < 0.85 ? 'land there to spare' : ''].filter(Boolean).join(', ');
    take(A, a, l); l.takenAt = y; a.S = strength(A, a); if (b.alive) b.S = strength(A, b); l.unrest = Math.min(1, l.unrest + 0.3); l.ruin = 0.2 * even + 0.05; l.ruinUntil = y + 5; a.weary += 0.2 + 0.5 * even; b.weary += 0.4; A.wars++;
    useSkill(a.ruler, 'war', 0.4, y); shake(a.ruler, 0.5); a.ruler.traits.ambition = cl(a.ruler.traits.ambition + 0.1); chr(c).pride += 0.5; chr(l).grievance += 1;
    if (b.alive) { shake(b.ruler, -2); b.ruler.traits.caution = cl(b.ruler.traits.caution + 0.3); useSkill(b.ruler, 'war', 0.2, y); }
    if (big) note(p, y, '⚔️', `War: ${title(a, a.ruler)} of ${stName(A, a)} takes ${landName(l)}` + (b.alive ? ` from ${stName(A, b)}` : ', ending the state there') + (dead ? `. About ${G.People.fmtPop(dead)} die` : ''), why, l.pop > p.pop * 0.04);
    epidemic(p, y, l, 'war');
  }
}
const cap1 = s => s[0].toUpperCase() + s.slice(1);
// armies and refugees carry disease: before germ theory, war or famine in a crowded land brings an epidemic
function epidemic(p, y, l, cause) {
  const A = p.agents, g = p.g; if (g.fired.germ != null || g.fired.cities == null || l.pop < p.pop * 0.01 || y - (A.lastEpi[l.r] ?? -1e9) < 30) return;
  if (l.crowd < 0.95) return; A.lastEpi[l.r] = y; const depth = Math.min(0.15, 0.04 * l.crowd);
  let dead = loss(p, y, l, depth, 3, 60); for (const j of l.nb) dead += loss(p, y, A.L[j], depth * 0.5, 3, 60);
  note(p, y, '☠️', `Disease follows ${cause} in ${landName(l)} and spreads to its neighbours` + (dead ? `: about ${G.People.fmtPop(dead)} die` : ''), `crowding ${l.crowd.toFixed(2)}, people on the move, no knowledge of germs`, dead > p.pop * 0.01);
}
// what the agents show about a set of regions right now (attached to real events as the pressures behind them)
function reading(p, regs) {
  const A = p.agents, ls = A.L.filter(l => regs.includes(l.r) && l.pop > 0); if (!ls.length) return '';
  const tot = ls.reduce((s, l) => s + l.pop, 0), avg = f => ls.reduce((s, l) => s + f(l) * l.pop, 0) / tot;
  const fam = ls.filter(l => l.famine).length, st = new Set(ls.map(l => l.state).filter(s => s >= 0)).size;
  return `crowding ${avg(l => l.crowd).toFixed(2)}, harvest ${Math.round(avg(l => l.harvest) * 100)}%, unrest ${Math.round(avg(l => l.unrest) * 100)}%` + (fam ? `, famine in ${fam} land${fam > 1 ? 's' : ''}` : '') + (st ? `, ${st} state${st > 1 ? 's' : ''}` : '');
}
function summary(p) {
  const A = p.agents, alive = A.states.filter(s => s.alive);
  return { live: A.live, states: alive.length, wars: A.wars, thin: { up: A.thin.up, down: A.thin.down }, thinAll: A.thin.all, races: A.races ? { awake: A.races.list.filter(r => r.woke != null && r.gone == null).length, gone: A.races.list.filter(r => r.gone != null).length, asleep: A.races.list.filter(r => r.woke == null && r.gone == null && !r.never).length, never: A.races.list.filter(r => r.never).length, list: A.races.list.map(r => [r.name, r.kind, r.homeName, r.gone != null ? 'gone' : r.woke != null ? 'living' : r.never ? 'never' : 'not yet', r.why || '']) } : null, risen: A.risen || 0, titanSeen: A.titanSeen || 0, famine: A.L.filter(l => l.famine).length,
    top: alive.map(s => ({ race: A.races && domOf(A, A.L[s.cap]) ? domOf(A, A.L[s.cap]).name : '', ruler: { title: title(s, s.ruler), age: Math.round(s.ruler.age), years: Math.round(p.y - s.ruler.since), nerve: Math.round(s.ruler.nerve), traits: Object.fromEntries(Object.entries(s.ruler.traits).map(([k, v]) => [k, Math.round(v)])), skills: Object.fromEntries(Object.entries(s.ruler.skills).map(([k, v]) => [k, Math.round(v)])), options: s.ruler.options || [], wise: s.ruler.wise !== false }, people: Object.fromEntries(Object.entries(chr(A.L[s.cap])).map(([k, v]) => [k, +v.toFixed(1)])), name: cap1(stName(A, s)), lands: s.lands.length, pop: s.lands.reduce((t, i) => t + A.L[i].pop, 0), ally: s.ally >= 0 ? stName(A, A.states[s.ally]) : '' })).sort((a, b) => b.pop - a.pop).slice(0, 10),
    lands: A.L.map(l => [l.id, Math.round(l.pop), +l.crowd.toFixed(2), +l.unrest.toFixed(2), l.famine ? 1 : 0, l.state, l.ley, l.scar || 0, A.races ? ({ 'first people': 2, 'beast-born': 3, elder: 4 }[(domOf(A, l) || {}).kind] || 0) - (domOf(A, l) && domOf(A, l).name === 'Humans' ? 1 : 0) : 0]), log: A.log.slice(-60) };
}
G.Agents = { create, tick, reading, summary, STATEHOOD };
})(typeof window !== 'undefined' ? window : self);
