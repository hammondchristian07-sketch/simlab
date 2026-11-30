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
    starFormation:  ['Star-formation multiplier', c => c.starMult ?? 1, (c, v) => c.starMult = clamp(v, 0, 100)],
    protonLife:     ['Proton lifetime (log₁₀ years)', c => Math.log10(c.protonLife), (c, v) => c.protonLife = Math.pow(10, clamp(v, 30, 300))],
    sunAge:         ['Age of the Sun (years; 0 before it forms)', c => c.sun ? c.sun.age : 0],
    sunLuminosity:  ['Sun brightness (1 = today)', c => c.sun ? c.sun.L : 0],
    sunPhase:       ['"main", "red giant", "white dwarf"…', c => c.sun ? c.sun.phase : 'none'],
    sunBoost:       ['Extra multiplier on the Sun\'s brightness', c => c.sunBoost, (c, v) => c.sunBoost = clamp(v, 0, 100)],
    sunMass:        ['Sun mass (M☉) — changes how fast it ages', c => c.sunMass, (c, v) => c.sunMass = clamp(v, 0.1, 50)],
    earthOrbit:     ['Earth orbit (AU)', c => c.earthOrbit0, (c, v) => c.earthOrbit0 = clamp(v, 0.1, 50)],
    earthTemp:      ['Earth average surface temperature (°C)', c => E(c).Ts != null ? E(c).Ts - 273.15 : 0],
    co2:            ['Earth CO₂ (ppm, long-term)', c => E(c).co2 || 0],
    oxygen:         ['Earth oxygen (1 = today\'s level)', c => E(c).oxygen || 0],
    life:           ['Most complex life so far, e.g. "Cambrian explosion"', c => E(c).stage >= 0 ? Cosmos.STAGES[E(c).stage][1] : 'none'],
    lifeStage:      ['Life stage number (0 = first cells … 19 = Homo sapiens)', c => E(c).stage ?? -1],
    biodiversity:   ['Earth biodiversity (1 = today)', c => E(c).biodiversity || 0, (c, v) => { if (c.earth) c.earth.biodiversity = Math.max(0, v); }],
    reflectivity:   ['Extra reflectivity of Earth (0–0.5)', c => c.albedo, (c, v) => c.albedo = clamp(v, -0.2, 0.5)],
    outgassing:     ['Volcanic CO₂ multiplier', c => c.outgassing, (c, v) => c.outgassing = clamp(v, 0, 100)],
    evolutionSpeed: ['Evolution speed multiplier', c => c.evoSpeed, (c, v) => c.evoSpeed = clamp(v, 0, 1000)],
    disasterRate:   ['Asteroid & super-eruption rate multiplier', c => c.impactRate, (c, v) => c.impactRate = clamp(v, 0, 1000)],
    impact:         ['Set to a size in km to hit Earth with an asteroid now', c => 0, (c, v) => { if (v > 0) c.pendingImpacts.push({ t: c.t, type: 'impact', size: v }); }],
    humans:         ['People alive (billions, as last reported by Humanity)', c => c.humanity ? c.humanity.people / 1e9 : 0],
    humansAlive:    ['1 while humanity exists', c => c.humanity && c.humanity.alive ? 1 : 0],
    vacuumDecay:    ['Set to 1 to end the universe by false-vacuum decay', c => 0, (c, v) => { if (v) c.vacuumDecay = true; }],
  },
  scopes: {},
};

