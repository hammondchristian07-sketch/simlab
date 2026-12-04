// WORLD — the Earth. One step is 100,000 years. Started by the Universe when the Earth forms.
//
// The record (dates in millions of years ago, "Ma"): the geological time scale (International Commission on
// Stratigraphy 2023), the fossil record of life's main steps, the five mass extinctions and their causes, the
// supercontinents, and reconstructions of temperature (Judd et al. 2024 for the last 485 Myr; Scotese 2021),
// carbon dioxide (Foster et al. 2017; CenCO2PIP 2023), oxygen (Lyons et al. 2014; Berner 2006) and the length
// of the day (tidal rhythmites). Values are rounded from those reconstructions; older ones are uncertain.
// After today there is no record: the future follows the brightening Sun and published projections
// (Lenton & von Bloh 2001; Ozaki & Reinhard 2021; O'Malley-James et al. 2013; Farnsworth et al. 2023;
// Schröder & Smith 2008). Nothing is random: no impact or eruption happens that is not in the record or set by you.
// When Homo sapiens has evolved, the World calls on the People simulation.
(function (G) {
'use strict';
const { Graph, interp, dip } = G.Core;
const STEP = 1e5, MY = 1e6;

// ---- measured series: [Ma, value]; negative Ma = the future -------------------------------------------
const rev = tab => tab.map(([ma, v]) => [-ma, v]).sort((a, b) => a[0] - b[0]);       // so that x increases with time
// background global mean surface temperature (°C), without the short episodes attached to events below
const TEMP = rev([[4540, 1800], [4500, 1000], [4420, 200], [4400, 90], [4000, 55], [3500, 38], [3000, 30], [2500, 24], [2000, 22], [1000, 21], [750, 19], [600, 18], [540, 22],
  [500, 28], [485, 30], [460, 25], [420, 26], [400, 27], [375, 26], [360, 22], [340, 18], [300, 13], [280, 15], [260, 20], [245, 27], [235, 26], [200, 26], [180, 25], [150, 23], [120, 25],
  [94, 30], [80, 27], [66, 23], [60, 24], [52, 29], [45, 26], [35, 22], [33, 19], [25, 20], [16, 22], [14, 20], [10, 18], [5, 17.5], [3.2, 17], [2.6, 15.5], [1, 13.5], [0, 14],
  [-50, 15], [-250, 21], [-400, 20], [-600, 22], [-800, 27], [-1000, 35], [-1300, 47], [-1600, 70], [-2000, 150], [-2800, 190], [-3500, 400], [-7000, 900], [-7590, 1800]]);
const CO2 = rev([[4400, 200000], [4000, 100000], [3500, 50000], [3000, 30000], [2500, 10000], [2000, 5000], [1000, 2000], [720, 900], [600, 3000], [540, 4000], [500, 4200], [440, 3000], [400, 2000],
  [360, 1000], [300, 300], [260, 500], [230, 1500], [200, 1500], [150, 1000], [100, 1000], [66, 600], [50, 1300], [34, 700], [23, 400], [15, 480], [5, 400], [3, 390], [1, 240], [0, 280],
  [-100, 300], [-600, 150], [-900, 50], [-1000, 10], [-2000, 5]]);
const O2 = rev([[4540, 0.0001], [2450, 0.0001], [2400, 0.2], [2200, 1], [2000, 0.3], [1000, 0.4], [800, 0.6], [635, 2], [580, 5], [540, 12], [450, 15], [420, 18], [380, 15], [300, 31], [260, 23],
  [250, 16], [200, 15], [150, 18], [100, 21], [50, 22], [0, 20.95], [-600, 20], [-1000, 15], [-1080, 1], [-1100, 0.001]]);
// animal diversity (marine genera in the fossil record, today = 100), without the extinction dips attached to events
const LIFE = rev([[4540, 0], [600, 0], [575, 1], [540, 6], [520, 20], [470, 36], [440, 40], [400, 38], [370, 40], [300, 34], [260, 38], [200, 42], [150, 50], [100, 64], [66, 78], [30, 92], [0, 100],
  [-100, 100], [-600, 55], [-1000, 8], [-1100, 0.2], [-2800, 0]]);
const DAY = rev([[4500, 5], [4000, 12], [2450, 17], [1400, 18.7], [620, 21.9], [350, 23], [0, 24], [-1000, 28.7], [-7590, 55]]);

// ---- the record of events. ma = millions of years ago. sev = share of species lost. ---------------------
// bio: a step that remakes the air and seas (the oxygen and diversity curves cannot pass it until it happens)
// THE SHAPING (rule 5, from the written canon). When gods are awake, they choose this planet and shape it, and the
// planet stops being the Earth: it is Iveskaal. The record below stays as the data the world runs on (the same
// physics, the same slow geology, life that is mostly Earth-like), but every event is told as Iveskaal's own.
const numWord = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n] || String(n);
const god = (w, id) => { const t = w.U.g.fired['god_' + id]; return t != null && t <= w.t; };
const GN = Object.fromEntries(G.Universe.GODS.map(g => [g[0], g[1]]));
const CONTINENTS = [['Atekaska', 'the Heartland', 'Growth and Life, with Earth and Stone: middling and temperate, in the middle of the map'], ['Drukaska', 'the still country', 'Death and Endings'], ['Thakaska', 'the Emberlands', 'Fire and Forge, with Earth and Stone: mountains and rich veins'], ['Dromkaska', 'the Stormreach', 'Sky and Weather, with Sea and Water: island chains'], ['Alkaska', 'the White Reach', 'Light and Sun: bright plains and deserts'], ['Ivenataska', 'the Cradle', 'Souls and Making'], ['Telkaska', 'the Greatwood', 'wild Growth and Life: vast forests']];
// odd places a feud between two gods can leave (two are left each cycle; which two is for the dice)
const FEUDS = [['fire', 'sea', 'a coast where the sea boils against black glass'], ['sky', 'earth', 'a plateau of standing stones that no wind has ever worn'], ['light', 'death', 'a valley where the sun never quite sets and nothing rots'], ['growth', 'fire', 'a forest that grows in warm ash and burns once every hundred years'], ['sea', 'light', 'a salt lake too bright to look at by day'], ['time', 'sky', 'a strait where the same storm comes back on the same day every year'], ['earth', 'growth', 'a range of hills that is one living root, hard as rock']];
const IVE = {
 "moon": "Another young world strikes the one the gods have chosen. The debris gathers into two moons: one large and steady, one small and quick. People will one day call them Maaren, the Lantern, and Tiski, the Pip. The gods leave them as they are",
 "crust": "The magma ocean has cooled and the first crust has formed",
 "oceans": "Water is already gathering on the new crust: the first seas",
 "lhb": "A heavy rain of asteroids batters the world and its two moons",
 "life": "Life power, lying thin in the sea, sparks the first living things. No god made them",
 "kenorland": "The lands gather into a first great continent",
 "huronian": "Oxygen destroys the methane that kept the young world warm. It freezes, perhaps to the equator, on and off for 200 million years",
 "vredefort": "An asteroid 10–15 km across strikes the world",
 "columbia": "The lands join again into one great continent",
 "rodinia": "The lands gather once more into a single great continent",
 "sex": "The first many-celled living thing that reproduces sexually: a red seaweed",
 "rodiniabreak": "The great continent breaks apart. Fresh rock weathering in the warm belt pulls carbon dioxide out of the air",
 "sturtian": "The world freezes over: ice reaches the warm belt, and it stays frozen for 57 million years",
 "marinoan": "A second great freezing, ended after about 10 million years by volcanic carbon dioxide",
 "ediacaran": "The first large living things: soft-bodied creatures on the sea floor",
 "gondwana": "The southern lands join into one",
 "cambrian": "Within about 20 million years most kinds of animal body appear, with eyes, shells, legs and jaws",
 "lome": "A mass extinction: the southern land sits over the pole, ice sheets grow, sea level falls. About 85% of sea species die",
 "visitor": "A lone traveller from another world lands on Iveskaal. It has crossed the stars to study the only world in the cosmos that has gods. The gods notice it, and it is gone before they act. It leaves buildings behind it, and in them markings no one will ever read: its notes on the gods",
 "tetrapods": "Fish with limbs crawl onto land: the ancestors of every four-limbed beast",
 "devonian": "A mass extinction: the seas lose their oxygen, perhaps as the new forests flood them with nutrients, while great eruptions burn in the north. About 75% of species die",
 "pangaea": "All the lands collide into one",
 "siberian": "Eruptions cover a land the size of a small continent in lava and burn through coal beds. Carbon dioxide soars, the seas turn acid and lose their oxygen. The Great Dying: about 90% of species are lost, the worst the world will know",
 "dinosaurs": "The first of the great reptiles",
 "camp": "The one great land begins to split, and the rift pours out lava. A mass extinction kills about 76% of species",
 "dinosrule": "Their rivals gone, the great reptiles become the dominant land animals",
 "pangaeabreak": "The one great land breaks up, and new seas open between the pieces",
 "birds": "Feathered reptiles take to the air: the first birds",
 "oae2": "Undersea eruptions and the hottest climate of the last 300 million years leave the seas short of oxygen",
 "deccan": "Vast eruptions bury a whole land in lava, stressing the climate",
 "chicxulub": "An asteroid about 12 km across strikes the world. Fires, darkness and cold follow. About 76% of species die, among them every great reptile except the birds",
 "dinosgone": "With the great reptiles gone, mammals spread into every way of life, from bats to whales",
 "petm": "A burst of carbon, probably from undersea volcanoes, warms the world by about 5 °C in a few thousand years",
 "himalaya": "Two lands collide and a great mountain range begins to rise. Weathering of the new mountains slowly cools the world",
 "drake": "The southern polar land is cut off by a cold circling current, and its ice sheet forms. The warm greenhouse world is over",
 "grasslands": "As the world cools and dries, grasslands spread and forests shrink",
 "hominins": "The human line parts from the line of its nearest ape kin. Its members walk upright",
 "tools": "The oldest stone tools",
 "panama": "A land bridge rises between two of the continents, redirecting the ocean currents",
 "homo": "The first early humans",
 "iceages": "The ice ages begin: ice sheets advance and retreat over the northern lands, paced by wobbles in the world's orbit",
 "erectus": "A taller, bigger-brained kind of human, the first to leave the land where it arose and, in time, to control fire",
 "sapiens": "Humans: the first people of the kind that lives today",
 "toba": "A super-eruption, the largest of the last two million years"
};
const REC = [
  // THE SHAPING (rule 5). Each step needs its god to be awake; with no gods the planet is left as the Earth was.
  { id: 'chosen', ma: 4539.9, kind: 'caused', cond: w => G.Universe.godsAt(w.U, w.t) > 0, icon: '🌐', big: true, text: `The primordial gods agree on one world to shape: this one, newly gathered and still molten. It has formed around a great knot of mana, and mana is far lighter than iron, so it is about twice as wide as a world of its weight should be: four times the ground, and things weigh much the same. From now on the gods are bound to it and cannot leave. They will shape the world and nothing else; its sun and its moons are left as they are`, src: 'the written canon; the cause of its size is the simulation\'s own', fx: (w, t) => { w.chosen = true; w.size = 2; w.harsh = 1.3; for (const d of w.g.defs) if (IVE[d.id]) d.text = IVE[d.id]; } },
  { id: 'shape_earth', ma: 4402, kind: 'caused', after: 'crust', needs: ['chosen'], cond: w => god(w, 'earth'), icon: '⛰️', big: true, text: 'Earth and Stone shapes first, and the others will build on its work. It raises the first land out of the cooling crust and sets the roots of mountains. The world has its name from this: Iveskaal, the first stone', src: 'the written canon', fx: w => { w.name = 'Iveskaal'; w.shaped.push('Earth and stone'); } },
  { id: 'shape_sea', ma: 4398, kind: 'caused', after: 'oceans', needs: ['shape_earth'], cond: w => god(w, 'sea'), icon: '🌊', text: 'Sea and Water gathers the first rain into the basins that Earth and Stone left low: great seas, divided by land', src: 'the written canon', fx: w => { w.shaped.push('Sea and water'); } },
  { id: 'shape_sky', ma: 4395, kind: 'caused', after: 'oceans', needs: ['shape_earth'], cond: w => god(w, 'sky'), icon: '🌩️', text: 'Sky and Weather sets the winds turning and the rain falling back on the land. From now on the weather runs by itself, though the god can still lean on it. It will be harsher here than a gentler world would know: deadlier cold, heat and storms', src: 'the written canon', fx: w => { w.shaped.push('Sky and weather'); } },
  { id: 'shape_time', ma: 4390, kind: 'caused', after: 'moon', needs: ['shape_earth'], cond: w => god(w, 'time'), icon: '⏳', text: 'Time and Order sets the turning of things in order: the day, the year, and the months counted by the two moons. It wants everything that is made to last', src: 'the written canon', fx: w => { w.shaped.push('Time and order'); } },
  { id: 'shape_growth', ma: 3690, kind: 'caused', after: 'life', needs: ['shape_earth'], cond: w => god(w, 'growth'), icon: '🌿', text: 'Growth and Life finds the living things that life power sparked, and begins to tend them. It did not make them', src: 'the written canon', fx: w => { w.shaped.push('Growth and life'); } },
  { id: 'shape_death', ma: 3680, kind: 'caused', after: 'life', needs: ['shape_earth'], cond: w => god(w, 'death'), icon: '🕳️', text: 'Death and Endings gives every living thing an end, so that there is room for the next, and shapes the still, quiet country where things come to rest. It says that everything must end. Time and Order does not agree', src: 'the written canon', fx: w => { w.shaped.push('Death and endings'); } },
  { id: 'shape_souls', ma: 3600, kind: 'caused', after: 'shape_growth', cond: w => god(w, 'souls'), icon: '🕯️', text: 'Souls and Making shapes sheltered valleys and river plains: a land made for making things in. There is nobody yet to live there', src: 'the written canon', fx: w => { w.shaped.push('Souls and making'); } },
  { id: 'shape_fire', ma: 2990, kind: 'caused', after: 'plates', needs: ['shape_earth'], cond: w => god(w, 'fire'), icon: '🔥', text: 'Fire and Forge works along the seams where crust is made and destroyed: chains of volcanoes, mountains with metal in their roots, and the richest veins. The volcanoes themselves stay natural', src: 'the written canon', fx: w => { w.shaped.push('Fire and forge'); } },
  { id: 'shape_light', ma: 2980, kind: 'caused', after: 'plates', needs: ['shape_sky'], cond: w => god(w, 'light'), icon: '☀️', text: 'Light and Sun clears the sky over the wide dry lands: bright plains and deserts under a hard sun', src: 'the written canon', fx: w => { w.shaped.push('Light and sun'); } },
  // THE THREE LAYERS (rule 7). The below forms by itself; the gods build Ammaruun; where two layers press close, thin spots open.
  { id: 'below', ma: 4300, kind: 'caused', after: 'leylines', icon: '🌌', big: true, text: 'Under the world, where the mana of the core has pooled since the crust closed over it, a second place has formed by itself: a plane beneath the mortal world, though not a place underground. Nobody made it. It is beautiful, and wild', src: 'the written canon; that the pooled mana is its cause is the simulation\'s own', fx: w => { w.below = true; } },
  { id: 'spirits', ma: 3695, kind: 'caused', after: 'life', needs: ['below'], icon: '🫧', text: 'Life power makes living things wherever it lies. In the below there is mana and no matter, so what comes alive there has no body: the formless spirits', src: 'the written canon', fx: w => { w.spirits = true; } },
  { id: 'ammaruun', ma: 2950, kind: 'caused', after: 'shape_light', needs: ['shape_sky'], icon: '🏛️', big: true, text: 'The gods build a heaven for themselves: Ammaruun, another plane, lying over the sky. It has vast halls and courts, and each god has a realm of its own there. They make servants for it: made things with no souls and no will, perfectly obedient', src: 'the written canon', fx: w => { w.ammaruun = true; } },
  { id: 'thin', ma: 2940, kind: 'caused', after: 'ammaruun', needs: ['below'], icon: '🌫️', big: true, text: 'Three layers now lie one over another: Ammaruun above, the mortal world, and the below. Where two of them press close a thin spot opens for a while, and then closes. None stays in one place. Near one the weather turns strange, and under a thin spot to Ammaruun there is a light with no source', src: 'the written canon', fx: w => { w.layers = true; } },
  // THE WAR IN HEAVEN (rule 10). A finished world raises the question the two opposites cannot share: is it to last?
  { id: 'war', ma: 30, kind: 'caused', after: 'finished', needs: ['ammaruun', 'shape_death', 'shape_time'], icon: '⚔️', big: true, text: w => { const n = G.Universe.godsAt(w.U, w.t) - 2; w.sides = n + 1; return `The world is finished, and now it has to be settled whether it is to last. Time and Order says that everything made should last for ever. Death and Endings says that everything must end. They are opposites, and neither can give way. The other ${numWord(n)} gods side with Time and Order: ${numWord(n + 1)} against one. The war in heaven begins`; }, src: 'the written canon' },
  { id: 'struck', ma: 29.9, kind: 'caused', after: 'war', icon: '☄️', big: true, text: 'A weapon thrown by one of the gods comes down out of Ammaruun and strikes the mortal world. Where it lands the ground is simply gone: a crater so wide that the sea pours in and fills it. It will be called Kudunaska, the Struck Sea. Mountains are thrown up around it and the land is split by rifts. Dust hides the sun for years, and about a tenth of all living kinds die', src: 'the written canon', fx: (w, t) => { w.struck = true; w.episode(t, { dT: -3, dur: 0.2, name: 'the winter after the blow', fade: true }); w.strike(t, { sev: 0.09, name: 'the war in heaven' }); } },
  { id: 'castdown', ma: 29.8, kind: 'caused', after: 'struck', icon: '🕳️', big: true, text: 'Death and Endings is beaten. The others cast it down out of Ammaruun, through the mortal world and into the below, and its fall tears a pit through Drukaska, the still country it shaped itself. It is chained in the below. Around the pit the veins run dry and the land goes grey: from now on this continent is the Deadland. The layers stay bruised there, and thin spots open more often. On the old battlefields too, where much died at once, the land runs dry', src: 'the written canon', fx: w => { w.pit = true; w.deathChained = true; } },
  { id: 'wilddeath', ma: 29.75, kind: 'caused', after: 'castdown', icon: '💀', big: true, text: 'Death and Endings is in chains, and no god rules death any more. The domain goes wild. From now on dying is uneven: some creatures die of almost nothing and some linger long past their time. And sometimes a dead beast gets up again. It happens most in the Deadland, but it can happen anywhere', src: 'the written canon', fx: w => { w.wildDeath = true; } },
  { id: 'throne', ma: 29.7, kind: 'caused', after: 'castdown', icon: '👑', big: true, text: w => `Time and Order takes the Throne of Ammaruun. It is cold order: not cruel, only indifferent. Everything must hold, whoever suffers for it. The other ${numWord((w.sides || 8) - 1)} take seats below it. There are five great seas now, and two scars side by side: the Struck Sea, and across it the Deadland and its pit`, src: 'the written canon', fx: w => { w.throne = 'Time and Order'; } },
  // THE HUNGER (rule 12). One drop of the dark sea finds this world. It sinks to the lowest place there is and rots it by contact.
  { id: 'hunger', ma: 2500, kind: 'caused', after: 'spirits', cond: w => G.Universe.drops(w.U, w.t) >= 1, icon: '⚫', big: true, text: 'A drop of the dark sea, come in through a thin place in the skin of the cosmos, falls on this world. It is hunger and nothing else. It passes through the mortal layer without a mark and comes to rest in the lowest place there is: the bottom of the below, where it lies like a still black lake. The gods do not notice. What it touches, rots', src: 'the written canon', fx: w => { w.rot = ROT.SEED; } },
  { id: 'rot1', ma: 1950, open: true, after: 'hunger', icon: '🥀', text: 'Around the black lake a hundredth of the below is dead: grey trees, black water. The rot spreads only by touch, from each dead thing to the living thing beside it', src: 'the written canon' },
  { id: 'flee', ma: 1400, open: true, after: 'rot1', icon: '🫧', big: true, text: 'Half the below has rotted, and the formless spirits who lived there will not stay. They flee upward through the thin spots into the mortal world. Some bind themselves to a place: a spring, a wood, a hill. Others wander. They will be here when people come, and people will call them the folk spirits', src: 'the written canon', fx: w => { w.folk = true; } },
  { id: 'uldaska', ma: 850, open: true, after: 'flee', icon: '🌑', big: true, text: 'Nothing is left of the beautiful below. It is dead forest and black rivers from end to end, with the lake at its deepest point. This is Uldaska. It presses on the world above it, and what comes through a thin spot from below now is rot', src: 'the written canon', fx: w => { w.uldaska = true; const d = w.g.by.castdown; d.text = d.text.replace('and into the below', 'and into Uldaska').replace('It is chained in the below.', 'It is chained there, near the black lake.'); } },
  // SOULS (rule 13). The victors make them, for worship and the power that comes of it.
  { id: 'soulsmade', ma: 29.6, kind: 'caused', after: 'throne', needs: ['shape_souls'], icon: '🕯️', big: true, text: 'The victors want worship, and the power that comes of it. Souls and Making makes the first souls: lesser ones for the beasts now, and full ones for whatever minds may wake later. A soul is born with a body. When the body dies the soul goes down a river that forks by its weight: whom it worshipped, how it died, what it did. Then it is born again, remembering nothing. The gods have none themselves. But death is wild, and the river misfires: some souls skip it and their bodies get up again, and some miss it altogether and drift out to the dark sea, where they are lost for good', src: 'the written canon', fx: w => { w.soulsMade = true; } },
  { id: 'feud', ma: 2900, kind: 'caused', after: 'shape_light', needs: ['shape_fire', 'shape_sea', 'shape_growth'], icon: '⚔️', text: w => { const ok = FEUDS.filter(f => god(w, f[0]) && god(w, f[1])), a = Math.floor(w.dice.u('feud', 0) * ok.length), b = (a + 1 + Math.floor(w.dice.u('feud', 1) * (ok.length - 1))) % ok.length; w.odd = ok.length > 1 ? [ok[a], ok[b]] : ok; return 'The gods quarrel as they work. The feuds are small, but they leave odd places behind: ' + w.odd.map(f => `${f[2]} (${GN[f[0]]} against ${GN[f[1]]})`).join('; and '); }, src: 'the written canon; the places are the simulation\'s own' },
  { id: 'finished', ma: 33, kind: 'caused', after: 'drake', needs: ['shape_earth', 'shape_sea', 'shape_sky', 'shape_time', 'shape_growth', 'shape_death', 'shape_souls', 'shape_fire', 'shape_light'], icon: '🗺️', big: true, text: 'The world is finished: nowhere is left unshaped. Geology did the work, slowly, with the gods guiding it. There are seven continents, and each feels the god who shaped most of it: ' + CONTINENTS.map(c => `${c[0]}, ${c[1]} (${c[2]})`).join('; ') + '. Four great seas divide them: the Deep, the Storm Sea, the Gold Sea and the Cold Sea. Only the poles are bare ice. The land will go on drifting, a little, as land does', src: 'the written canon', fx: w => { w.finished = true; } },

  { id: 'moon', ma: 4510, kind: 'caused', icon: '🌕', big: true, text: 'A Mars-sized world (Theia) strikes the young Earth. The debris gathers into the Moon', src: 'Canup & Asphaug 2001; Hf–W dating' },
  { id: 'crust', ma: 4404, kind: 'caused', after: 'moon', icon: '🪨', text: 'The magma ocean has cooled and the first crust has formed (the oldest known mineral grains, zircons from Jack Hills, date from now)' },
  { id: 'leylines', ma: 4403, kind: 'caused', after: 'crust', cond: w => w.core > 0, icon: '✨', big: true, text: 'As the crust hardens over a core of condensed mana, the mana finds its ways up through the rock: the veins. They run underground, along the seams where the crust is thin and broken. Where one reaches the surface there are glowing springs and lush ground. Mana begins to seep, slowly, into the world', src: 'the written canon' },
  { id: 'crystal', ma: 4220, open: true, after: 'leylines', icon: '💎', big: true, text: 'Where the veins have run longest, mana has been hardening in the rock: the first seams of crystal. Mana that has hardened no longer flows, so as the crystal grows, the veins slowly thin', src: 'the written canon; that hardening is what thins the veins is the simulation\'s own' },
  { id: 'oceans', ma: 4400, kind: 'caused', after: 'crust', cond: w => w.T < 100, icon: '🌊', big: true, text: 'The same zircons show there was already liquid water: the first oceans' },
  { id: 'lhb', ma: 3900, kind: 'caused', after: 'moon', icon: '☄️', text: 'A heavy rain of asteroids batters the Earth and Moon (the "Late Heavy Bombardment"; how sharp a spike it was is still debated)' },
  { id: 'life', ma: 3700, kind: 'caused', after: 'oceans', needs: ['lhb'], cond: w => w.T < 90 && w.U.life > 0, icon: '🦠', big: true, bio: true, text: 'Life power, lying thin in the sea, sparks the first living things. Life: the oldest widely accepted traces of living cells (Isua, Greenland). Life may be older; the rocks that could show it are gone' },
  { id: 'photo', ma: 3400, kind: 'caused', after: 'life', icon: '🌱', text: 'Microbes are living on sunlight (photosynthesis without oxygen); the first reefs of microbial mats, stromatolites' },
  { id: 'plates', ma: 3000, kind: 'caused', after: 'crust', icon: '🧩', text: 'Plate tectonics is running: crust is made at ridges and destroyed at trenches, and continents begin to grow (the timing is debated)' },
  { id: 'cyano', ma: 2900, kind: 'caused', after: 'photo', icon: '🫧', bio: true, text: 'Cyanobacteria begin splitting water and releasing oxygen as waste' },
  { id: 'kenorland', ma: 2720, kind: 'caused', after: 'plates', icon: '🗺️', text: 'The continents gather into an early supercontinent (Kenorland)' },
  { id: 'goe', ma: 2430, kind: 'caused', after: 'cyano', icon: '💨', big: true, bio: true, text: 'The Great Oxidation: the rocks and seas can absorb no more oxygen, and it begins to build up in the air for the first time' },
  { id: 'huronian', ma: 2420, kind: 'caused', after: 'goe', icon: '❄️', big: true, text: 'Oxygen destroys the methane that kept the young Earth warm. The planet freezes, perhaps to the equator, on and off for 200 million years (the Huronian glaciations)', fx: (w, t) => w.episode(t, { dT: -32, dur: 190, name: 'Huronian' }) },
  { id: 'vredefort', ma: 2023, kind: 'chance', name: 'Vredefort impact', icon: '☄️', text: 'An asteroid 10–15 km across strikes what is now South Africa: Vredefort, the largest impact structure known on Earth', fx: (w, t) => w.strike(t, { sev: 0.3, name: 'the Vredefort impact', real: true }) },
  { id: 'columbia', ma: 1800, kind: 'caused', after: 'kenorland', icon: '🗺️', text: 'The continents join again as the supercontinent Columbia (Nuna)' },
  { id: 'eukaryotes', ma: 1650, kind: 'caused', after: 'goe', cond: w => w.O2 > 0.1, icon: '🧫', big: true, bio: true, text: 'Complex cells with a nucleus (eukaryotes): the oldest accepted fossils. One cell living inside another became the mitochondrion' },
  { id: 'rodinia', ma: 1100, kind: 'caused', after: 'columbia', icon: '🗺️', text: 'The supercontinent Rodinia assembles' },
  { id: 'sex', ma: 1047, kind: 'caused', after: 'eukaryotes', icon: '🧬', text: 'The first known many-celled organism that reproduced sexually: a red alga (Bangiomorpha)' },
  { id: 'rodiniabreak', ma: 750, kind: 'caused', after: 'rodinia', icon: '🌋', text: 'Rodinia breaks apart. Fresh rock weathering in the tropics pulls carbon dioxide out of the air' },
  { id: 'sturtian', ma: 717, kind: 'chance', name: 'Sturtian snowball', needs: ['rodiniabreak'], icon: '🧊', big: true, text: 'Snowball Earth: ice reaches the tropics and the planet stays frozen for 57 million years (the Sturtian glaciation)', fx: (w, t) => w.episode(t, { dT: -40, dur: 57, name: 'Sturtian', after: 12 }) },
  { id: 'marinoan', ma: 645, kind: 'chance', name: 'Marinoan snowball', needs: ['rodiniabreak'], icon: '🧊', text: 'A second Snowball Earth (the Marinoan glaciation), ended after about 10 million years by volcanic carbon dioxide', fx: (w, t) => w.episode(t, { dT: -40, dur: 10, name: 'Marinoan', after: 12 }) },
  { id: 'noe', ma: 630, kind: 'caused', after: 'rodiniabreak', needs: ['eukaryotes'], icon: '💨', bio: true, text: 'Oxygen rises again, toward levels that large animals need' },
  { id: 'ediacaran', ma: 575, kind: 'caused', after: 'noe', cond: w => w.O2 > 1, icon: '🪼', bio: true, text: 'The first large living things: soft-bodied Ediacaran organisms on the sea floor' },
  { id: 'gondwana', ma: 550, kind: 'caused', after: 'rodiniabreak', icon: '🗺️', text: 'The southern continents join into Gondwana' },
  { id: 'cambrian', ma: 538.8, kind: 'caused', after: 'ediacaran', cond: w => w.O2 > 5, icon: '🦐', big: true, bio: true, text: 'The Cambrian explosion: within about 20 million years most kinds of animal body appear, with eyes, shells, legs and jaws' },
  { id: 'vertebrates', ma: 518, kind: 'caused', after: 'cambrian', icon: '🐟', text: 'The first animals with backbones: small jawless fish' },
  { id: 'landplants', ma: 470, kind: 'caused', after: 'cambrian', cond: w => w.O2 > 8, icon: '🌿', big: true, bio: true, text: 'Plants colonise the land (an ozone layer now shields it from ultraviolet light)' },
  { id: 'lome', ma: 445, kind: 'chance', name: 'Late Ordovician extinction', needs: ['landplants'], icon: '💀', big: true, text: 'The Late Ordovician mass extinction: Gondwana sits over the south pole, ice sheets grow, sea level falls. About 85% of marine species die', fx: (w, t) => { w.episode(t, { dT: -7, dur: 1.5, name: 'Hirnantian' }); w.strike(t, { sev: 0.85, name: 'the Late Ordovician glaciation', real: true }); } },
  { id: 'jaws', ma: 425, kind: 'caused', after: 'vertebrates', icon: '🦈', text: 'Fish with jaws spread through the seas' },
  { id: 'forests', ma: 385, kind: 'caused', after: 'landplants', icon: '🌳', bio: true, text: 'The first forests. Roots break rock into soil, and weathering begins to draw down carbon dioxide' },
  { id: 'visitor', ma: 300, kind: 'caused', after: 'beasts', cond: w => G.Universe.others(w.U, w.t).farers >= 1 && G.Universe.godsAt(w.U, w.t) > 0, name: 'The Visitor', icon: '🛸', big: true, text: 'A lone traveller from another world lands on the Earth. It has crossed the stars to study the only world in the cosmos that has gods. The gods notice it, and it is gone before they act. It leaves buildings behind it, and in them markings no one will ever read: its notes on the gods', src: 'the written canon' },
  { id: 'strange1', ma: 536, open: true, after: 'cambrian', icon: '🧬', big: true, text: w => `Near the veins, where mana seeps into water and soil, one line of animals has changed faster than its kin and become something the rest of the world has no match for: ${ODD[Math.floor(w.dice.u('odd', 0) * ODD.length)]}. Away from the veins, life goes on at its own slow pace`, src: 'the written canon; the creature is the simulation\'s own' },
  { id: 'strange100', ma: 525, open: true, after: 'strange1', icon: '🧬', text: w => `A hundred strange lines now live along the veins, among them ${ODD[(Math.floor(w.dice.u('odd', 0) * ODD.length) + 1 + Math.floor(w.dice.u('odd', 1) * (ODD.length - 1))) % ODD.length]}. Everywhere else the beasts are the familiar kinds`, src: 'the written canon; the creature is the simulation\'s own' },
  { id: 'beasts', ma: 400, kind: 'caused', after: 'jaws', cond: w => w.core > 0, icon: '🐉', big: true, text: 'Some animals live on the veins: they drink at the glowing springs and swallow crystal with their food. Over the generations the core that every living thing carries grows strong in them, strong enough to use. These are the first cored beasts. Some become cunning; some only become stronger', src: 'the written canon', fx: w => { w.titans = TITAN.SEED; } },
  { id: 'titans', ma: 380, open: true, after: 'beasts', icon: '🦣', big: true, text: w => `One line of cored beasts has fed on the richest veins for ${Math.round((w.t - w.g.fired.beasts) / MY)} million years and grown past any natural size: the titans. Nothing hunts them. Every other beast gives way. The age of titans begins`, src: 'the written canon' },
  { id: 'titansfall', ma: 120, open: true, after: 'titans', icon: '🦴', big: true, text: w => `The veins carry ${Math.round(w.vein / w.core * 100)}% of their first flow, and the titans have eaten much of the difference themselves. A giant needs more mana than the land now gives. No one strikes them down: they starve, each generation smaller and fewer than the last. The age of titans is over, ${Math.round((w.t - w.g.fired.titans) / MY)} million years after it began`, src: 'the written canon' },
  { id: 'titansdeep', ma: 60, open: true, after: 'titansfall', icon: '🌊', big: true, text: 'The last titans have gone down into the deepest trenches of the sea, where the crust is thinnest and the veins still run rich. A few will outlast everything else of their kind: old, wary, and cunning without being people', src: 'the written canon', fx: w => { w.titansLeft = true; } },
  { id: 'tetrapods', ma: 375, kind: 'caused', after: 'jaws', needs: ['landplants'], icon: '🦎', big: true, text: 'Fish with limbs (Tiktaalik and its kin) crawl onto land: the ancestors of all amphibians, reptiles, birds and mammals' },
  { id: 'devonian', ma: 372, kind: 'chance', name: 'Late Devonian extinction', needs: ['forests'], icon: '💀', big: true, text: 'The Late Devonian mass extinction: the seas lose their oxygen, perhaps as the new forests flood them with nutrients, with great eruptions in Siberia. About 75% of species die', fx: (w, t) => w.strike(t, { sev: 0.75, name: 'the Late Devonian crisis', real: true }) },
  { id: 'pangaea', ma: 335, kind: 'caused', after: 'gondwana', icon: '🗺️', big: true, text: 'All the continents collide into one: Pangaea' },
  { id: 'amniotes', ma: 312, kind: 'caused', after: 'tetrapods', icon: '🥚', text: 'Animals that lay eggs with shells (amniotes) free themselves from the water. Coal forests bury carbon; oxygen reaches 30% and ice covers the south' },
  { id: 'siberian', ma: 251.9, kind: 'chance', name: 'Siberian Traps', needs: ['amniotes'], icon: '🌋', big: true, text: 'The Siberian Traps: eruptions cover an area the size of Europe in lava and burn through coal beds. Carbon dioxide soars, the seas turn acid and lose their oxygen. The Great Dying: about 90% of species are lost, the worst extinction on record', fx: (w, t) => { w.episode(t, { dT: 9, dur: 5, name: 'end-Permian hothouse', fade: true, co2: 6 }); w.strike(t, { sev: 0.9, name: 'the Siberian Traps eruptions', real: true }); } },
  { id: 'greatdying', open: true, ma: 251.9, icon: '🦴', text: 'With most of the old animals gone, the survivors inherit an empty world' },
  { id: 'dinosaurs', ma: 233, kind: 'caused', after: 'greatdying', icon: '🦕', big: true, text: 'The first dinosaurs' },
  { id: 'mammals', ma: 225, kind: 'caused', after: 'greatdying', icon: '🐁', text: 'The first mammals: small, furred, mostly active at night' },
  { id: 'camp', ma: 201.4, kind: 'chance', name: 'Central Atlantic eruptions', needs: ['pangaea'], icon: '🌋', big: true, text: 'Pangaea begins to split and the rift pours out lava (the Central Atlantic Magmatic Province). The end-Triassic mass extinction kills about 76% of species', fx: (w, t) => { w.episode(t, { dT: 4, dur: 1, name: 'end-Triassic warming', fade: true, co2: 2.5 }); w.strike(t, { sev: 0.76, name: 'the Central Atlantic eruptions', real: true }); } },
  { id: 'dinosrule', open: true, ma: 201.4, icon: '🦖', big: true, text: 'Their rivals gone, the dinosaurs become the dominant land animals' },
  { id: 'pangaeabreak', ma: 175, kind: 'caused', after: 'pangaea', icon: '🌊', text: 'Pangaea breaks up and the Atlantic Ocean begins to open' },
  { id: 'birds', ma: 150, kind: 'caused', after: 'dinosrule', icon: '🪶', text: 'Feathered dinosaurs take to the air: the first birds (Archaeopteryx)' },
  { id: 'flowers', ma: 130, kind: 'caused', after: 'forests', icon: '🌸', text: 'Flowering plants appear and, with their pollinators, spread over the land' },
  { id: 'oae2', ma: 94, kind: 'chance', name: 'Caribbean eruptions', icon: '🌋', text: 'Undersea eruptions in the Caribbean and the hottest climate of the last 300 million years leave the oceans short of oxygen (Oceanic Anoxic Event 2)', fx: (w, t) => w.strike(t, { sev: 0.2, name: 'an ocean anoxic event', real: true }) },
  { id: 'deccan', ma: 66.3, kind: 'chance', name: 'Deccan Traps', icon: '🌋', text: 'The Deccan Traps erupt across India, stressing the climate', fx: (w, t) => w.strike(t, { sev: 0.15, name: 'the Deccan eruptions', real: true }) },
  { id: 'chicxulub', ma: 66.04, kind: 'chance', name: 'Chicxulub impact', icon: '☄️', big: true, text: 'An asteroid about 12 km across strikes the Yucatán (Chicxulub). Fires, darkness and cold follow. About 76% of species die, among them every dinosaur except the birds', fx: (w, t) => { w.episode(t, { dT: 3, dur: 0.5, name: 'post-impact warming', fade: true }); w.strike(t, { sev: 0.76, km: 12, name: 'the Chicxulub impact', real: true }); } },
  { id: 'dinosgone', open: true, ma: 66.04, icon: '🐿️', big: true, text: 'With the great dinosaurs gone, mammals spread into every way of life, from bats to whales' },
  { id: 'primates', ma: 56, kind: 'caused', after: 'dinosgone', line: true, icon: '🐒', text: 'The first true primates: grasping hands, forward-facing eyes' },
  { id: 'petm', ma: 56, kind: 'chance', name: 'PETM', icon: '🔥', text: 'A burst of carbon, probably from North Atlantic volcanism, warms the world by about 5 °C in a few thousand years (the Paleocene–Eocene Thermal Maximum)', fx: (w, t) => { w.episode(t, { dT: 5, dur: 0.2, name: 'PETM', fade: true, co2: 2 }); w.strike(t, { sev: 0.08, name: 'the PETM', real: true }); } },
  { id: 'himalaya', ma: 50, kind: 'caused', after: 'pangaeabreak', icon: '🏔️', text: 'India collides with Asia and the Himalaya begin to rise. Weathering of the new mountains slowly cools the planet' },
  { id: 'drake', ma: 34, kind: 'caused', after: 'pangaeabreak', icon: '🧊', big: true, text: 'Antarctica is cut off by a cold circling ocean current, and its ice sheet forms. The warm greenhouse world is over' },
  { id: 'apes', ma: 25, kind: 'caused', after: 'primates', line: true, icon: '🦧', text: 'The first apes' },
  { id: 'grasslands', ma: 8, kind: 'caused', after: 'himalaya', needs: ['drake'], cond: w => w.CO2 < 600, icon: '🌾', text: 'As the world cools and dries, grasslands spread and forests shrink, in East Africa as elsewhere' },
  { id: 'hominins', ma: 7, kind: 'caused', after: 'apes', needs: ['grasslands'], line: true, icon: '🚶', big: true, text: 'The human line parts from the line of the chimpanzees. Its members walk upright' },
  { id: 'tools', ma: 3.3, kind: 'caused', after: 'hominins', line: true, icon: '🪨', text: 'The oldest known stone tools (Lomekwi, Kenya)' },
  { id: 'panama', ma: 2.8, kind: 'caused', after: 'pangaeabreak', icon: '🌎', text: 'North and South America join at Panama, redirecting the ocean currents' },
  { id: 'homo', ma: 2.8, kind: 'caused', after: 'tools', line: true, icon: '🧠', text: 'The first members of our own genus, Homo' },
  { id: 'iceages', ma: 2.58, kind: 'caused', after: 'panama', needs: ['drake'], icon: '❄️', big: true, text: 'The ice ages begin: ice sheets advance and retreat over the northern continents, paced by wobbles in the Earth\'s orbit' },
  { id: 'erectus', ma: 1.9, kind: 'caused', after: 'homo', line: true, icon: '🔥', text: 'Homo erectus: taller, bigger-brained, the first humans to leave Africa and, by about a million years ago, to control fire' },
  { id: 'sapiens', ma: 0.3, kind: 'caused', after: 'erectus', line: true, icon: '🧍', big: true, text: 'Homo sapiens: the oldest known fossils of our own species (Jebel Irhoud, Morocco)', fx: (w, t) => { w.callPeople = t; } },
  { id: 'toba', ma: 0.074, kind: 'chance', name: 'Toba eruption', icon: '🌋', text: 'The Toba super-eruption in Sumatra, the largest eruption of the last two million years', fx: (w, t) => w.hazard(t, { type: 'supervolcano', size: 2, name: 'Toba' }) },
  // the future: no record, only projections
  { id: 'ultima', ma: -250, kind: 'caused', after: 'pangaeabreak', icon: '🗺️', big: true, text: 'The continents have come together again in a new supercontinent. Models find most of its interior too hot and dry for mammals', src: 'projection: Farnsworth et al. 2023', fx: (w, t) => { w.episode(t, { dT: 4, dur: 100, name: 'supercontinent heat', fade: true }); w.strike(t, { sev: 0.4, name: 'the heat of the new supercontinent' }); w.hazard(t, { type: 'heat' }); } },
];
// LIFE POWER makes living things: with none, life never starts; with more, it starts sooner after the oceans form.
// MANA enhances them, but only where it is: near the veins (rule 8, from the written canon). Evolution runs at the
// Earth's own pace. Close to a vein, creatures change half as fast again, come through a catastrophe better, and
// turn out stranger. About a tenth of living things live that close (NEAR), so the push on life as a whole is small:
// 5% faster and 4% hardier with the canon amount of mana in the veins, and less as the veins thin.
// Both follow from how much mana the Earth was built around (k = 1 with the canon amount, 0 with none).
// VEINS AND CRYSTALS (rule 6). Mana rises from the core through veins in the rock. As it moves, a little of it
// hardens into crystal and stays where it is; hardened mana no longer flows. So the veins thin, slowly (to 1/e in
// VEIN_TAU years), and the crystal piles up. Everything mana does to life follows the veins as they are now.
const VEIN_TAU = 9e9;
const CORE0 = 0.5, NEAR = 0.1, evolveOf = k => 1 + NEAR * 0.5 * k, hardyOf = k => Math.max(0.2, 1 - NEAR * 0.4 * k);
// STRANGE LINES: kinds of animal found only along the veins, changed past anything the rest of the world has. With
// the canon amount of mana and life at its richest there are about STRANGE of them; the number follows the veins and
// the richness of life, about 20 million years behind (a line takes that long to arise or die out).
const STRANGE = 400, STRANGE_LAG = 20e6;
// THE BEAST AGES (rule 9). Titans are cored giants. Their numbers (0 to about 1, where 1 is the land full of them)
// grow as any animal's do, up to what the veins can feed: nothing below FLOOR of the canon flow feeds a giant at all,
// and a full land needs FLOOR + SPAN. But they feed on the veins, and what they eat is locked away in bone and
// crystal (EAT, share of canon flow per million years with the land full). So they thin the veins they live on,
// the land can feed fewer, and in the end it can feed none. A great dying kills half as large a share of them as of
// other animals. A few always hold on in the deep trenches (DEEP).
// Once they have been many and are few (under FEW), giants are too thinly spread to find each other, and the rest go quickly.
// THE ROT spreads through the below by touch: slowly while little is dead, fastest when half is (ROT.TAU sets the pace).
const ROT = { SEED: 1e-4, TAU: 120e6 };
const TITAN = { SEED: 0.01, GROW: 1 / 5e6, FLOOR: 0.35, SPAN: 0.25, EAT: 0.0012, DEEP: 0.01, FEW: 0.2 };
const ODD = ['fish that carry their own light through the vein-warmed trenches', 'a grazer with six legs, the middle pair for digging at crystal', 'reef-builders whose shells are half stone and half glass', 'a flier that never lands, feeding on the glow over the springs', 'ferns that grow toward a vein instead of toward the sun', 'a hunter with no eyes that finds its prey by the mana in it', 'worms as long as rivers, threading the warm rock'];
const GEO = new Set(['soulsmade', 'hunger', 'rot1', 'flee', 'uldaska', 'wilddeath', 'war', 'struck', 'castdown', 'throne', 'below', 'spirits', 'ammaruun', 'thin', 'chosen', 'shape_earth', 'shape_sea', 'shape_sky', 'shape_time', 'shape_growth', 'shape_death', 'shape_souls', 'shape_fire', 'shape_light', 'feud', 'finished', 'visitor', 'leylines', 'grasslands', 'moon', 'crust', 'oceans', 'lhb', 'plates', 'kenorland', 'columbia', 'rodinia', 'rodiniabreak', 'gondwana', 'pangaea', 'pangaeabreak', 'himalaya', 'drake', 'panama', 'iceages', 'ultima', 'huronian']);
const MANA_NOTE = 'Life power and mana (your rule): life power, left over from the bang, is what sparks life; gathered thickly in the Earth\'s core it is mana; it rises through veins in the rock, hardening slowly into crystal as it goes, so the veins thin with time; every living thing has a core; near the veins life changes faster and stranger and is hardier, a small push on life as a whole';
const SOURCES = [MANA_NOTE, 'Geological time scale: International Commission on Stratigraphy (2023)', 'Temperature: Judd et al. 2024 (PhanDA); Scotese et al. 2021', 'Carbon dioxide: Foster, Royer & Lunt 2017; CenCO2PIP Consortium 2023', 'Oxygen: Lyons, Reinhard & Planavsky 2014; Berner 2006', 'Diversity and mass extinctions: Sepkoski 2002; Alroy 2008; Stanley 2016', 'Future of the biosphere: Lenton & von Bloh 2001; Ozaki & Reinhard 2021; O\'Malley-James et al. 2013; Farnsworth et al. 2023; Schröder & Smith 2008'];

function create(U, bornT, o) {
  o = o || {};
  const NOW = U.NOW, w = { U, born: bornT, t: bornT, step: 0, NOW, episodes: [], dips: [], hazards: [], history: [], ended: null, alive: false, sterile: false, name: 'the Earth', shaped: [], size: 1, harsh: 1, strange: 0, titans: 0, titanPeak: 0, lifeClock: -4540, dominant: 'none', callPeople: null, dT: 0, co2Mult: 1, lineLost: false };
  // the Earth forms when the Universe says so; if that is not when it really did, the whole record is shifted with it
  w.shift = bornT - (NOW - 4540 * MY);
  const defs = REC.map(d => ({ ...d, t: NOW - d.ma * MY + w.shift }));
  w.g = Graph(w, defs, { name: 'world', prevent: o.prevent, start: bornT, rate: (s, d) => GEO.has(d.id) ? 1 : d.id === 'life' ? s.U.life : s.evolve });
  // the Visitor comes every cycle, but never on quite the same day
  w.rot = 0;
  w.dice = G.Core.Dice(String(o.seed ?? 1), o.sea ? o.sea.cycle : 1, o.sea ? o.sea.drift : 0);
  w.g.delay.visitor = w.dice.n('visitor', 0) * 3 * MY;
  // when the drop finds this world is for the dice, and comes sooner through a thinner skin
  w.g.delay.hunger = (w.dice.n('hunger', 0) * 150 + (U.sea.skin - 0.27) * 600) * MY;
  w.core = Math.min(1, G.Universe.manaGathered(U) * U.life); w.vein = w.core; w.crystal = 0; w.k = Math.round(w.vein / CORE0 * 100) / 100; w.evolve = evolveOf(w.k); w.hardy = hardyOf(w.k);                       // the mana the Earth was built around, set by how much had gathered when it formed
  w.ma = t => (NOW + w.shift - t) / MY;                      // "millions of years ago" on this Earth's own clock
  w.episode = (t, e) => w.episodes.push({ t, ...e });
  w.hazard = (t, h) => w.hazards.push({ t, ...h });
  w.strike = (t, e) => strike(w, t, e);
  if (o.parentDiv) w.g.diverge(Math.max(bornT, o.parentDiv.at), 'the Universe differs: ' + o.parentDiv.cause);
  if (Math.abs(w.shift) > 1) w.g.diverge(bornT, 'the Earth formed at a different time');
  if (o.butterfly != null) w.butterfly = +o.butterfly;
  state(w);
  return w;
}
// a mass-extinction-sized blow, from whatever cause
function strike(w, t, e) {
  const g = w.g, animals = g.fired.cambrian != null;
  // with death wild, a catastrophe kills unevenly: sometimes far more than it should, sometimes less
  if (w.wildDeath) e = { ...e, sev: Math.min(0.95, e.sev * Math.max(0.5, 1 + 0.25 * w.dice.n('uneven', Math.round(t / 1e5)))) };
  if (w.titans > TITAN.DEEP) w.titans = Math.max(TITAN.DEEP, w.titans * (1 - 0.5 * e.sev));
  // Growth and Life tends what lives: where that god has taken up the work, life recovers a fifth sooner
  w.dips.push({ t, sev: (animals ? e.sev : e.sev * 0.2) * w.hardy, rec: (4 + 8 * e.sev) * MY * (g.fired.shape_growth != null ? 0.8 : 1) });
  if (!animals) return;
  // empty worlds are inherited: three times a great dying has changed who rules the land
  if (e.sev >= 0.85 && g.fired.amniotes != null && g.fired.greatdying == null) g.fire('greatdying', t);
  else if (e.sev >= 0.7 && g.fired.dinosaurs != null && g.fired.dinosrule == null) g.fire('dinosrule', t);
  else if (e.sev >= 0.7 && g.fired.dinosrule != null && g.fired.mammals != null && g.fired.dinosgone == null) g.fire('dinosgone', t);
  if (!e.real) {
    // an extinction the real Earth never had sets every later step of life back while the world recovers,
    // and may end the one line that led to people
    const back = e.sev * 12 * MY;
    for (const d of g.defs) if (d.kind === 'caused' && !GEO.has(d.id) && g.fired[d.id] == null && d.after && g.fired[d.after] != null) g.delay[d.id] = (g.delay[d.id] || 0) + back;
    const line = g.defs.filter(d => d.line && g.fired[d.id] == null && !g.gone[d.id])[0];
    const started = g.fired.primates != null;
    if (started && line && e.sev >= 0.75) { g.drop(line.id, 'the line that led to it died out'); w.lineLost = true; g.note(t, '🥀', `Among the dead in ${e.name} is the line of primates that, on the real Earth, led to people`, { kind: 'caused', big: true }); }
    if (w.onStrike) w.onStrike(t, e);
  }
}
// the state of the planet at its current time
function state(w) {
  const g = w.g, ma = w.ma(w.t), x = -ma;
  w.L = G.Universe.sunLAt(w.U, w.t) || 0.7;
  const Lreal = G.Universe.sunAt(Math.max(0, (4567 - ma) * MY)).L;
  let T = interp(TEMP, x) + 80 * (w.L / Lreal - 1) + w.dT + (w.userDT || 0), co2 = interp(CO2, x, true) * w.co2Mult;
  for (const e of w.episodes) {
    const dt = (w.t - e.t) / MY; if (dt < 0) continue;
    if (e.fade) { T += e.dT * Math.exp(-dt / e.dur); if (e.co2) co2 *= 1 + (e.co2 - 1) * Math.exp(-dt / e.dur); }
    else if (dt < e.dur) T += e.dT; else if (e.after && dt < e.dur + 3) T += e.after;      // the hothouse after a snowball
  }
  // the air and the diversity of life follow life's own clock: they cannot run ahead of the steps that made them
  const bx = Math.min(x, w.lifeClock);
  let o2 = interp(O2, bx, true), life = interp(LIFE, bx);
  for (const d of w.dips) life *= dip(w.t - d.t, d.sev, 2e5, d.rec);
  if (w.sterile) { life = 0; }
  if (g.fired.life == null) life = 0;
  w.mana = g.fired.leylines != null ? Math.min(1, w.vein * 0.5 + 0.75 * Math.min(1, w.vein / CORE0) * life / 100) : 0;   // mana at the surface: what seeps from the core, plus what life has drawn to itself
  // how hard each neighbouring layer presses on the mortal world (0 to 1): the below with the mana still moving in the
  // veins, Ammaruun with the number of gods who live there. Once the below rots, Uldaska presses up as well
  w.thinDown = w.below ? Math.min(1, w.vein / CORE0 + 0.3 * w.rot) : 0; w.thinUp = w.ammaruun ? (G.Universe.godsAt(w.U, w.t) - (w.deathChained ? 1 : 0)) / 9 : 0;
  w.T = T; w.CO2 = co2; w.O2 = g.fired.goe != null || bx > -2430 ? o2 : Math.min(o2, 0.0001); w.life = life; w.day = interp(DAY, x);
  w.oceans = g.fired.oceans != null && T < 100 && !w.oceansLost;
}
function step(w) {
  if (w.ended) return;
  const g = w.g, t0 = w.t, t1 = t0 + STEP;
  // life's clock: runs with time, but stops at any great step that has not happened yet
  const nextBio = g.defs.find(d => d.bio && g.fired[d.id] == null);
  w.lifeClock = Math.min(w.lifeClock + STEP / MY, nextBio ? -nextBio.ma - 0.001 : Infinity);
  for (const d of g.defs) if (d.bio && g.fired[d.id] != null && -d.ma > w.lifeClock) w.lifeClock = -d.ma;
  w.t = t1; w.step++;
  if (g.fired.leylines != null && w.vein > 0) { const h = w.vein * (1 - Math.exp(-STEP / VEIN_TAU)); w.vein -= h; w.crystal += h; w.k = Math.round(w.vein / CORE0 * 100) / 100; w.evolve = evolveOf(w.k); w.hardy = hardyOf(w.k); if (w.crystal >= 0.01 && g.fired.crystal == null) g.fire('crystal', t1); }
  if (w.titans > 0 && !w.sterile) { const x = w.vein / CORE0, K = Math.max(0, (x - TITAN.FLOOR) / TITAN.SPAN), T = w.titans;
    w.titans = Math.max(TITAN.DEEP, K > 0 && !(w.titanPeak >= 0.5 && T < TITAN.FEW) ? T + TITAN.GROW * STEP * T * (1 - T / K) : T * Math.exp(-TITAN.GROW * STEP));
    const ate = Math.min(w.vein, TITAN.EAT * CORE0 * w.titans * STEP / MY); w.vein -= ate; w.crystal += ate;
    w.titanPeak = Math.max(w.titanPeak, w.titans);
    if (w.titans >= 0.5 && g.fired.titans == null) g.fire('titans', t1);
    if (g.fired.titans != null && w.titans < 0.25 && g.fired.titansfall == null) g.fire('titansfall', t1);
    if (g.fired.titansfall != null && w.titans < 0.05 && g.fired.titansdeep == null) g.fire('titansdeep', t1); }
  if (w.sterile) w.titans = 0;
  if (w.rot > 0 && w.rot < 1) { w.rot = Math.min(1, w.rot + w.rot * (1 - w.rot) * STEP / ROT.TAU); if (w.rot > 0.9999) w.rot = 1;
    if (w.rot >= 0.01 && g.fired.rot1 == null) g.fire('rot1', t1); if (w.rot >= 0.5 && g.fired.flee == null) g.fire('flee', t1); if (w.rot >= 0.99 && g.fired.uldaska == null) g.fire('uldaska', t1); }
  state(w);
  if (g.fired.cambrian != null || w.strange > 0) { const want = STRANGE * Math.min(2, w.vein / CORE0) * w.life / 100; w.strange += (want - w.strange) * (1 - Math.exp(-STEP / STRANGE_LAG));
    if (w.strange >= 1 && g.fired.strange1 == null) g.fire('strange1', t1); if (w.strange >= 100 && g.fired.strange100 == null) g.fire('strange100', t1); }
  g.step(t0, t1, w);
  const future = t1 > w.NOW + w.shift;
  // what follows from the state of the planet
  const once = (id, cond, icon, text, big) => { if (cond && g.fired[id] == null) { g.fired[id] = t1; g.note(t1, icon, text, { id, kind: 'caused', big }); return true; } };
  if (g.fired.life != null && !w.sterile) w.alive = true;
  if (future && w.alive) {
    once('c3', w.CO2 < 150, '🍂', 'Carbon dioxide has fallen too low for most plants (the brightening Sun speeds the weathering that removes it). Forests die back', true);
    once('c4', w.CO2 < 12, '🥀', 'The last plants die. With them goes the base of almost every food chain', true);
    once('o2gone', w.O2 < 2, '😮‍💨', 'With no plants making oxygen, it drains from the air within a few thousand years. Animals are gone', true);
  }
  if (once('moist', future && w.T > 47 && g.fired.oceans != null, '♨️', 'The oceans have begun to boil away: water vapour reaches the top of the air and is lost to space', true)) {}
  if (g.fired.moist != null && !w.oceansLost && w.T > 100) { w.oceansLost = true; g.note(t1, '🏜️', 'The oceans are gone', { kind: 'caused', big: true }); }
  if (future && w.alive && w.T > 150) { w.alive = false; w.sterile = true; g.note(t1, '💀', `The last living things on ${w.name}, heat-loving microbes deep in the rock, die`, { kind: 'caused', big: true }); }
  const sun = G.Universe.sunPhaseAt(w.U, t1);
  if (sun && sun.R > 200) { w.ended = 'swallowed by the Sun'; g.note(t1, '🔥', `The red-giant Sun has swollen to the world's orbit. ${w.name[0].toUpperCase() + w.name.slice(1)} is destroyed`, { kind: 'caused', big: true }); }
  if (w.step % 10 === 0 || Math.abs(w.ma(t1)) < 6) w.history.push({ t: t1, ma: w.ma(t1), T: w.T, co2: w.CO2, o2: w.O2, life: w.life, L: w.L, day: w.day, titans: w.titans, strange: w.strange, mana: w.mana, vein: w.vein, crystal: w.crystal, rot: w.rot });
}
function fmtMa(ma) { const a = Math.abs(ma); const s = a >= 1000 ? (a / 1000).toFixed(2) + ' billion' : a >= 1 ? (a >= 100 ? Math.round(a) : a.toFixed(1)) + ' million' : Math.round(a * 1000) + ' thousand'; return ma >= 0.00005 ? s + ' years ago' : ma <= -0.00005 ? s + ' years from now' : 'today'; }
function stage(w) { const g = w.g; if (w.sterile) return 'lifeless'; const order = ['sapiens', 'homo', 'hominins', 'apes', 'primates', 'dinosgone', 'dinosrule', 'dinosaurs', 'amniotes', 'tetrapods', 'landplants', 'cambrian', 'ediacaran', 'eukaryotes', 'goe', 'cyano', 'life'];
  const names = { sapiens: 'Homo sapiens', homo: 'early humans', hominins: 'upright apes', apes: 'apes', primates: 'age of mammals', dinosgone: 'age of mammals', dinosrule: 'age of dinosaurs', dinosaurs: 'early dinosaurs', amniotes: 'reptiles and coal forests', tetrapods: 'first land animals', landplants: 'plants on land', cambrian: 'animals in the sea', ediacaran: 'first large life', eukaryotes: 'complex cells', goe: 'oxygen-makers', cyano: 'oxygen-makers', life: 'microbes' };
  for (const id of order) if (g.fired[id] != null) return names[id]; return g.fired.oceans != null ? 'no life yet' : 'molten'; }

G.World = { strike, create, step, STEP, REC, SOURCES, fmtMa, stage };
})(typeof window !== 'undefined' ? window : self);
