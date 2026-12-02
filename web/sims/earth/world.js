// WORLD — the Earth. One step is 100,000 years. Started by the Universe when the Earth forms.
//
// The record (dates in millions of years ago, "Ma"): the geological time scale (International Commission on
// Stratigraphy 2023), the fossil record of life's main steps, the five mass extinctions and their causes, the
// supercontinents, and reconstructions of temperature (Judd et al. 2024 for the last 485 Myr; Scotese 2021),
// carbon dioxide (Foster et al. 2017; CenCO2PIP 2023), oxygen (Lyons et al. 2014; Berner 2006) and the length
// of the day (tidal rhythmites). Values are rounded from those reconstructions; older ones are uncertain.
// After today there is no record: the future follows the brightening Sun and published projections
// (Lenton & von Bloh 2001; Ozaki & Reinhard 2021; O'Malley-James et al. 2013; Farnsworth et al. 2023;
// Schröder & Smith 2008), and chance events are drawn from their measured rates.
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
const REC = [
  { id: 'moon', ma: 4510, kind: 'caused', sigma: 0.3, icon: '🌕', big: true, text: 'A Mars-sized world (Theia) strikes the young Earth. The debris gathers into the Moon', src: 'Canup & Asphaug 2001; Hf–W dating' },
  { id: 'crust', ma: 4404, kind: 'caused', after: 'moon', icon: '🪨', text: 'The magma ocean has cooled and the first crust has formed (the oldest known mineral grains, zircons from Jack Hills, date from now)' },
  { id: 'oceans', ma: 4400, kind: 'caused', after: 'crust', cond: w => w.T < 100, icon: '🌊', big: true, text: 'The same zircons show there was already liquid water: the first oceans' },
  { id: 'lhb', ma: 3900, kind: 'caused', after: 'moon', sigma: 0.1, icon: '☄️', text: 'A heavy rain of asteroids batters the Earth and Moon (the "Late Heavy Bombardment"; how sharp a spike it was is still debated)' },
  { id: 'life', ma: 3700, kind: 'caused', after: 'oceans', needs: ['lhb'], sigma: 0.4, cond: w => w.T < 90, icon: '🦠', big: true, bio: true, text: 'Life: the oldest widely accepted traces of living cells (Isua, Greenland). Life may be older; the rocks that could show it are gone' },
  { id: 'photo', ma: 3400, kind: 'caused', after: 'life', sigma: 0.4, icon: '🌱', text: 'Microbes are living on sunlight (photosynthesis without oxygen); the first reefs of microbial mats, stromatolites' },
  { id: 'plates', ma: 3000, kind: 'caused', after: 'crust', sigma: 0.15, icon: '🧩', text: 'Plate tectonics is running: crust is made at ridges and destroyed at trenches, and continents begin to grow (the timing is debated)' },
  { id: 'cyano', ma: 2900, kind: 'caused', after: 'photo', sigma: 0.4, icon: '🫧', bio: true, text: 'Cyanobacteria begin splitting water and releasing oxygen as waste' },
  { id: 'kenorland', ma: 2720, kind: 'caused', after: 'plates', sigma: 0.15, icon: '🗺️', text: 'The continents gather into an early supercontinent (Kenorland)' },
  { id: 'goe', ma: 2430, kind: 'caused', after: 'cyano', sigma: 0.3, icon: '💨', big: true, bio: true, text: 'The Great Oxidation: the rocks and seas can absorb no more oxygen, and it begins to build up in the air for the first time' },
  { id: 'huronian', ma: 2420, kind: 'caused', after: 'goe', sigma: 0.2, icon: '❄️', big: true, text: 'Oxygen destroys the methane that kept the young Earth warm. The planet freezes, perhaps to the equator, on and off for 200 million years (the Huronian glaciations)', fx: (w, t) => w.episode(t, { dT: -32, dur: 190, name: 'Huronian' }) },
  { id: 'vredefort', ma: 2023, kind: 'chance', name: 'Vredefort impact', icon: '☄️', text: 'An asteroid 10–15 km across strikes what is now South Africa: Vredefort, the largest impact structure known on Earth', fx: (w, t) => w.strike(t, { sev: 0.3, name: 'the Vredefort impact', real: true }) },
  { id: 'columbia', ma: 1800, kind: 'caused', after: 'kenorland', sigma: 0.15, icon: '🗺️', text: 'The continents join again as the supercontinent Columbia (Nuna)' },
  { id: 'eukaryotes', ma: 1650, kind: 'caused', after: 'goe', sigma: 0.3, cond: w => w.O2 > 0.1, icon: '🧫', big: true, bio: true, text: 'Complex cells with a nucleus (eukaryotes): the oldest accepted fossils. One cell living inside another became the mitochondrion' },
  { id: 'rodinia', ma: 1100, kind: 'caused', after: 'columbia', sigma: 0.15, icon: '🗺️', text: 'The supercontinent Rodinia assembles' },
  { id: 'sex', ma: 1047, kind: 'caused', after: 'eukaryotes', sigma: 0.3, icon: '🧬', text: 'The first known many-celled organism that reproduced sexually: a red alga (Bangiomorpha)' },
  { id: 'rodiniabreak', ma: 750, kind: 'caused', after: 'rodinia', sigma: 0.1, icon: '🌋', text: 'Rodinia breaks apart. Fresh rock weathering in the tropics pulls carbon dioxide out of the air' },
  { id: 'sturtian', ma: 717, kind: 'chance', name: 'Sturtian snowball', needs: ['rodiniabreak'], icon: '🧊', big: true, text: 'Snowball Earth: ice reaches the tropics and the planet stays frozen for 57 million years (the Sturtian glaciation)', fx: (w, t) => w.episode(t, { dT: -40, dur: 57, name: 'Sturtian', after: 12 }) },
  { id: 'marinoan', ma: 645, kind: 'chance', name: 'Marinoan snowball', needs: ['rodiniabreak'], icon: '🧊', text: 'A second Snowball Earth (the Marinoan glaciation), ended after about 10 million years by volcanic carbon dioxide', fx: (w, t) => w.episode(t, { dT: -40, dur: 10, name: 'Marinoan', after: 12 }) },
  { id: 'noe', ma: 630, kind: 'caused', after: 'rodiniabreak', sigma: 0.2, icon: '💨', bio: true, text: 'Oxygen rises again, toward levels that large animals need' },
  { id: 'ediacaran', ma: 575, kind: 'caused', after: 'noe', sigma: 0.25, cond: w => w.O2 > 1, icon: '🪼', bio: true, text: 'The first large living things: soft-bodied Ediacaran organisms on the sea floor' },
  { id: 'gondwana', ma: 550, kind: 'caused', after: 'rodiniabreak', sigma: 0.1, icon: '🗺️', text: 'The southern continents join into Gondwana' },
  { id: 'cambrian', ma: 538.8, kind: 'caused', after: 'ediacaran', sigma: 0.25, cond: w => w.O2 > 5, icon: '🦐', big: true, bio: true, text: 'The Cambrian explosion: within about 20 million years most kinds of animal body appear, with eyes, shells, legs and jaws' },
  { id: 'vertebrates', ma: 518, kind: 'caused', after: 'cambrian', sigma: 0.2, icon: '🐟', text: 'The first animals with backbones: small jawless fish' },
  { id: 'landplants', ma: 470, kind: 'caused', after: 'cambrian', sigma: 0.25, cond: w => w.O2 > 8, icon: '🌿', big: true, bio: true, text: 'Plants colonise the land (an ozone layer now shields it from ultraviolet light)' },
  { id: 'lome', ma: 445, kind: 'chance', name: 'Late Ordovician extinction', needs: ['landplants'], icon: '💀', big: true, text: 'The Late Ordovician mass extinction: Gondwana sits over the south pole, ice sheets grow, sea level falls. About 85% of marine species die', fx: (w, t) => { w.episode(t, { dT: -7, dur: 1.5, name: 'Hirnantian' }); w.strike(t, { sev: 0.85, name: 'the Late Ordovician glaciation', real: true }); } },
  { id: 'jaws', ma: 425, kind: 'caused', after: 'vertebrates', sigma: 0.2, icon: '🦈', text: 'Fish with jaws spread through the seas' },
  { id: 'forests', ma: 385, kind: 'caused', after: 'landplants', sigma: 0.2, icon: '🌳', bio: true, text: 'The first forests. Roots break rock into soil, and weathering begins to draw down carbon dioxide' },
  { id: 'tetrapods', ma: 375, kind: 'caused', after: 'jaws', needs: ['landplants'], sigma: 0.2, icon: '🦎', big: true, text: 'Fish with limbs (Tiktaalik and its kin) crawl onto land: the ancestors of all amphibians, reptiles, birds and mammals' },
  { id: 'devonian', ma: 372, kind: 'chance', name: 'Late Devonian extinction', needs: ['forests'], icon: '💀', big: true, text: 'The Late Devonian mass extinction: the seas lose their oxygen, perhaps as the new forests flood them with nutrients, with great eruptions in Siberia. About 75% of species die', fx: (w, t) => w.strike(t, { sev: 0.75, name: 'the Late Devonian crisis', real: true }) },
  { id: 'pangaea', ma: 335, kind: 'caused', after: 'gondwana', sigma: 0.1, icon: '🗺️', big: true, text: 'All the continents collide into one: Pangaea' },
  { id: 'amniotes', ma: 312, kind: 'caused', after: 'tetrapods', sigma: 0.2, icon: '🥚', text: 'Animals that lay eggs with shells (amniotes) free themselves from the water. Coal forests bury carbon; oxygen reaches 30% and ice covers the south' },
  { id: 'siberian', ma: 251.9, kind: 'chance', name: 'Siberian Traps', needs: ['amniotes'], icon: '🌋', big: true, text: 'The Siberian Traps: eruptions cover an area the size of Europe in lava and burn through coal beds. Carbon dioxide soars, the seas turn acid and lose their oxygen. The Great Dying: about 90% of species are lost, the worst extinction on record', fx: (w, t) => { w.episode(t, { dT: 9, dur: 5, name: 'end-Permian hothouse', fade: true, co2: 6 }); w.strike(t, { sev: 0.9, name: 'the Siberian Traps eruptions', real: true }); } },
  { id: 'greatdying', open: true, ma: 251.9, icon: '🦴', text: 'With most of the old animals gone, the survivors inherit an empty world' },
  { id: 'dinosaurs', ma: 233, kind: 'caused', after: 'greatdying', sigma: 0.25, icon: '🦕', big: true, text: 'The first dinosaurs' },
  { id: 'mammals', ma: 225, kind: 'caused', after: 'greatdying', sigma: 0.25, icon: '🐁', text: 'The first mammals: small, furred, mostly active at night' },
  { id: 'camp', ma: 201.4, kind: 'chance', name: 'Central Atlantic eruptions', needs: ['pangaea'], icon: '🌋', big: true, text: 'Pangaea begins to split and the rift pours out lava (the Central Atlantic Magmatic Province). The end-Triassic mass extinction kills about 76% of species', fx: (w, t) => { w.episode(t, { dT: 4, dur: 1, name: 'end-Triassic warming', fade: true, co2: 2.5 }); w.strike(t, { sev: 0.76, name: 'the Central Atlantic eruptions', real: true }); } },
  { id: 'dinosrule', open: true, ma: 201.4, icon: '🦖', big: true, text: 'Their rivals gone, the dinosaurs become the dominant land animals' },
  { id: 'pangaeabreak', ma: 175, kind: 'caused', after: 'pangaea', sigma: 0.1, icon: '🌊', text: 'Pangaea breaks up and the Atlantic Ocean begins to open' },
  { id: 'birds', ma: 150, kind: 'caused', after: 'dinosrule', sigma: 0.25, icon: '🪶', text: 'Feathered dinosaurs take to the air: the first birds (Archaeopteryx)' },
  { id: 'flowers', ma: 130, kind: 'caused', after: 'forests', sigma: 0.15, icon: '🌸', text: 'Flowering plants appear and, with their pollinators, spread over the land' },
  { id: 'oae2', ma: 94, kind: 'chance', name: 'Caribbean eruptions', icon: '🌋', text: 'Undersea eruptions in the Caribbean and the hottest climate of the last 300 million years leave the oceans short of oxygen (Oceanic Anoxic Event 2)', fx: (w, t) => w.strike(t, { sev: 0.2, name: 'an ocean anoxic event', real: true }) },
  { id: 'deccan', ma: 66.3, kind: 'chance', name: 'Deccan Traps', icon: '🌋', text: 'The Deccan Traps erupt across India, stressing the climate', fx: (w, t) => w.strike(t, { sev: 0.15, name: 'the Deccan eruptions', real: true }) },
  { id: 'chicxulub', ma: 66.04, kind: 'chance', name: 'Chicxulub impact', icon: '☄️', big: true, text: 'An asteroid about 12 km across strikes the Yucatán (Chicxulub). Fires, darkness and cold follow. About 76% of species die, among them every dinosaur except the birds', fx: (w, t) => { w.episode(t, { dT: 3, dur: 0.5, name: 'post-impact warming', fade: true }); w.strike(t, { sev: 0.76, km: 12, name: 'the Chicxulub impact', real: true }); } },
  { id: 'dinosgone', open: true, ma: 66.04, icon: '🐿️', big: true, text: 'With the great dinosaurs gone, mammals spread into every way of life, from bats to whales' },
  { id: 'primates', ma: 56, kind: 'caused', after: 'dinosgone', sigma: 0.25, line: true, icon: '🐒', text: 'The first true primates: grasping hands, forward-facing eyes' },
  { id: 'petm', ma: 56, kind: 'chance', name: 'PETM', icon: '🔥', text: 'A burst of carbon, probably from North Atlantic volcanism, warms the world by about 5 °C in a few thousand years (the Paleocene–Eocene Thermal Maximum)', fx: (w, t) => { w.episode(t, { dT: 5, dur: 0.2, name: 'PETM', fade: true, co2: 2 }); w.strike(t, { sev: 0.08, name: 'the PETM', real: true }); } },
  { id: 'himalaya', ma: 50, kind: 'caused', after: 'pangaeabreak', sigma: 0.1, icon: '🏔️', text: 'India collides with Asia and the Himalaya begin to rise. Weathering of the new mountains slowly cools the planet' },
  { id: 'drake', ma: 34, kind: 'caused', after: 'pangaeabreak', sigma: 0.1, icon: '🧊', big: true, text: 'Antarctica is cut off by a cold circling ocean current, and its ice sheet forms. The warm greenhouse world is over' },
  { id: 'apes', ma: 25, kind: 'caused', after: 'primates', sigma: 0.25, line: true, icon: '🦧', text: 'The first apes' },
  { id: 'grasslands', ma: 8, kind: 'caused', after: 'himalaya', needs: ['drake'], sigma: 0.2, cond: w => w.CO2 < 600, icon: '🌾', text: 'As the world cools and dries, grasslands spread and forests shrink, in East Africa as elsewhere' },
  { id: 'hominins', ma: 7, kind: 'caused', after: 'apes', needs: ['grasslands'], sigma: 0.25, line: true, icon: '🚶', big: true, text: 'The human line parts from the line of the chimpanzees. Its members walk upright' },
  { id: 'tools', ma: 3.3, kind: 'caused', after: 'hominins', sigma: 0.25, line: true, icon: '🪨', text: 'The oldest known stone tools (Lomekwi, Kenya)' },
  { id: 'panama', ma: 2.8, kind: 'caused', after: 'pangaeabreak', sigma: 0.05, icon: '🌎', text: 'North and South America join at Panama, redirecting the ocean currents' },
  { id: 'homo', ma: 2.8, kind: 'caused', after: 'tools', sigma: 0.25, line: true, icon: '🧠', text: 'The first members of our own genus, Homo' },
  { id: 'iceages', ma: 2.58, kind: 'caused', after: 'panama', needs: ['drake'], sigma: 0.1, icon: '❄️', big: true, text: 'The ice ages begin: ice sheets advance and retreat over the northern continents, paced by wobbles in the Earth\'s orbit' },
  { id: 'erectus', ma: 1.9, kind: 'caused', after: 'homo', sigma: 0.25, line: true, icon: '🔥', text: 'Homo erectus: taller, bigger-brained, the first humans to leave Africa and, by about a million years ago, to control fire' },
  { id: 'sapiens', ma: 0.3, kind: 'caused', after: 'erectus', sigma: 0.25, line: true, icon: '🧍', big: true, text: 'Homo sapiens: the oldest known fossils of our own species (Jebel Irhoud, Morocco)', fx: (w, t) => { w.callPeople = t; } },
  { id: 'toba', ma: 0.074, kind: 'chance', name: 'Toba eruption', icon: '🌋', text: 'The Toba super-eruption in Sumatra, the largest eruption of the last two million years', fx: (w, t) => w.hazard(t, { type: 'supervolcano', size: 2, name: 'Toba' }) },
  // the future: no record, only projections
  { id: 'ultima', ma: -250, kind: 'caused', after: 'pangaeabreak', sigma: 0.1, icon: '🗺️', big: true, text: 'The continents have come together again in a new supercontinent. Models find most of its interior too hot and dry for mammals', src: 'projection: Farnsworth et al. 2023', fx: (w, t) => { w.episode(t, { dT: 4, dur: 100, name: 'supercontinent heat', fade: true }); w.strike(t, { sev: 0.4, name: 'the heat of the new supercontinent' }); } },
];
const GEO = new Set(['moon', 'crust', 'oceans', 'lhb', 'plates', 'kenorland', 'columbia', 'rodinia', 'rodiniabreak', 'gondwana', 'pangaea', 'pangaeabreak', 'himalaya', 'drake', 'panama', 'iceages', 'ultima', 'huronian']);
const SOURCES = ['Geological time scale: International Commission on Stratigraphy (2023)', 'Temperature: Judd et al. 2024 (PhanDA); Scotese et al. 2021', 'Carbon dioxide: Foster, Royer & Lunt 2017; CenCO2PIP Consortium 2023', 'Oxygen: Lyons, Reinhard & Planavsky 2014; Berner 2006', 'Diversity and mass extinctions: Sepkoski 2002; Alroy 2008; Stanley 2016', 'Impact and eruption rates: Bland & Artemieva 2006; Ernst 2014 (large igneous provinces)', 'Future of the biosphere: Lenton & von Bloh 2001; Ozaki & Reinhard 2021; O\'Malley-James et al. 2013; Farnsworth et al. 2023; Schröder & Smith 2008'];

