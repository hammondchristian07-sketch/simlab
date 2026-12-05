// The values each simulation's rules can read, and the few they can change. A rule that changes anything
// is a difference from the real record; its effects follow down every chain of causes from that moment.
(function (G) {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const prevent = sim => ['Set to the name of a real event to stop it happening, e.g. prevent = "Chicxulub impact"', () => '', (s, v) => { s.g.prevented.add(String(v).toLowerCase()); }];
const UNIVERSE = {
  timeVar: 'age', timeHelp: 'years since the Big Bang', start: 0,
  globals: {
    age: ['Years since the Big Bang', c => c.t],
    cycle: ['Which turn of the world this is (1 = the first bang)', c => c.sea.cycle],
    skin: ['Thickness of the bubble\'s skin (1 = at the first bang)', c => c.sea.skin],
    gaze: ['Strength of the Watcher\'s gaze (1 = at the first bang)', c => c.sea.gaze],
    temperature: ['Temperature of the Big Bang\'s afterglow (K)', c => c.T],
    size: ['Size of the universe compared with today (1 = now)', c => c.a],
    expansion: ['Expansion rate (km/s/Mpc)', c => c.Hkm],
    lifePower: ['How much life power the bang left over (1 = the canon amount)', c => c.life],
    drops: ['Drops of the dark sea inside the cosmos', c => G.Universe.drops(c, c.t)],
    gods: ['How many primordial gods are awake (0 to 9)', c => c.gods.length],
    livingWorlds: ['Other worlds in this galaxy that have life', c => G.Universe.others(c, c.t).living],
    peoples: ['Other worlds in this galaxy that have people', c => G.Universe.others(c, c.t).peoples],
    mana: ['How much of the universe\'s life power has thickened into mana inside stars and worlds (0 to 1)', c => G.Universe.manaGathered(c)],
    starBirth: ['Rate at which stars are being born (1 = today\'s rate)', c => c.sfr],
    sunBrightness: ['Brightness of the Sun (1 = today; 0 before it forms)', c => c.sun ? c.sun.L : 0],
    sunPhase: ['"main sequence", "red giant", "white dwarf"...', c => c.sun ? c.sun.phase : 'none'],
    starFormation: ['Multiplier on star birth (1 = real)', c => c.starFormation ?? 1, (c, v) => { c.starFormation = clamp(v, 0, 100); c.g.diverge(c.t, 'a rule changed star formation'); }],
    sunBoost: ['Multiplier on the Sun\'s brightness (1 = real)', c => c.sunBoost || 1, (c, v) => { c.sunBoost = clamp(v, 0, 100); c.g.diverge(c.t, 'a rule changed the Sun'); }],
    prevent: prevent(),
  },
};
const WORLD = {
  timeVar: 'year', timeHelp: 'years from today; negative = years ago, e.g. AT YEAR -66 million', start: 0,
  globals: {
    year: ['Years from today (negative = years ago)', w => w.t - w.NOW],
    temperature: ['Average surface temperature (°C)', w => w.T],
    co2: ['Carbon dioxide (parts per million)', w => w.CO2],
    oxygen: ['Oxygen (% of the air)', w => w.O2],
    mana: ['Mana at the surface (0 to 1)', w => w.mana],
    layers: ['How many layers the world has (1 to 3)', w => (w.below ? 1 : 0) + 1 + (w.ammaruun ? 1 : 0)],
    rot: ['How much of the below has rotted into Uldaska (0 to 1)', w => w.rot],
    throne: ['1 once a god holds the Throne of Ammaruun, else 0', w => w.throne ? 1 : 0],
    titans: ['How full the land is of titans (0 = none, 1 = full; a trace survives in the deep)', w => w.titans],
    strangeLines: ['Lines of descent found only along the veins', w => Math.floor(w.strange)],
    veins: ['Mana flowing in the veins (0 to 1; it thins as it hardens into crystal)', w => w.vein],
    crystal: ['Mana hardened into crystal in the rock (same units as veins)', w => w.crystal],
    life: ['Diversity of animal life (100 = as rich as the Earth today)', w => w.life],
    lines: ['Evolution: living lines of descent, all of life', w => w.evo ? w.evo.L.length : 0],
    animals: ['Evolution: living lines of animals', w => w.evo && w.evo.st ? w.evo.st.animals || 0 : 0],
    plants: ['Evolution: living lines of plants and seaweeds', w => w.evo && w.evo.st ? w.evo.st.plants || 0 : 0],
    landAnimals: ['Evolution: living lines of animals on land', w => w.evo && w.evo.st ? w.evo.st.landAnimals || 0 : 0],
    fliers: ['Evolution: living lines of flying animals', w => w.evo && w.evo.st ? w.evo.st.fly || 0 : 0],
    brain: ['Evolution: the largest brain yet for its body (0 to 1; a mind at 0.9)', w => w.evo && w.evo.st && w.evo.st.brain ? w.evo.st.brain.brain : 0],
    minds: ['Evolution: 1 once a line of descent has come to a mind, else 0', w => w.evo && w.evo.mind ? 1 : 0],
    sunBrightness: ['Brightness of the Sun (1 = today)', w => w.L],
    dayLength: ['Length of the day (hours)', w => w.day],
    stage: ['What is alive, e.g. "animals in the sea"', w => G.World.stage(w)],
    impact: ['Set to a size in km to strike the Earth with an asteroid now', () => 0, (w, v) => { if (v > 0) { const km = clamp(v, 0.1, 1000), sev = Math.min(0.98, 0.76 * Math.pow(km / 12, 4)); w.g.diverge(w.t, 'a rule sent an asteroid'); w.g.note(w.t, '☄️', `An asteroid ${Math.round(km)} km across strikes the Earth (by rule)` + (sev >= 0.1 && w.life > 1 ? `. About ${Math.round(sev * 100)}% of species die` : ''), { kind: 'chance', big: sev >= 0.5 }); G.World.strike(w, w.t, { sev, km, name: `the impact of a ${Math.round(km)} km asteroid` }); w.hazard(w.t, { type: 'impact', size: km }); } }],
    eruptions: ['Set to a share of species (0 to 1) to start eruptions that kill that many', () => 0, (w, v) => { const sev = clamp(v, 0, 0.98); if (sev > 0) { w.g.diverge(w.t, 'a rule started eruptions'); w.g.note(w.t, '🌋', `Vast eruptions begin (by rule). About ${Math.round(sev * 100)}% of species die`, { kind: 'chance', big: sev >= 0.5 }); w.episode(w.t, { dT: 9 * sev, dur: 1 + 4 * sev, fade: true, co2: 1 + 5 * sev }); G.World.strike(w, w.t, { sev, name: 'the great eruptions' }); w.hazard(w.t, { type: 'eruptions', size: sev }); } }],
    warming: ['Extra warming or cooling you add (°C)', w => w.userDT || 0, (w, v) => { w.userDT = clamp(v, -100, 100); w.g.diverge(w.t, 'a rule changed the climate'); }],
    prevent: prevent(),
  },
};
const PEOPLE = {
  timeVar: 'year', timeHelp: 'calendar year; negative = BCE', start: 0,
  globals: {
    year: ['Calendar year (negative = BCE)', p => p.y],
    population: ['People alive', p => p.pop],
    co2: ['Carbon dioxide (parts per million)', p => p.co2],
    warming: ['Warming caused by people (°C)', p => p.warming],
    temperature: ['Global temperature compared with 1750 (°C)', p => p.temp],
    souls: ['Souls in existence, living or waiting in the river', p => p.souls ? p.souls.total : 0],
    soulAge: ['Average number of lives behind a soul', p => p.souls ? p.souls.mean : 0],
    soulsLost: ['Souls lost to the dark sea each year', p => p.souls ? p.souls.lostYear : 0],
    mana: ['How far mana reaches into ordinary life (0 to 1)', p => p.manaShare],
    manaPower: ['Share of the world\'s work done by mana instead of fuel (0 to 1)', p => p.manaPower],
    seaLevel: ['Sea level compared with today (m)', p => p.sea],
    income: ['Average income per person (2011 dollars a year)', p => p.gdp],
    lifeExpectancy: ['Life expectancy at birth (years)', p => p.lifeExp],
    states: ['Number of states the agents have formed', p => p.agents ? p.agents.states.filter(s => s.alive).length : 0],
    wars: ['Wars the agents have fought so far', p => p.agents ? p.agents.wars : 0],
    famines: ['Lands in famine now', p => p.agents ? p.agents.L.filter(l => l.famine).length : 0],
    plague: ['Set to a share (0 to 1) to kill that share of everyone now', () => 0, (p, v) => { const d = clamp(v, 0, 0.99); if (d > 0) { p.g.diverge(p.y, 'a rule sent a plague'); G.People.shock(p, p.y, Object.fromEntries(G.People.RID.map(r => [r, d])), 3, 150); p.g.note(p.y, '☠️', `A plague kills ${Math.round(d * 100)}% of humanity (by rule)`, { kind: 'chance', big: true }); } }],
    prevent: prevent(),
  },
  scopes: { region: { list: p => Object.values(p.regions), vars: {
    name: ['Region name', (p, r) => r.name], id: ['Short code: AFR, MEA, EUR, CAS, SAS, EAS, SEA, OCE, NAM, SAM', (p, r) => r.id],
    people: ['People living in the region', (p, r) => r.pop], veins: ['Strength of the veins there (0 to 1)', (p, r) => r.ley], crystal: ['Crystal left in the seams there (person-years of work; empty before the first engine)', (p, r) => r.seam ?? 0], cored: ['Share of the people there who have a core', (p, r) => r.cored], pool: ['Size of a trained person\'s pool there (1 = an ordinary year\'s asking)', (p, r) => r.pool ?? 0], overdrawn: ['How far past their pools the trained there are pushed', (p, r) => r.over ?? 0], mages: ['Share of the people trained to use mana', (p, r) => r.mages], farming: ['1 once the region farms', (p, r) => r.farming ? 1 : 0],
    loss: ['Set to a share (0 to 1) to kill that share of the region now', () => 0, (p, r, v) => { const d = clamp(v, 0, 0.99); if (d > 0) { p.g.diverge(p.y, 'a rule struck ' + r.name); G.People.shock(p, p.y, { [r.id]: d }, 3, 150); } }],
  } } },
};
G.Vocab = { UNIVERSE, WORLD, PEOPLE };
})(typeof window !== 'undefined' ? window : self);