// ---------- HUMANITY (world = humanity state h) ----------
const N = h => h.nation;
const inNations = (h, f, d = 0) => h.phase === 'nations' && h.nation ? f(h.nation) : d;
const HUMANITY = {
  timeVar: 'year', start: 0,
  globals: {
    year:          ['Calendar year (negative = BCE)', h => h.year],
    era:           ['e.g. "Stone Age", "Industrial", "Spacefaring"', h => h.era],
    phase:         ['"history", "nations" or "future"', h => ({ regions: 'history', nations: 'nations', future: 'future' })[h.phase]],
    population:    ['People alive (billions)', h => h.people / 1e9],
    people:        ['People alive', h => h.people],
    onEarth:       ['People on Earth (billions)', h => h.popWorld / 1e9],
    tech:          ['Technology level (0 stone tools · 1 farming · 2.8 industry · 4.5 today · 6.5 starships)', h => h.techLevel],
    techGrowth:    ['Speed of progress multiplier', h => h.techGrowth, (h, v) => h.techGrowth = Math.max(0, v)],
    birthRate:     ['Birth-rate multiplier', h => h.birthMult, (h, v) => h.birthMult = Math.max(0, v)],
    deathRate:     ['Death-rate multiplier', h => h.deathMult, (h, v) => h.deathMult = Math.max(0, v)],
    warming:       ['Global temperature vs pre-industrial (°C)', h => h.warming],
    co2:           ['CO₂ (ppm)', h => h.co2, (h, v) => { h.co2 = Math.max(0, v); if (h.nation) h.nation.co2 = h.co2; }],
    seaLevel:      ['Sea level vs today (m)', h => h.seaLevel],
    ice:           ['Ice-age strength (0 = warm, 1 = glacial maximum)', h => h.ice],
    sunlight:      ['Sunlight vs 2025 (from the Cosmos)', h => h.sunlight],
    dust:          ['Sky-darkening dust/ash (W/m²)', h => h.dust, (h, v) => { h.dust = Math.max(0, v); if (h.nation) h.nation.dust = h.dust; }],
    asteroid:      ['Set to a size in km to hit Earth with an asteroid this year', h => 0, (h, v) => { if (v >= 0.5) Humanity.applyCosmic(h, { type: 'impact', size: v }); }],
    colonies:      ['Self-sufficient settlements beyond Earth', h => h.colonies],
    inSpace:       ['People living beyond Earth', h => h.spacePeople],
    risk:          ['Self-destruction risk (% per century, while on one planet)', h => h.risk, (h, v) => h.risk = Math.max(0, v)],
    spaceDrive:    ['Drive to settle space (0 = never)', h => h.spaceDrive, (h, v) => h.spaceDrive = Math.max(0, v)],
    regionsSettled:['World regions with people (of 11)', h => h.regions.filter(r => r.pop > 0).length],
    gdp:           ['World GDP (trillion $; nations era)', h => inNations(h, w => w.gdp / 1e12)],
    emissions:     ['CO₂ emissions (Gt/yr; nations era)', h => inNations(h, w => w.emissions)],
    cleanEnergy:   ['Clean share of energy (%; nations era)', h => inNations(h, w => w.cleanShare)],
    cleanGrowth:   ['Clean-energy push (1 = trend)', h => N(h) ? N(h).cleanGrowth : 1, (h, v) => { if (N(h)) N(h).cleanGrowth = Math.max(0, v); }],
    carbonCapture: ['CO₂ pulled from the air (Gt/yr)', h => N(h) ? N(h).carbonCapture : 0, (h, v) => { if (N(h)) N(h).carbonCapture = Math.max(0, v); }],
    food:          ['World food supply ÷ need (nations era)', h => inNations(h, w => w.foodRatio, 1)],
    conflicts:     ['Countries at war (nations era)', h => inNations(h, w => w.conflicts)],
    forest:        ['Forest cover (% of land; nations era)', h => inNations(h, w => w.forest, 31), (h, v) => { if (N(h)) N(h).forest = Math.max(0, Math.min(60, v)); }],
  },
  scopes: {
    region: {
      list: h => h.phase === 'regions' ? h.regions : [],
      vars: {
        name:       ['Africa, Middle East, Europe, Central Asia, South Asia, East Asia, Southeast Asia, Australia & New Guinea, Pacific Islands, North & Central America, South America', (h, r) => r.name],
        pop:        ['Population (millions)', (h, r) => r.pop / 1e6, (h, r, v) => { r.pop = Math.max(0, v * 1e6); if (r.pop > 0) r.settled = true; }],
        tech:       ['Technology level', (h, r) => r.tech, (h, r, v) => Humanity.setRegionTech(r, v)],
        farming:    ['1 if farming', (h, r) => r.farming, (h, r, v) => r.farming = v ? 1 : 0],
        settled:    ['1 if people live here', (h, r) => r.settled ? 1 : 0],
        industrial: ['1 if industrialised', (h, r) => r.industrial ? 1 : 0],
        income:     ['Income per person ($)', (h, r) => r.income],
      },
    },
    country: {
      list: h => h.phase === 'nations' && h.nation ? h.nation.countries : [],
      vars: {
        name:         ['Country name', (h, c) => c.name],
        region:       ['Africa, Americas, Asia, Europe, Oceania', (h, c) => c.region],
        subregion:    ['e.g. "Western Europe"', (h, c) => c.sub],
        lat:          ['Latitude', (h, c) => c.lat],
        pop:          ['Population (millions)', (h, c) => c.pop / 1e6, (h, c, v) => c.pop = Math.max(0, v * 1e6)],
        gdpPerCap:    ['GDP per person ($)', (h, c) => c.gdpcap, (h, c, v) => { const f = Math.max(50, v) / c.gdpcap; c.gdpcap *= f; c.potential *= f; }],
        growth:       ['Economic growth last year (%)', (h, c) => c.growth * 100],
        clean:        ['Clean energy share (%)', (h, c) => c.clean * 100, (h, c, v) => c.clean = clamp(v / 100, 0, 1)],
        emissions:    ['CO₂ emissions (Mt/yr)', (h, c) => c.co2],
        food:         ['Food security (1 = 2025)', (h, c) => c.foodSec],
        stress:       ['Social stress (war risk above ~0.3)', (h, c) => c.stress],
        war:          ['1 at war, 0 at peace', (h, c) => c.war, (h, c, v) => { c.war = v ? 1 : 0; c.warYears = 0; }],
        localTemp:    ['Local mean temperature (°C)', (h, c) => c.localT],
        localWarming: ['Local warming vs pre-industrial (°C)', (h, c) => c.anomaly],
        birthRate:    ['Birth-rate multiplier', (h, c) => c.birthMult, (h, c, v) => c.birthMult = Math.max(0, v)],
        deathRate:    ['Death-rate multiplier', (h, c) => c.deathMult, (h, c, v) => c.deathMult = Math.max(0, v)],
      },
    },
  },
};

G.Vocab = { COSMOS, HUMANITY };
})(typeof window !== 'undefined' ? window : self);