function create(U, bornT, o) {
  o = o || {};
  const NOW = U.NOW, w = { U, born: bornT, t: bornT, step: 0, NOW, episodes: [], dips: [], hazards: [], history: [], ended: null, alive: false, sterile: false, lifeClock: -4540, dominant: 'none', callPeople: null, dT: 0, co2Mult: 1, lineLost: false };
  // the Earth forms when the Universe says so; if that is not when it really did, the whole record is shifted with it
  w.shift = bornT - (NOW - 4540 * MY);
  const defs = REC.map(d => ({ ...d, t: NOW - d.ma * MY + w.shift }));
  w.g = Graph(w, defs, { name: 'world', seed: o.seed ?? 1, horizon: 5e7, prevent: o.prevent, start: bornT });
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
  w.dips.push({ t, sev: animals ? e.sev : e.sev * 0.2, rec: (4 + 8 * e.sev) * MY });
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
    if (started && line && e.sev >= 0.5 && g.dice.u('line:' + Math.round(t / STEP)) < e.sev) { g.drop(line.id, 'the line that led to it died out'); w.lineLost = true; g.note(t, '🥀', `Among the dead in ${e.name} is the line of primates that, on the real Earth, led to people`, { kind: 'caused', big: true }); }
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
  w.T = T; w.CO2 = co2; w.O2 = g.fired.goe != null || bx > -2430 ? o2 : Math.min(o2, 0.0001); w.life = life; w.day = interp(DAY, x);
  w.oceans = g.fired.oceans != null && T < 100 && !w.oceansLost;
}
// chance, drawn from measured rates: used for the whole future, and for the past once it has diverged
function roll(w, t0, t1) {
  const g = w.g, D = g.dice, k = Math.round(t0 / STEP), age = (t0 - w.born) / MY;
  // asteroids of 5 km and more: N(>D km) ≈ 2×10⁻⁶ · D^-2.3 per year
  if (D.u('imp', k) < 4.9e-8 * STEP * (1 + 200 * Math.exp(-age / 150))) {
    const km = 5 * Math.pow(1 - D.u('impD', k), -1 / 2.3), sev = Math.min(0.98, 0.76 * Math.pow(km / 12, 4)), t = t0 + D.u('impT', k) * STEP;
    if ((w.life > 1 && sev >= 0.1) || (km >= 10 && !w.sterile)) g.note(t, '☄️', `An asteroid about ${Math.round(km)} km across strikes the Earth` + (w.life > 1 ? (sev >= 0.5 ? `. About ${Math.round(sev * 100)}% of species die` : sev >= 0.15 ? `. Perhaps ${Math.round(sev * 100)}% of species are lost` : '') : ''), { kind: 'chance', gen: true, big: sev >= 0.5 && w.life > 1 });
    if (sev >= 0.3) w.episode(t, { dT: 3, dur: 0.5, fade: true, name: 'post-impact warming' });
    strike(w, t, { sev, km, name: `the impact of a ${Math.round(km)} km asteroid` }); w.hazard(t, { type: 'impact', size: km });
  }
  // great eruptions (large igneous provinces): about one every 25 million years; a few are catastrophic
  if (D.u('lip', k) < STEP / 30e6) {
    const sev = 0.95 * Math.pow(D.u('lipS', k), 4), t = t0 + D.u('lipT', k) * STEP;
    if (w.life > 1 && sev >= 0.1) g.note(t, '🌋', `Vast eruptions flood a region with lava and load the air with carbon dioxide` + (sev >= 0.5 ? `. A mass extinction: about ${Math.round(sev * 100)}% of species die` : `. About ${Math.round(sev * 100)}% of species are lost`), { kind: 'chance', gen: true, big: sev >= 0.5 });
    w.episode(t, { dT: 9 * sev, dur: 1 + 4 * sev, fade: true, co2: 1 + 5 * sev, name: 'eruption warming' });
    strike(w, t, { sev, name: 'the great eruptions' }); w.hazard(t, { type: 'eruptions', size: sev });
  }
  // super-eruptions (magnitude 8): about one every 50,000 years (Rougier et al. 2018 give 17,000; older work 50,000+)
  if (w.callPeople != null) for (let i = 0; i < 2; i++) if (D.u('vei8:' + i, k) < STEP / 2 / 5e4 / 1) w.hazard(t0 + D.u('vei8T:' + i, k) * STEP, { type: 'supervolcano', size: 1 + D.u('vei8S:' + i, k) });
}

