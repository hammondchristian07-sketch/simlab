// The values each simulation's rules can read and change.
(function (G) {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------- COSMOS (world = universe state c) ----------
const E = c => c.earth || {};
const COSMOS = {
  timeVar: 'age', start: 0,
  globals: {
    age:            ['Years since the Big Bang', c => c.t],
    era:            ['Current era, e.g. "Age of Stars"', c => c.era],
    temperature:    ['Temperature of the Big Bang\'s radiation (K)', c => c.T],
    scale:          ['Size of the universe vs today (1 = now)', c => c.a],
    expansion:      ['Expansion rate (km/s/Mpc)', c => c.Hkm],
    matter:         ['Matter density Ωm', c => c.oM, (c, v) => c.oM = clamp(v, 0, 100)],
    darkEnergy:     ['Dark energy ΩΛ (negative pulls back)', c => c.oL, (c, v) => c.oL = clamp(v, -100, 100)],
    darkEnergyType: ['Dark energy equation of state w (< −1 → Big Rip)', c => c.w, (c, v) => c.w = clamp(v, -3, 0)],
    stars:          ['Stars shining in the observable universe', c => c.stars],
    mana:           ['Mana strength in worlds like the planet (1 = normal; 0 before it freezes out)', c => c.manaFree ? 0 : c.manaLevel],
    manaShare:      ['Share of all the energy in the universe that is mana (0–1)', c => c.manaFrac],
    manaType:       ['Mana equation of state w (0 clumps like matter · −1 smooth like dark energy · < −1 → Big Rip)', c => c.wm, (c, v) => c.wm = clamp(v, -3, 1 / 3)],
    starFormation:  ['Star-formation multiplier', c => c.starMult ?? 1, (c, v) => c.starMult = clamp(v, 0, 100)],
    protonLife:     ['Proton lifetime (log₁₀ years)', c => Math.log10(c.protonLife), (c, v) => c.protonLife = Math.pow(10, clamp(v, 30, 300))],
    starAge:         ['Age of the star (years; 0 before it forms)', c => c.sun ? c.sun.age : 0],
    starBrightness:  ['Star brightness (1 = a Sun-like star in mid-life)', c => c.sun ? c.sun.L : 0],
    starPhase:       ['"main", "red giant", "white dwarf"…', c => c.sun ? c.sun.phase : 'none'],
    starBoost:       ['Extra multiplier on the star\'s brightness', c => c.sunBoost, (c, v) => c.sunBoost = clamp(v, 0, 100)],
    starMass:        ['Star mass (Sun = 1) — changes how fast it ages', c => c.sunMass, (c, v) => c.sunMass = clamp(v, 0.1, 50)],
    planetOrbit:     ['Planet orbit (AU)', c => c.earthOrbit0, (c, v) => c.earthOrbit0 = clamp(v, 0.1, 50)],
    planetTemp:      ['Planet average surface temperature (°C)', c => E(c).Ts != null ? E(c).Ts - 273.15 : 0],
    co2:            ['Planet CO₂ (ppm, long-term)', c => E(c).co2 || 0],
    oxygen:         ['Planet oxygen (1 = Earth-like level)', c => E(c).oxygen || 0],
    life:           ['Most complex life so far, e.g. "Cambrian explosion"', c => E(c).stage >= 0 ? Cosmos.STAGES[E(c).stage][1] : 'none'],
    lifeStage:      ['Life stage number (0 = first cells … 19 = the first people)', c => E(c).stage ?? -1],
    biodiversity:   ['Planet biodiversity (1 = when people appear)', c => E(c).biodiversity || 0, (c, v) => { if (c.earth) c.earth.biodiversity = Math.max(0, v); }],
    reflectivity:   ['Extra reflectivity of the planet (0–0.5)', c => c.albedo, (c, v) => c.albedo = clamp(v, -0.2, 0.5)],
    outgassing:     ['Volcanic CO₂ multiplier', c => c.outgassing, (c, v) => c.outgassing = clamp(v, 0, 100)],
    evolutionSpeed: ['Evolution speed multiplier', c => c.evoSpeed, (c, v) => c.evoSpeed = clamp(v, 0, 1000)],
    disasterRate:   ['Asteroid & super-eruption rate multiplier', c => c.impactRate, (c, v) => c.impactRate = clamp(v, 0, 1000)],
    impact:         ['Set to a size in km to hit the planet with an asteroid now', c => 0, (c, v) => { if (v > 0) c.pendingImpacts.push({ t: c.t, type: 'impact', size: v }); }],
    humans:         ['People alive (billions, as last reported by the Civilisation)', c => c.humanity ? c.humanity.people / 1e9 : 0],
    humansAlive:    ['1 while the people exist', c => c.humanity && c.humanity.alive ? 1 : 0],
    vacuumDecay:    ['Set to 1 to end the universe by false-vacuum decay', c => 0, (c, v) => { if (v) c.vacuumDecay = true; }],
  },
  scopes: {},
};

// ---------- HUMANITY (world = humanity state h) ----------
const HUMANITY = {
  timeVar: 'year', start: 0,
  globals: {
    year:          ['Year in the internal clock (−297,975 = their Year 1; use AT YEAR with the same numbers)', h => h.year],
    era:           ['e.g. "Stone Age", "Industrial", "Spacefaring"', h => h.era],
    phase:         ['"history" or "future"', h => ({ regions: 'history', future: 'future' })[h.phase]],
    population:    ['People alive (billions)', h => h.people / 1e9],
    people:        ['People alive', h => h.people],
    onPlanet:      ['People on the home world (billions)', h => h.popWorld / 1e9],
    tech:          ['Technology level (0 stone tools · 1 farming · 2.8 industry · 4.5 computers & AI · 6.5 starships)', h => h.techLevel],
    techGrowth:    ['Speed of progress multiplier', h => h.techGrowth, (h, v) => h.techGrowth = Math.max(0, v)],
    birthRate:     ['Birth-rate multiplier', h => h.birthMult, (h, v) => h.birthMult = Math.max(0, v)],
    deathRate:     ['Death-rate multiplier', h => h.deathMult, (h, v) => h.deathMult = Math.max(0, v)],
    warming:       ['Global temperature vs pre-industrial (°C)', h => h.warming],
    co2:           ['CO₂ (ppm)', h => h.co2, (h, v) => { h.co2 = Math.max(0, v); }],
    seaLevel:      ['Sea level vs normal (m)', h => h.seaLevel],
    ice:           ['Ice-age strength (0 = warm, 1 = glacial maximum)', h => h.ice],
    sunlight:      ['Starlight vs when they appeared (from the Cosmos)', h => h.sunlight],
    mana:          ['Strength of mana on the home world (1 = normal; set by the Cosmos)', h => h.env && h.env.mana != null ? h.env.mana : 1],
    belief:        ['Share of the living who believe in the gods (0–1)', h => h.belief],
    beliefPush:    ['How strongly the living are drawn to belief (multiplier)', h => h.beliefPush, (h, v) => h.beliefPush = Math.max(0, v)],
    heavenChance:  ['Share of believers\' souls taken into Heaven (0–1)', h => h.heavenChance, (h, v) => h.heavenChance = Math.max(0, Math.min(1, v))],
    heaven:        ['Souls in Heaven (billions)', h => h.heaven / 1e9],
    demonHunger:   ['How strongly demons are drawn up into the mortal realm (multiplier)', h => h.demonHunger, (h, v) => h.demonHunger = Math.max(0, v)],
    lineGen:       ['Generations of the line of daughters (0 before the demon\'s child)', h => h.line ? h.line.gen : 0],
    kael:          ['1 once Kael has been born', h => h.line && h.line.kael ? 1 : 0],
    heads:         ['Heads of Heaven when the first humans appeared', h => Humanity.heaven() ? Humanity.heaven().heads.length : 0],
    demons:        ['Demons of the underworld', h => Math.round(h.demonCount)],
    falseFaith:    ['Share of the living following a false god (0–1)', h => h.falseShare],
    falseGods:     ['False religions active now', h => h.faiths.filter(f => !f.ended).length],
    deceit:        ['How active and persuasive demons are (multiplier)', h => h.deceit, (h, v) => h.deceit = Math.max(0, v)],
    hell:          ['Souls in the underworld (billions)', h => h.hell / 1e9],
    dead:          ['Everyone who has ever died (billions)', h => h.dead / 1e9],
    dust:          ['Sky-darkening dust/ash (W/m²)', h => h.dust, (h, v) => { h.dust = Math.max(0, v); }],
    asteroid:      ['Set to a size in km to hit the home world with an asteroid this year', h => 0, (h, v) => { if (v >= 0.5) Humanity.applyCosmic(h, { type: 'impact', size: v }); }],
    cleanEnergy:   ['Share of energy from clean sources (0–1)', h => h.clean || 0],
    cleanPush:     ['Clean-energy adoption multiplier (0 = never switch)', h => h.cleanPush ?? 1, (h, v) => h.cleanPush = Math.max(0, v)],
    carbonCapture: ['CO₂ pulled from the air (Gt/yr)', h => h.carbonCapture || 0, (h, v) => h.carbonCapture = Math.max(0, v)],
    colonies:      ['Self-sufficient settlements beyond the home world', h => h.colonies],
    inSpace:       ['People living beyond the home world', h => h.spacePeople],
    risk:          ['Self-destruction risk (% per century, while on one planet)', h => h.risk, (h, v) => h.risk = Math.max(0, v)],
    spaceDrive:    ['Drive to settle space (0 = never)', h => h.spaceDrive, (h, v) => h.spaceDrive = Math.max(0, v)],
    regionsSettled:['Regions with people', h => h.regions.filter(r => r.pop > 0).length],
  },
  scopes: {
    region: {
      list: h => h.phase === 'regions' ? h.regions : [],
      vars: {
        name:       ['Region name (see the World tab)', (h, r) => r.name],
        pop:        ['Population (millions)', (h, r) => r.pop / 1e6, (h, r, v) => { r.pop = Math.max(0, v * 1e6); if (r.pop > 0) r.settled = true; }],
        tech:       ['Technology level', (h, r) => r.tech, (h, r, v) => Humanity.setRegionTech(r, v)],
        farming:    ['1 if farming', (h, r) => r.farming, (h, r, v) => r.farming = v ? 1 : 0],
        settled:    ['1 if people live here', (h, r) => r.settled ? 1 : 0],
        industrial: ['1 if industrialised', (h, r) => r.industrial ? 1 : 0],
        income:     ['Income per person ($)', (h, r) => r.income],
        falseFaith: ['Share of people here following a false god (0–1)', (h, r) => Object.values(r.faiths).reduce((a, b) => a + b, 0)],
        belief:     ['Share of people here who believe (0–1)', (h, r) => r.belief, (h, r, v) => r.belief = Math.max(0, Math.min(1, v))],
        mana:       ['Mana in this land (1 = the world average × the cosmic strength)', (h, r) => r.def.mana * (h.env && h.env.mana != null ? h.env.mana : 1)],
      },
    }
  },
};

G.Vocab = { COSMOS, HUMANITY };
})(typeof window !== 'undefined' ? window : self);