function step(w) {
  if (w.ended) return;
  const g = w.g, t0 = w.t, t1 = t0 + STEP;
  if (w.butterfly != null && w.butterfly >= t0 && w.butterfly < t1) g.diverge(w.butterfly, 'a butterfly: one tiny difference');
  // life's clock: runs with time, but stops at any great step that has not happened yet
  const nextBio = g.defs.find(d => d.bio && g.fired[d.id] == null);
  w.lifeClock = Math.min(w.lifeClock + STEP / MY, nextBio ? -nextBio.ma - 0.001 : Infinity);
  for (const d of g.defs) if (d.bio && g.fired[d.id] != null && -d.ma > w.lifeClock) w.lifeClock = -d.ma;
  w.t = t1; w.step++;
  state(w);
  if ((t1 > w.NOW + w.shift || g.free(t0)) && !w.sterile) roll(w, t0, t1);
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
  if (future && w.alive && w.T > 150) { w.alive = false; w.sterile = true; g.note(t1, '💀', 'The last living things on Earth, heat-loving microbes deep in the rock, die', { kind: 'caused', big: true }); }
  const sun = G.Universe.sunPhaseAt(w.U, t1);
  if (sun && sun.R > 200) { w.ended = 'swallowed by the Sun'; g.note(t1, '🔥', 'The red-giant Sun has swollen to the Earth\'s orbit. The Earth is destroyed', { kind: 'caused', big: true }); }
  if (w.step % 10 === 0 || Math.abs(w.ma(t1)) < 6) w.history.push({ t: t1, ma: w.ma(t1), T: w.T, co2: w.CO2, o2: w.O2, life: w.life, L: w.L, day: w.day });
}
function fmtMa(ma) { const a = Math.abs(ma); const s = a >= 1000 ? (a / 1000).toFixed(2) + ' billion' : a >= 1 ? (a >= 100 ? Math.round(a) : a.toFixed(1)) + ' million' : Math.round(a * 1000) + ' thousand'; return ma >= 0.00005 ? s + ' years ago' : ma <= -0.00005 ? s + ' years from now' : 'today'; }
function stage(w) { const g = w.g; if (w.sterile) return 'lifeless'; const order = ['sapiens', 'homo', 'hominins', 'apes', 'primates', 'dinosgone', 'dinosrule', 'dinosaurs', 'amniotes', 'tetrapods', 'landplants', 'cambrian', 'ediacaran', 'eukaryotes', 'goe', 'cyano', 'life'];
  const names = { sapiens: 'Homo sapiens', homo: 'early humans', hominins: 'upright apes', apes: 'apes', primates: 'age of mammals', dinosgone: 'age of mammals', dinosrule: 'age of dinosaurs', dinosaurs: 'early dinosaurs', amniotes: 'reptiles and coal forests', tetrapods: 'first land animals', landplants: 'plants on land', cambrian: 'animals in the sea', ediacaran: 'first large life', eukaryotes: 'complex cells', goe: 'oxygen-makers', cyano: 'oxygen-makers', life: 'microbes' };
  for (const id of order) if (g.fired[id] != null) return names[id]; return g.fired.oceans != null ? 'no life yet' : 'molten'; }

G.World = { strike, create, step, STEP, REC, SOURCES, fmtMa, stage };
})(typeof window !== 'undefined' ? window : self);
