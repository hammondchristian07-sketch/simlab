// PEOPLE — humanity. One step is one year. Started by the World when Homo sapiens has evolved.
//
// The record: population by region (HYDE 3.3; McEvedy & Jones 1978; Maddison Project 2023; UN World Population
// Prospects 2024, medium variant to 2100), the dated events of prehistory and history, the measured death
// tolls of the great plagues and wars, ice-core climate (EPICA, Vostok; Osman et al. 2021), carbon dioxide
// (ice cores, Mauna Loa), income (Maddison) and life expectancy (Riley 2005; UN). Figures before about 1800
// are estimates and are rounded. After today nothing is recorded: the run follows UN projections to 2100 and
// an SSP2-4.5 emissions path (IPCC AR6), and holds level after that. Nothing is random: no plague or war
// happens that is not in the record or set by you.
// How fast things move: more people means more minds at work, so the gap between a cause and its effect
// shortens or lengthens with the number of people compared with the real number (Kremer 1993).
// Cause and effect: each region's numbers follow its own clock, which is set by the steps it has actually
// taken (settlement, farming, cities, iron, printing, science, industry, fertiliser...). A step that comes
// late makes everything after it late; a step that never comes stops the clock there.
(function (G) {
'use strict';
const { Graph, interp, dip } = G.Core;
const START = -297975, TODAY = 2025;                 // 300,000 years before 2025

// PEOPLE ON IVESKAAL (rule 14). The ten regions keep the Earth's measured record as the data they run on, but they are
// Iveskaal's continents now, and each event is told as Iveskaal's own.
const IVP = {
 "start": "A few tens of thousands of humans live in the Cradle, hunting and gathering, with fire, stone tools and speech",
 "ooa": "A small group leaves the south of the Cradle for its northern shore. Most people outside the Cradle will descend from them",
 "sas": "People follow the coasts of the Gold Sea into the White Reach",
 "sea": "People reach the nearer isles of the Stormreach",
 "sahul": "People cross open sea to the outer isles of the Stormreach: the first long voyages",
 "art": "The oldest known pictures of beasts and people are painted in caves in the Stormreach",
 "eas": "People settle the Emberlands",
 "eur": "People enter the Heartland",
 "cas": "People are living on the rim of the Deadland, the only part of it that feeds anyone",
 "nam": "With the seas low, a bridge of land and ice joins the far north to the Greatwood. People cross the Deep on foot",
 "sam": "People have reached the far south of the Greatwood",
 "holocene": "The ice age ends. The climate becomes warm and, unusually, steady",
 "farm-mea": "Farming: in the river country of the First Cities people begin to grow grain and to herd. Villages become permanent",
 "farm-eas": "Farming begins independently in the Emberlands, on the Wallow Plains and the Gold Mouths",
 "farm-sas": "Farming villages along the Pilgrim river in the White Reach",
 "farm-eur": "Farmers from the Cradle spread into the Heartland, bringing their crops and animals",
 "farm-sam": "Farming begins independently in the clearings of the Greatwood",
 "farm-nam": "Farming begins independently on the northern edges of the Greatwood",
 "farm-oce": "Farming begins independently on the outer isles of the Stormreach",
 "farm-cas": "Herding reaches the Springring, on the living rim of the Deadland",
 "farm-afr": "Farming begins independently in the south of the Cradle, and spreads across it",
 "farm-sea": "Farming spreads through the Stormreach, by boat from isle to isle",
 "c42": "A drought lasting generations strikes from the Cradle to the White Reach. Old kingdoms fall",
 "c12": "The coasts of the Gold Sea turn drier for more than a century",
 "c536": "A great eruption veils the sun for a year and a half; a second follows. The coldest decade in two thousand years, and harvests fail across the north",
 "c1257": "A volcano in the Smoking Isles erupts, among the largest eruptions people have seen. Cold summers follow everywhere",
 "c1315": "Three years of rain rot the crops of the Heartland: a great famine, in which perhaps one person in ten dies",
 "c1600": "A long cold: short summers, failed harvests and frozen rivers across the north for two generations",
 "c1783": "A fissure on the north coast of the Heartland pours out lava and poison gas for eight months; harvests fail across the continent",
 "c1815": "The largest eruption in memory, in the Stormreach. The next year has no summer",
 "c1876": "Three years of drought from the White Reach and the Emberlands to the Greatwood. Tens of millions starve",
 "cities": "The first cities rise in the Cradle: tens of thousands of people in one place, with temples, rulers, taxes and crafts",
 "writing": "Writing is invented in the First Cities, to keep accounts. History begins",
 "indus": "Planned cities with drains and standard weights rise along the Pilgrim river",
 "pyramid": "The greatest tomb in the Cradle is completed",
 "shang": "Bronze-working kingdoms on the Wallow Plains, and the first writing of the Emberlands",
 "iron": "Iron-working spreads from the Cradle. Tools and weapons become cheap",
 "bronzecollapse": "Within a few decades the bronze kingdoms of the Gold Sea fall: drought, earthquakes, raids and broken trade",
 "olmec": "The first cities of the Greatwood",
 "alphabet": "A script of two dozen letters that anyone can learn spreads along the Gold Sea",
 "axial": "Within a few centuries, in separate lands, teachers arise whose words will be remembered for thousands of years",
 "qin": "The Emberlands are united under one ruler",
 "rome": "One empire rules all the coasts of the Gold Sea. It and the empire of the Emberlands each hold about 60 million people",
 "jesus": "A teacher in the Cradle is put to death. The faith of his followers spreads across the Gold Sea",
 "paper": "Paper-making is recorded in the Emberlands",
 "antonine": "A plague kills millions in the Gold Sea empire",
 "romefall": "The western half of the Gold Sea empire ends",
 "justinian": "Plague kills tens of millions around the Gold Sea",
 "muhammad": "A prophet founds a new community of the faithful in the Cradle. Within a century it reaches from the Heartland to the White Reach",
 "anlushan": "A rebellion tears the empire of the Emberlands apart; millions die of war and famine",
 "gunpowder": "Black powder is discovered by alchemists in the Emberlands; printing from carved blocks is already in use",
 "mongols": "Riders from the rim of the Deadland conquer from the Emberlands to the Heartland. Perhaps 40 million die",
 "blackdeath": "A plague kills between a third and a half of the Heartland and the north of the Cradle within six years",
 "press": "Printing with movable metal type. Books become cheap and ideas travel fast",
 "columbus": "Ships from the Heartland cross the Deep and reach the Greatwood. Sickness and conquest kill most of its peoples; new crops go the other way and feed millions",
 "science": "Nature begins to be tested by experiment: the sun is put at the centre of the sky, and the paths of the two moons are measured",
 "thirty": "Thirty years of war: about 8 million die in the middle of the Heartland",
 "mingqing": "Famine, rebellion and conquest end a dynasty in the Emberlands; perhaps 25 million die",
 "industrial": "Engines that burn coal begin to drive machines, first in the Heartland. Incomes, flat for millennia, begin to climb, and carbon dioxide begins to build up in the air",
 "vaccine": "The first protection against a plague, by a deliberate mild dose of it",
 "rail": "The first public steam railway",
 "taiping": "A rebellion in the Emberlands: 20 to 30 million dead, the bloodiest civil war known",
 "germ": "It is shown that diseases are caused by living things too small to see. Clean water and sewers follow, and death rates begin a long fall",
 "electric": "Electric light and power; within a decade, engines small enough to drive a carriage",
 "flight": "The first powered flight",
 "haber": "Fertiliser is made from the air itself. It will grow the food of about half of all people",
 "ww1": "A war across the Heartland and beyond: about 20 million dead",
 "flu": "A sickness kills about 50 million people, some 2.5% of everyone alive, in two years",
 "antibiotics": "Medicines that kill infection are discovered, and are in wide use within twenty years",
 "ww2": "A second great war: 70 to 85 million dead, the deadliest ever fought",
 "nuclear": "Weapons are built that could destroy every city there is",
 "computer": "The first general-purpose calculating engines",
 "chinafamine": "A great famine in the Emberlands: 15 to 45 million deaths",
 "green": "New high-yield grains, with fertiliser and irrigation, more than double harvests",
 "moon": "People walk on Maaren, the larger moon",
 "smallpox": "The oldest plague of all is declared wiped out",
 "web": "A net of talking engines joins every land",
 "covid": "A new sickness circles the world: about 20 to 27 million deaths. A protection is made within a year",
 "ai": "Engines that write and reason in ordinary speech come into everyday use"
};
const REGIONS = [
  { id: 'AFR', name: 'the southern Cradle', earth: 'Africa south of the Sahara', color: '#e0a23a' }, { id: 'MEA', name: 'the northern Cradle', earth: 'Middle East and North Africa', color: '#d9d06a' },
  { id: 'EUR', name: 'the Heartland', earth: 'Europe', color: '#6f9be8' }, { id: 'CAS', name: 'the Deadland', earth: 'Central Asia', color: '#b08ad6' }, { id: 'SAS', name: 'the White Reach', earth: 'South Asia', color: '#e8845c' },
  { id: 'EAS', name: 'the Emberlands', earth: 'East Asia', color: '#e25c6a' }, { id: 'SEA', name: 'the Stormreach', earth: 'South-East Asia', color: '#4fc0a8' }, { id: 'OCE', name: 'the outer Stormreach', earth: 'Australia and the Pacific', color: '#58b6dd' },
  { id: 'NAM', name: 'the northern Greatwood', earth: 'North and Central America', color: '#8fc45a' }, { id: 'SAM', name: 'the southern Greatwood', earth: 'South America', color: '#3f9f5f' }];
const RID = REGIONS.map(r => r.id), OLD = ['AFR', 'MEA', 'EUR', 'CAS', 'SAS', 'EAS', 'SEA'];
function regionOfCountry(c) {
  if (c.r) return c.r;      // Iveskaal's lands say which region's record they follow
  const s = c.sub || '', r = c.region || '';
  if (s === 'Northern Africa' || s === 'Western Asia') return 'MEA'; if (r === 'Africa') return 'AFR'; if (r === 'Europe') return 'EUR';
  if (s === 'Central Asia') return 'CAS'; if (s === 'Southern Asia') return 'SAS'; if (s === 'Eastern Asia') return 'EAS'; if (s === 'South-Eastern Asia') return 'SEA';
  if (r === 'Oceania') return 'OCE'; if (s === 'South America') return 'SAM'; if (r === 'Americas') return 'NAM'; return null;
}
// ---- population, millions. Columns are years (negative = BCE). ------------------------------------------
const YEARS = [-10000, -5000, -3000, -1000, 1, 1000, 1500, 1700, 1800, 1900, 1950, 2000, 2025, 2050, 2100, 2200, 2300];
const POP = {
  AFR: [0.6, 1.5, 3, 6, 14, 30, 50, 60, 68, 95, 180, 670, 1290, 2200, 3400, 3300, 3100],
  MEA: [0.5, 3, 8, 15, 40, 33, 30, 30, 33, 55, 105, 380, 600, 790, 950, 900, 850],
  EUR: [0.4, 2, 5, 14, 34, 40, 84, 125, 195, 420, 549, 727, 745, 703, 592, 560, 540],
  CAS: [0.1, 0.3, 0.6, 1.5, 3, 4, 5, 5, 6, 11, 18, 55, 83, 100, 115, 110, 105],
  SAS: [0.6, 4, 10, 30, 62, 77, 110, 165, 200, 290, 493, 1390, 2060, 2480, 2530, 2300, 2150],
  EAS: [0.6, 4, 12, 35, 65, 80, 125, 165, 365, 510, 670, 1500, 1650, 1500, 870, 780, 740],
  SEA: [0.3, 1, 2, 5, 9, 14, 20, 26, 32, 82, 165, 525, 695, 780, 720, 660, 620],
  OCE: [0.4, 0.6, 0.8, 1, 1.2, 1.6, 2.2, 2.3, 2, 6, 13, 31, 46, 58, 70, 68, 65],
  NAM: [0.2, 0.8, 1.5, 4, 10, 16, 25, 9, 16, 106, 228, 487, 610, 690, 730, 700, 670],
  SAM: [0.2, 0.6, 1.2, 3, 7, 12, 20, 5, 9, 41, 114, 349, 438, 490, 425, 400, 380],
};
// before farming: the year each region was first settled (see the events) and a few thousand people then
const EARLY = { AFR: [[START, 0.03], [-200000, 0.08], [-100000, 0.15], [-50000, 0.3]], MEA: [[-68000, 0.002]], SAS: [[-63000, 0.002]], SEA: [[-58000, 0.002]], OCE: [[-48000, 0.002]], EAS: [[-43000, 0.002]], EUR: [[-43000, 0.002]], CAS: [[-38000, 0.002]], NAM: [[-14000, 0.002]], SAM: [[-12500, 0.002]] };
// ---- the natural climate of the last 300,000 years: global temperature vs the pre-industrial (°C) --------
const ICE = [[-298000, -3], [-270000, -5], [-243000, -0.5], [-225000, -4], [-200000, -1.5], [-190000, -4], [-140000, -6], [-129000, 0.3], [-125000, 1], [-115000, -2], [-87000, -2.5], [-65000, -5], [-50000, -4], [-30000, -5],
  [-19000, -6], [-12700, -3], [-10900, -4], [-9700, -1], [-8000, -0.3], [-6000, 0.2], [-3000, 0.1], [1750, 0]];
const CYCLE = 117300;                                  // from one warm period (129,000 years ago) to the next
// ---- what industry has done and (on the SSP2-4.5 path) will do to the air: CO2 above its natural level, ppm
const EXCESS = [[1750, 0], [1850, 7], [1900, 18], [1950, 33], [1975, 53], [2000, 91], [2025, 147], [2050, 225], [2100, 322], [2200, 360], [2300, 350], [3000, 200], [12000, 100], [102000, 25], [500000, 0]];
const GDP = [[-10000, 700], [1, 800], [1000, 800], [1500, 1000], [1820, 1100], [1870, 1500], [1913, 2500], [1950, 3300], [1973, 6100], [2000, 9900], [2022, 17000], [2050, 30000], [2100, 60000], [2300, 60000]];
const LIFEEXP = [[-10000, 28], [1800, 29], [1870, 30], [1913, 34], [1950, 46], [1975, 59], [2000, 66.5], [2023, 73.3], [2050, 77], [2100, 82], [2300, 82]];

const ALL = w => Object.fromEntries(RID.map(r => [r, w]));
// ---- the record of events ------------------------------------------------------------------------------
// settle / farm: the region this step belongs to. clock: one of the steps that set the pace of everything after.
// hit: share of each region's people lost, then onset and recovery in years (measured or estimated death tolls).
const REC = [
  { id: 'start', open: true, y: START, icon: '🧍', big: true, text: 'A few tens of thousands of Homo sapiens live in Africa, hunting and gathering, with fire, stone tools and (at some point not yet known) language' },
  { id: 'ooa', y: -68000, kind: 'caused', after: 'start', settle: 'MEA', icon: '👣', big: true, text: 'Out of Africa: a small group crosses into Arabia. Everyone outside Africa today descends mostly from this dispersal (earlier ones left little trace)' },
  { id: 'sas', y: -63000, kind: 'caused', after: 'ooa', settle: 'SAS', icon: '👣', text: 'People spread along the coasts into South Asia' },
  { id: 'sea', y: -58000, kind: 'caused', after: 'sas', settle: 'SEA', icon: '👣', text: 'People reach South-East Asia' },
  { id: 'sahul', y: -48000, kind: 'caused', after: 'sea', settle: 'OCE', icon: '🛶', big: true, text: 'People cross open sea to Australia and New Guinea: the first long voyages' },
  { id: 'art', y: -49000, kind: 'caused', after: 'sea', icon: '🎨', text: 'The oldest known pictures of animals and people are painted in caves in Sulawesi' },
  { id: 'eas', y: -43000, kind: 'caused', after: 'sea', settle: 'EAS', icon: '👣', text: 'People settle East Asia' },
  { id: 'eur', y: -43000, kind: 'caused', after: 'ooa', settle: 'EUR', icon: '👣', big: true, text: 'People enter Europe, home of the Neanderthals, who are gone within about 5,000 years. A little of their DNA lives on in us' },
  { id: 'cas', y: -38000, kind: 'caused', after: 'ooa', settle: 'CAS', icon: '👣', text: 'People are living across Central Asia and Siberia' },
  { id: 'nam', y: -14000, kind: 'caused', after: 'eas', settle: 'NAM', cond: p => p.sea < -40, icon: '👣', big: true, text: 'With the seas low, Siberia and Alaska are joined by land. People cross into the Americas (footprints in New Mexico may be several thousand years older)' },
  { id: 'sam', y: -12500, kind: 'caused', after: 'nam', settle: 'SAM', icon: '👣', text: 'People have reached the south of South America (Monte Verde, Chile)' },
  { id: 'holocene', open: true, y: -9700, icon: '🌤️', big: true, text: 'The ice age ends. The climate becomes warm and, unusually, steady: the Holocene' },
  { id: 'farm-mea', y: -9500, kind: 'caused', after: 'holocene', needs: ['ooa'], farm: 'MEA', icon: '🌾', big: true, text: 'Farming: in the Fertile Crescent people begin to grow wheat and barley and to herd sheep and goats. Villages become permanent' },
  { id: 'farm-eas', y: -7000, kind: 'caused', after: 'holocene', needs: ['eas'], farm: 'EAS', icon: '🌾', text: 'Farming begins independently in China: millet on the Yellow River, rice on the Yangtze' },
  { id: 'farm-sas', y: -7000, kind: 'caused', after: 'holocene', needs: ['sas'], farm: 'SAS', icon: '🌾', text: 'Farming villages in South Asia (Mehrgarh)' },
  { id: 'farm-eur', y: -6500, kind: 'caused', after: 'farm-mea', needs: ['eur'], farm: 'EUR', icon: '🌾', text: 'Farmers from Anatolia spread into Europe, bringing their crops and animals' },
  { id: 'farm-sam', y: -5000, kind: 'caused', after: 'holocene', needs: ['sam'], farm: 'SAM', icon: '🥔', text: 'Farming begins independently in the Andes: potatoes, quinoa, llamas' },
  { id: 'farm-nam', y: -5000, kind: 'caused', after: 'holocene', needs: ['nam'], farm: 'NAM', icon: '🌽', text: 'Farming begins independently in Mexico: maize, beans and squash' },
  { id: 'farm-oce', y: -5000, kind: 'caused', after: 'holocene', needs: ['sahul'], farm: 'OCE', icon: '🍌', text: 'Farming begins independently in the New Guinea highlands: taro and bananas' },
  { id: 'farm-cas', y: -5000, kind: 'caused', after: 'farm-mea', needs: ['cas'], farm: 'CAS', icon: '🐎', text: 'Farming and herding reach Central Asia; on the steppe the horse is tamed' },
  { id: 'farm-afr', y: -3000, kind: 'caused', after: 'holocene', farm: 'AFR', icon: '🌾', text: 'Farming begins independently in West Africa and the Sahel: sorghum, millet, yams. Bantu-speaking farmers later carry it across the continent' },
  { id: 'farm-sea', y: -3000, kind: 'caused', after: 'farm-eas', needs: ['sea'], farm: 'SEA', icon: '🌾', text: 'Rice farming spreads into South-East Asia, and by canoe into the Pacific' },
  { id: 'c42', y: -2200, kind: 'chance', name: '4.2-thousand-year drought', harvest: { MEA: 0.25, SAS: 0.25, EAS: 0.15 }, dur: 100, icon: '🏜️', text: 'A drought lasting generations strikes from Egypt to the Indus (the "4.2 ka event"; how widespread it was is debated). The Akkadian empire and Egypt\'s Old Kingdom fall apart' },
  { id: 'c12', y: -1200, kind: 'chance', name: 'Late Bronze Age drought', harvest: { MEA: 0.2 }, dur: 150, icon: '🏜️', text: 'The eastern Mediterranean turns drier for more than a century' },
  { id: 'c536', y: 536, kind: 'chance', name: 'Volcanic winter of 536', harvest: { EUR: 0.3, MEA: 0.3, EAS: 0.25, CAS: 0.25 }, dur: 9, icon: '🌫️', text: 'A great eruption veils the Sun for a year and a half; a second follows in 540. The coldest decade in 2,000 years, and harvests fail across the north' },
  { id: 'c1257', y: 1257, kind: 'chance', name: 'Samalas eruption', harvest: ALL(0.12), dur: 2, icon: '🌋', text: 'The Samalas volcano in Indonesia erupts, among the largest eruptions of the last 10,000 years. Cold summers follow worldwide' },
  { id: 'c1315', y: 1315, kind: 'chance', name: 'Rains of 1315', harvest: { EUR: 0.3 }, dur: 3, icon: '🌧️', text: 'Three years of rain rot the crops of northern Europe: the Great Famine, in which perhaps one person in ten dies' },
  { id: 'c1600', y: 1590, kind: 'chance', name: 'Little Ice Age cold', harvest: { EUR: 0.1, EAS: 0.12, CAS: 0.1 }, dur: 70, icon: '❄️', text: 'The coldest stretch of the Little Ice Age: short summers, failed harvests and frozen rivers across the north for two generations' },
  { id: 'c1783', y: 1783, kind: 'chance', name: 'Laki eruption', harvest: { EUR: 0.15 }, dur: 2, icon: '🌋', text: 'The Laki fissure in Iceland pours out lava and poison gas for eight months; harvests fail across Europe' },
  { id: 'c1815', y: 1815, kind: 'chance', name: 'Tambora eruption', harvest: ALL(0.12), dur: 2, icon: '🌋', text: 'Tambora erupts, the largest eruption in recorded history. 1816 is the "year without a summer"' },
  { id: 'c1876', y: 1876, kind: 'chance', name: 'Drought of 1876', harvest: { SAS: 0.3, EAS: 0.3, SAM: 0.2, AFR: 0.15 }, dur: 3, icon: '🏜️', text: 'A great El Niño brings three years of drought from India and China to Brazil. Thirty to fifty million people starve' },
  { id: 'cities', y: -3500, kind: 'caused', after: 'farm-mea', clock: true, icon: '🏛️', big: true, name: 'First cities', text: 'The first cities: Uruk in Mesopotamia holds tens of thousands of people, with temples, rulers, taxes and specialised crafts' },
  { id: 'writing', y: -3300, kind: 'caused', after: 'cities', icon: '✍️', big: true, name: 'Writing', text: 'Writing is invented in Sumer, to keep accounts, and soon after in Egypt. History begins' },
  { id: 'indus', y: -2600, kind: 'caused', after: 'farm-sas', icon: '🏛️', text: 'Planned cities with drains and standard weights rise along the Indus' },
  { id: 'pyramid', y: -2560, kind: 'caused', after: 'writing', icon: '🔺', text: 'The Great Pyramid of Giza is completed' },
  { id: 'shang', y: -1600, kind: 'caused', after: 'farm-eas', icon: '🏛️', text: 'Bronze-working kingdoms on the Yellow River (the Shang), and the first Chinese writing' },
  { id: 'iron', y: -1200, kind: 'caused', after: 'cities', clock: true, icon: '⚒️', big: true, name: 'Iron', text: 'Iron-working spreads from Anatolia. Tools and weapons become cheap' },
  { id: 'bronzecollapse', emergent: true, y: -1177, kind: 'caused', after: 'cities', name: 'Bronze Age collapse', hit: { MEA: 0.12 }, onset: 50, rec: 300, icon: '🔥', text: 'Within a few decades the Bronze Age kingdoms of the eastern Mediterranean fall: drought, earthquakes, raids and broken trade' },
  { id: 'olmec', y: -1200, kind: 'caused', after: 'farm-nam', icon: '🗿', text: 'The first cities of the Americas (the Olmec in Mexico; Caral in Peru is older still)' },
  { id: 'alphabet', y: -1050, kind: 'caused', after: 'writing', icon: '🔤', text: 'The Phoenician alphabet: two dozen letters anyone can learn. Greek, Latin, Hebrew and Arabic scripts descend from it' },
  { id: 'axial', y: -500, kind: 'caused', after: 'iron', icon: '📜', big: true, text: 'Within a few centuries, in separate lands: Confucius, the Buddha, the Hebrew prophets, the Greek philosophers' },
  { id: 'qin', y: -221, kind: 'caused', after: 'shang', icon: '🏯', text: 'China is unified under one emperor (the Qin, then the Han)' },
  { id: 'rome', y: -27, kind: 'caused', after: 'iron', icon: '🏛️', text: 'Rome rules the whole Mediterranean. Rome and Han China each hold about 60 million people' },
  { id: 'jesus', y: 30, kind: 'caused', after: 'rome', name: 'Jesus of Nazareth', icon: '✝️', text: 'Jesus of Nazareth preaches in Roman Judaea and is crucified. His followers\' faith becomes Christianity' },
  { id: 'paper', y: 105, kind: 'caused', after: 'qin', icon: '📄', text: 'Paper-making is recorded at the Han court' },
  { id: 'antonine', y: 165, kind: 'caused', after: 'rome', name: 'Antonine Plague', hit: { EUR: 0.08, MEA: 0.08 }, onset: 15, rec: 80, icon: '☠️', text: 'The Antonine Plague (probably smallpox) kills perhaps 5 to 10 million in the Roman Empire' },
  { id: 'romefall', emergent: true, y: 476, kind: 'caused', after: 'rome', icon: '🏚️', text: 'The western Roman Empire ends' },
  { id: 'justinian', y: 541, kind: 'caused', after: 'rome', name: 'Plague of Justinian', hit: { EUR: 0.22, MEA: 0.22 }, onset: 8, rec: 200, icon: '☠️', big: true, text: 'The Plague of Justinian: bubonic plague kills tens of millions around the Mediterranean (how many is debated)' },
  { id: 'muhammad', y: 622, kind: 'caused', after: 'axial', name: 'Muhammad', icon: '☪️', text: 'Muhammad founds the first Muslim community at Medina. Within a century Islam reaches from Spain to India' },
  { id: 'anlushan', emergent: true, y: 755, kind: 'caused', after: 'qin', name: 'An Lushan Rebellion', hit: { EAS: 0.15 }, onset: 8, rec: 100, icon: '⚔️', text: 'The An Lushan Rebellion tears Tang China apart; millions die of war and famine' },
  { id: 'gunpowder', y: 850, kind: 'caused', after: 'paper', icon: '🧨', text: 'Gunpowder is discovered by Chinese alchemists; woodblock printing is already in use' },
  { id: 'mongols', emergent: true, y: 1206, kind: 'caused', after: 'farm-cas', name: 'Mongol conquests', hit: { EAS: 0.25, CAS: 0.3, MEA: 0.12, EUR: 0.03 }, onset: 60, rec: 150, icon: '🏹', big: true, text: 'Genghis Khan unites the Mongols. Their conquests, from Korea to Hungary, kill perhaps 40 million' },
  { id: 'blackdeath', y: 1347, kind: 'caused', after: 'mongols', name: 'Black Death', hit: { EUR: 0.4, MEA: 0.33, CAS: 0.2, EAS: 0.1, SAS: 0.03 }, onset: 6, rec: 150, icon: '☠️', big: true, text: 'The Black Death: plague kills between a third and a half of Europe and the Middle East within six years' },
  { id: 'press', y: 1450, kind: 'caused', after: 'paper', clock: true, name: 'Printing press', icon: '🖨️', big: true, text: 'Printing with movable metal type (Gutenberg). Books become cheap and ideas travel fast' },
  { id: 'columbus', y: 1492, kind: 'caused', after: 'press', name: 'Columbian exchange', hit: { NAM: 0.85, SAM: 0.8 }, onset: 120, rec: 280, icon: '⛵', big: true, text: 'Ships from Europe reach the Americas (Columbus). Smallpox, measles and conquest kill most of the native peoples; maize and potatoes go the other way and feed the Old World' },
  { id: 'science', y: 1543, kind: 'caused', after: 'press', clock: true, name: 'Scientific Revolution', icon: '🔭', big: true, text: 'The Scientific Revolution: Copernicus puts the Sun at the centre; Galileo, Kepler and Newton follow. Nature is tested by experiment' },
  { id: 'thirty', emergent: true, y: 1618, kind: 'caused', after: 'press', name: 'Thirty Years\' War', hit: { EUR: 0.05 }, onset: 30, rec: 80, icon: '⚔️', text: 'The Thirty Years\' War: about 8 million die in central Europe' },
  { id: 'mingqing', emergent: true, y: 1630, kind: 'caused', after: 'gunpowder', name: 'Fall of the Ming', hit: { EAS: 0.15 }, onset: 30, rec: 80, icon: '⚔️', text: 'Famine, rebellion and conquest end the Ming dynasty in China; perhaps 25 million die' },
  { id: 'industrial', y: 1760, kind: 'caused', after: 'science', clock: true, name: 'Industrial Revolution', icon: '🏭', big: true, text: 'The Industrial Revolution begins in Britain: steam engines burn coal to drive machines. Incomes, flat for millennia, begin to climb, and carbon dioxide with them' },
  { id: 'engines', y: 1790, kind: 'caused', after: 'industrial', cond: p => !!p.manaFound, name: 'Mana engines', icon: '⚙️', big: true, text: 'Machines are built that run on mana crystal dug from the veins, with no trained hand to guide them. Lands on the veins have power; lands far from them go on burning coal. The digging is deadly: tunnels collapse, and too much mana in the body brings crystal sickness, where the veins glow under the skin, then fever, then the body hardens. And a seam, once dug out, is gone', src: 'the written canon' },
  { id: 'vaccine', y: 1796, kind: 'caused', after: 'science', name: 'Vaccination', icon: '💉', text: 'The first vaccine (Jenner, against smallpox)' },
  { id: 'rail', y: 1825, kind: 'caused', after: 'industrial', icon: '🚂', text: 'The first public steam railway' },
  { id: 'taiping', emergent: true, y: 1850, kind: 'caused', after: 'qin', name: 'Taiping Rebellion', hit: { EAS: 0.06 }, onset: 14, rec: 50, icon: '⚔️', text: 'The Taiping Rebellion in China: 20 to 30 million dead, the bloodiest civil war in history' },
  { id: 'germ', y: 1861, kind: 'caused', after: 'vaccine', name: 'Germ theory', icon: '🔬', big: true, text: 'Germ theory (Pasteur, Koch): diseases are caused by microbes. Clean water, sewers and antisepsis follow, and death rates begin a long fall' },
  { id: 'electric', y: 1879, kind: 'caused', after: 'industrial', clock: true, name: 'Electricity', icon: '💡', big: true, text: 'Electric light and power; within a decade the petrol engine and the car' },
  { id: 'flight', y: 1903, kind: 'caused', after: 'electric', icon: '✈️', text: 'The first powered aeroplane flight (the Wright brothers)' },
  { id: 'haber', y: 1909, kind: 'caused', after: 'electric', clock: true, name: 'Haber-Bosch process', icon: '🧪', big: true, text: 'The Haber-Bosch process makes fertiliser from the nitrogen of the air. It now grows the food of about half of humanity' },
  { id: 'ww1', emergent: true, y: 1914, kind: 'caused', after: 'rail', name: 'First World War', hit: { EUR: 0.035, MEA: 0.03 }, onset: 4, rec: 30, icon: '⚔️', big: true, text: 'The First World War: about 20 million dead' },
  { id: 'flu', y: 1918, kind: 'caused', after: 'ww1', name: '1918 influenza', hit: { ...ALL(0.02), SAS: 0.05, AFR: 0.03 }, onset: 2, rec: 20, icon: '☠️', big: true, text: 'The 1918 influenza pandemic kills about 50 million people, some 2.5% of humanity, in two years' },
  { id: 'antibiotics', y: 1928, kind: 'caused', after: 'germ', name: 'Antibiotics', icon: '💊', text: 'Penicillin is discovered (Fleming); antibiotics are in wide use by the 1940s' },
  { id: 'ww2', emergent: true, y: 1939, kind: 'caused', after: 'ww1', name: 'Second World War', hit: { EUR: 0.07, EAS: 0.035, SEA: 0.02 }, onset: 6, rec: 30, icon: '⚔️', big: true, text: 'The Second World War: 70 to 85 million dead, the deadliest war in history' },
  { id: 'nuclear', y: 1945, kind: 'caused', after: 'electric', name: 'Nuclear weapons', icon: '☢️', big: true, text: 'The first nuclear weapons are built and used. For the first time people can destroy their own civilisation' },
  { id: 'computer', y: 1946, kind: 'caused', after: 'electric', icon: '🖥️', text: 'The first general-purpose electronic computers' },
  { id: 'chinafamine', emergent: true, y: 1959, kind: 'caused', after: 'ww2', name: 'Great Chinese Famine', hit: { EAS: 0.04 }, onset: 3, rec: 10, icon: '🥀', text: 'The Great Chinese Famine: 15 to 45 million deaths' },
  { id: 'green', y: 1965, kind: 'caused', after: 'haber', clock: true, name: 'Green Revolution', icon: '🌾', big: true, text: 'The Green Revolution: new high-yield wheat and rice, with fertiliser and irrigation, more than double harvests in Asia and Latin America' },
  { id: 'moon', y: 1969, kind: 'caused', after: 'flight', needs: ['computer'], icon: '🌕', big: true, text: 'People walk on the Moon (Apollo 11)' },
  { id: 'smallpox', y: 1980, kind: 'caused', after: 'vaccine', needs: ['flight'], icon: '🎉', text: 'Smallpox, which killed about 300 million people in the 20th century alone, is declared wiped out' },
  { id: 'web', y: 1991, kind: 'caused', after: 'computer', clock: true, name: 'Internet', icon: '🌐', big: true, text: 'The World Wide Web opens the internet to everyone' },
  { id: 'covid', y: 2020, kind: 'caused', after: 'flight', name: 'COVID-19', hit: ALL(0.003), onset: 2, rec: 5, icon: '😷', text: 'The COVID-19 pandemic: about 20 to 27 million excess deaths. Vaccines are made within a year' },
  { id: 'ai', y: 2022, kind: 'caused', after: 'web', clock: true, icon: '🤖', text: 'Machines that write and reason in ordinary language come into everyday use' },
  { id: 'today', y: TODAY, open: true, icon: '📍', big: true, text: 'Today. From here on there is no record: only projections, and chance' },
];
const SOURCES = ['Mana among people: a core forms in a soul about five hundred lives old, so about four people in ten have one, of any race; discovery emerges where enough cored people live together on a vein; a fifth of the cored are trained; magic costs the pool, then life force, then the mind; engines burn crystal, which runs out; mana-rich lands run on mana and mana-poor lands on fuel', 'Population: HYDE 3.3 (Klein Goldewijk et al. 2023); McEvedy & Jones 1978; Maddison Project 2023; UN World Population Prospects 2024 (medium variant, to 2100)', 'Prehistory dates: Hublin et al. 2017 (Jebel Irhoud); Clarkson et al. 2017; Oktaviana et al. 2024; Dillehay 2015; Larson et al. 2014 (origins of farming)', 'Death tolls: Our World in Data; Johnson & Mueller 2002 (1918 influenza); Benedictow 2004 (Black Death); Koch et al. 2019 (the Americas after 1492); WHO 2022 and The Economist (COVID-19 excess deaths)', 'Ice-age climate: EPICA 2004; Osman et al. 2021; sea level: Lambeck et al. 2014', 'Carbon dioxide and warming: ice cores and NOAA Mauna Loa; IPCC AR6 (2021), SSP2-4.5 for the future', 'Income: Maddison Project 2023. Life expectancy: Riley 2005; UN WPP 2024', 'Population and the pace of invention: Kremer 1993', 'Climate shocks: Büntgen et al. 2016; Sigl et al. 2015 (eruptions of 536, 1257, 1815); Davis 2001 (the droughts of 1876-78); Weiss 2016 (4.2 ka)'];
const SETTINGS = [];
// real kernel of all real shocks on region r at record year y (used to take them out of the measured table)
const realHits = REC.filter(d => d.hit);
function kernel(list, r, y) { let k = 1; for (const s of list) { const d = s.hit[r]; if (d) k *= dip(y - s.y, d, s.onset, s.rec); } return k; }
const TOBA = { y: TODAY - 74000, hit: ALL(0.1), onset: 5, rec: 300 };
const REAL = [...realHits, TOBA];
let BASE = null;
function base() {
  if (BASE) return BASE; BASE = {};
  const real = [...realHits, TOBA];
  for (const r of RID) { const rows = [...EARLY[r], ...YEARS.map((y, i) => [y, POP[r][i]])]; BASE[r] = rows.map(([y, v]) => [y, v / kernel(real, r, y)]); }
  return BASE;
}
function natural(y) { if (y <= 1750) return interp(ICE, y); const k = y - 1750; if (k < 50000) return 0; const ph = -129000 + ((k - 50000) % CYCLE); return interp(ICE, ph) * Math.min(1, (k - 50000) / 5000) - 0.3 * 0; }

function create(W, o) {
  o = o || {};
  const U = W.U, bornT = W.callPeople;
  const p = { W, U, born: bornT, y: START, step: 0, alive: true, ended: null, shocks: [], regions: {}, history: [], settings: {}, seenHaz: 0, popMarks: {}, peak: 0 };
  for (const s of SETTINGS) p.settings[s.id] = o.settings && o.settings[s.id] != null ? +o.settings[s.id] : s.def;
  p.shift = bornT - (U.NOW - 300000);                    // how late (or early) people appeared, compared with the real Earth
  p.tOf = y => bornT + (y - START);                       // the Universe's clock
  p.yearOf = t => START + (t - bornT);
  p.label = y => fmtYear(p, y);
  for (const r of REGIONS) p.regions[r.id] = { id: r.id, name: r.name, pop: 0, settled: r.id === 'AFR', farming: false, clock: START, anchors: [[START, START]] };
  const defs = REC.map(d => ({ ...d, t: d.y }));
  // on Iveskaal the record is told as Iveskaal's own (the measured figures underneath are still the Earth's)
  if (W.chosen) for (const d of defs) if (IVP[d.id]) d.text = IVP[d.id];
  p.g = Graph(p, defs, { name: 'people', prevent: o.prevent, start: START, rate: s => s.rate });
  for (const r of RID) Object.assign(p.regions[r], { ley: 0.3, cored: 0, mana: null, mages: 0 });
  p.manaShare = 0; p.manaPower = 0;
  const g = p.g;
  // every step is a cause: record when it happened, for the clocks
  for (const d of g.defs) { const fx0 = d.fx; d.fx = (sim, t) => {
    if (d.settle) { const R = p.regions[d.settle]; R.settled = true; R.anchors = [[t, d.y]]; R.clock = d.y; }
    if (d.farm) { p.regions[d.farm].farming = true; p.regions[d.farm].anchors.push([t, d.y]); }
    if (d.clock) for (const r of RID) p.regions[r].anchors.push([t, d.y]);
    if (d.hit) p.shocks.push({ y: t, hit: d.hit, onset: d.onset, rec: d.rec });
    if (d.harvest && p.agents) p.agents.climate.push({ y: t, dur: d.dur, cut: d.harvest });
    if (p.agents && (d.hit || d.harvest || d.emergent)) { const rd = G.Agents.reading(p, Object.keys(d.hit || d.harvest || {}).length ? Object.keys(d.hit || d.harvest) : RID); if (rd) g.log[g.log.length - 1].reading = rd; }
    if (fx0) fx0(sim, t);
  }; }
  const clockDefs = {}; for (const r of RID) clockDefs[r] = g.defs.filter(d => d.clock || d.farm === r);
  p.nextClock = r => { const l = clockDefs[r]; while (l.length && g.fired[l[0].id] != null) l.shift(); return l[0]; };
  if (o.parentDiv) g.diverge(Math.max(START, p.yearOf(o.parentDiv.at)), 'the World differs: ' + o.parentDiv.cause);
  if (Math.abs(p.shift) > 0.5) g.diverge(START, 'people appeared at a different time');
  if (o.lands && G.Agents) p.agents = G.Agents.create(p, o.lands, o.seed, o.sea, o.races);
  g.fire('start', START);
  if (W.soulsMade) { const old = o.souls || (o.sea && o.sea.cycle > 1 ? { hist: soulSettled(SOUL.POOL, 0.3, SOUL.LOST), total: SOUL.POOL } : null);
    p.souls = { hist: old ? old.hist.slice() : new Array(SOUL.NB).fill(0), total: old ? old.total : 0, made: 0, lostAll: 0, lostYear: 0, mean: 0 };
    { let a = 0; for (let i = 0; i < SOUL.NB; i++) a += (i + 0.5) * SOUL.BIN * p.souls.hist[i]; p.souls.mean = old ? a / old.total : 0; }
    g.note(START, '🕯️', old ? `As human minds wake, full souls come with them, and they are not new. ${fmtPop(old.total)} souls came through the blink from the cycles before, with about ${Math.round(p.souls.mean)} lives behind each of them. They wait in the river to be born. None of them remembers` : 'As human minds wake, full souls come with them. These are the first people of the first cycle, so every soul is new: made by Souls and Making, with no lives behind it', { kind: 'caused', big: true, why2: old ? 'souls are not unmade by a reset' : 'souls were made after the war in heaven' }); }
  state(p);
  return p;
}
function fmtYear(p, y) {
  if (Math.abs(p.shift) > 0.5) return 'year ' + Math.round(y - START).toLocaleString('en-US') + ' of the people';
  y = Math.round(y); const a = Math.abs(y);
  if (y > 0) return y < 10000 ? String(y) : y.toLocaleString('en-US') + ' CE';
  if (a >= 12000) return (a + TODAY >= 1e6 ? ((a + TODAY) / 1e6).toFixed(2) + ' million' : Math.round((a + TODAY) / 1000).toLocaleString('en-US') + ',000') + ' years ago';
  return a.toLocaleString('en-US') + ' BCE';
}
// MANA among people (rule 15, from the written canon). Using mana takes a core, and a core does not come from blood. It
// is a knot that forms in a soul once the soul is old enough (CORE.LIVES lives), with a mark on the body to show it.
// Souls are reborn anywhere, so cores fall on every race and every land alike. How many people have one is simply the
// share of souls that old: about four in ten once the ages have settled, far fewer while the world's souls are young.
// Mana is discovered (no date is set) where enough cored people live together on a vein to find out what they can do.
// After that it takes training: a fifth of the cored, in time, as teachers train pupils.
// POOL0: the pool of a newly trained person, in units of an ordinary year's asking. VEIN: what living on a vein adds.
// TRAIN: what two thousand years of teaching adds. BURN: share of the trained who die early each year, per unit
// overdrawn. MIND: share whose minds break each year at ordinary asking (it rises with the square of what is asked).
// LEVER: one trained person does the work of this many. All are the simulation's own numbers.
const COST = { POOL0: 0.3, VEIN: 3, TRAIN: 0.5, BURN: 0.03, MIND: 0.002, LEVER: 12 };
const CORE = { LIVES: 500, NOTICE: 5000, TRAINED: 0.2 };
// SOULS (rule 13). Every person is born with a soul, and at death it goes down the river and is born again. Each life
// adds one to a soul's age, and a hard life adds up to one more. With death wild, LOST of every thousand deaths miss
// the river: those souls drift to the dark sea and are gone for good, and a new soul has to be made in their place.
// So old souls are the ones that have not yet been lost. The pool is kept as a count of souls in each band of age
// (BIN lives wide). Souls are not unmade by a reset: the pool is handed on from one cycle to the next.
const SOUL = { LOST: 0.002, BIN: 25, NB: 80, POOL: 1.03e10 };
// where the ages settle when the same life is lived over and over: each band holds a fixed share of the one before
function soulSettled(total, hard, lost) { const adv = (1 + hard) / SOUL.BIN, r = adv / (adv + lost), h = []; let s = 0; for (let i = 0; i < SOUL.NB; i++) { h[i] = i < SOUL.NB - 1 ? Math.pow(r, i) : Math.pow(r, i) / (1 - r); s += h[i]; } return h.map(x => x * total / s); }
function souls(p) {
  const S = p.souls; if (!S) return; const y = p.y, dt = Math.max(1, y - (S.y ?? y)); S.y = y;
  const life = p.lifeExp || 30, hard = Math.max(0, Math.min(1, (45 - life) / 30)), lost = p.W.wildDeath ? SOUL.LOST : 0;
  if (p.pop > S.total) { const made = p.pop - S.total; S.hist[0] += made; S.made += made; S.total = p.pop; }      // more people than souls: new ones are made
  if (!(S.total > 0)) return;
  const d = p.pop / Math.max(15, life) * dt, f = d / S.total, adv = f * (1 + hard) / SOUL.BIN; let gone = 0;
  if (adv > 0.25 && lost > 0) { S.hist = soulSettled(S.total, hard, lost); gone = d * lost; }       // many lifetimes in one step: the ages have settled
  else for (let i = SOUL.NB - 1; i >= 0; i--) { const m = S.hist[i], out = i < SOUL.NB - 1 ? m * Math.min(1, adv) : 0, g2 = m * Math.min(1, f * lost); S.hist[i] -= out + g2; if (out) S.hist[i + 1] += out; gone += g2; }
  if (adv <= 0.25 || !(lost > 0)) S.total -= gone;
  S.lostAll += gone; S.lostYear = gone / dt;
  let a = 0; for (let i = 0; i < SOUL.NB; i++) a += (i + 0.5) * SOUL.BIN * S.hist[i]; S.mean = a / S.total;
  if (gone >= 1 && !S.toldLost) { S.toldLost = true; p.g.note(y, '🌊', 'A soul misses the river. It drifts out of the world to the dark sea, toward a bone-white shore, and there it will crumble to dust. It is the first to be lost for good. A new soul will be made in its place, with no lives behind it', { kind: 'caused', why2: 'no god rules death since the war in heaven, so the river misfires: about two deaths in a thousand' }); }
  if (S.mean >= 100 && !S.told100) { S.told100 = true; p.g.note(y, '🕯️', `The souls of the living now have about a hundred lives behind them, on average. Nobody remembers any of them, apart from a very few whom their neighbours call mad, or holy`, { kind: 'caused', why2: `each life adds one to a soul's age and a hard life adds more; ${Math.round(soulShare(p, 500) * 1000) / 10}% have passed 500 lives` }); }
}
// the share of souls with at least this many lives behind them
function soulShare(p, lives) { const S = p.souls; if (!S || !(S.total > 0)) return 0; let s = 0; const b = lives / SOUL.BIN; for (let i = Math.ceil(b); i < SOUL.NB; i++) s += S.hist[i]; const k = Math.floor(b); if (k < SOUL.NB && k < b) s += S.hist[k] * (Math.ceil(b) - b); return s / S.total; }
// CRYSTAL. A region's seams hold SEAM person-years of work for every unit of vein strength, on a world with the
// default amount of crystal (CRYSTAL0). Both numbers are the simulation's own.
const SEAM = 1e12, CRYSTAL0 = 0.19;
function mana(p) {
  const g = p.g, y = p.y, dt = Math.max(1, y - (p.manaY ?? y)); p.manaY = y; let users = 0, power = 0, poolW = 0, overW = 0, popW = 0;
  const cored = p.souls ? soulShare(p, CORE.LIVES) : 0; p.cored = cored;

  for (const r of RID) { const R = p.regions[r]; if (!R.settled || R.pop <= 0) continue;
    R.cored = cored;
    if (R.mana == null && cored * R.pop * R.ley >= CORE.NOTICE) { R.mana = y; const first = !p.manaFound; p.manaFound = true;
      g.note(y, '✨', (first ? 'Mana is discovered. ' : '') + `In ${R.name}, where veins run under the ground, enough people with old souls now live together that some of them find out what they can do. A soul that has lived about ${CORE.LIVES} lives grows a knot in it, a core, and a mark comes out on the body to show it. Through the core a person can draw mana, and feel a vein as a warmth, or a hum` + (first ? '. It has nothing to do with blood. A cored child can be born to anyone, of any race, and most are born to parents who have no core at all. It takes years of training of mind, body and core, and it wears on all three' : ''), { kind: 'emergent', why2: `${Math.round(cored * 100)}% of souls are old enough to have a core, ${fmtPop(R.pop)} people live there, vein strength ${R.ley.toFixed(2)}`, big: first }); }
    if (R.mana != null) {
      // THE THREE COSTS (rule 16). The pool goes first; past the pool a spell eats the caster's own life force, which is
      // their years; and the mind strains the whole time. The pool grows with training and with time near veins.
      const want = COST.POOL0 + COST.VEIN * R.ley + COST.TRAIN * Math.min(1, (y - R.mana) / 2000); R.pool = R.pool == null ? COST.POOL0 + COST.VEIN * R.ley : R.pool + (want - R.pool) * Math.min(1, 0.01 * dt);
      const lands = p.agents ? p.agents.byR[r] || [] : [], hard = lands.length ? lands.filter(l => l.famine > 0 || l.ruin > 0.05).length / lands.length : 0;
      const ask = 1 + hard, drawn = Math.min(ask, R.pool), over = ask - drawn, burn = COST.BURN * over, mind = COST.MIND * ask * ask;      // in famine and war more is asked of the trained
      const lastT = cored * CORE.TRAINED * 0.4 * Math.exp(-(burn + mind) * 30);                                                      // those still whole after a working life of thirty years
      R.mages += (lastT - R.mages) * Math.min(1, (lastT < R.mages ? 0.03 : 0.0008) * dt); R.over = over; R.ask = ask;
      users += R.mages * R.pop * (0.5 + R.ley); poolW += R.pop * Math.min(1, R.pool / ask); overW += R.pop * over; popW += R.pop;
      if (over > 0.3 && y - (R.overTold ?? -1e9) >= 3000 && dt <= 5) { R.overTold = y; g.note(y, '⏳', `In ${R.name} more is asked of the trained than their pools hold` + (hard > 0.2 ? ', because of famine and war' : ', because the veins there are thin and their pools are small') + `. Past the pool, a spell eats the caster's own life force. They pay in years: menders of forty who look seventy. And the mind strains the whole time: blackouts, lost days, and a few who never come back to themselves. About ${Math.round((1 - Math.exp(-(burn + mind) * 30)) * 100)} in a hundred of the trained are dead or broken before a working life is done`, { kind: 'emergent', why2: `asked ${ask.toFixed(1)}, pool ${R.pool.toFixed(2)} (vein strength ${R.ley.toFixed(2)}), overdrawn by ${over.toFixed(2)}` }); }
      // by hand: trained people draw what their pools give, and past that, their own years. By engine: machines burn crystal
      const hand = R.pop * Math.min(0.5, R.mages * COST.LEVER * (drawn + over) * 0.25);
      let engine = 0;
      if (g.fired.engines != null) {
        if (R.seam == null) R.seam = SEAM * R.ley * (p.W.crystal / CRYSTAL0);          // person-years of work in the region's crystal, when the first engine is built
        const want = Math.max(0, R.pop * Math.min(1, R.ley * 1.5) - hand);
        engine = Math.max(0, Math.min(want, R.seam / dt)); R.seam -= engine * dt;
        if (R.seam <= 0 && !R.seamOut && want > 0) { R.seamOut = y; g.note(y, '⛏️', `The crystal seams of ${R.name} are worked out, ${Math.round(y - p.g.fired.engines).toLocaleString('en-US')} years after the first engine. Its machines stop, or go back to burning fuel. What the veins give day by day is only enough for trained hands`, { kind: 'emergent', big: true, why2: 'crystal is hardened mana laid down over billions of years; engines burned it in centuries' }); }
      }
      power += hand + engine; } }
  p.poolOk = popW > 0 ? poolW / popW : 1; p.over = popW > 0 ? overW / popW : 0;      // how far the pools cover what is asked, and how far past them the trained are pushed
  p.manaShare = p.pop > 0 ? Math.min(1, 12 * users / p.pop) : 0;                       // how far mana reaches into ordinary life
  p.manaPower = p.pop > 0 ? Math.min(0.95, power / p.pop) : 0;                          // the share of the world's work done by mana instead of fuel
}
function shock(p, y, hit, onset, rec) { p.shocks.push({ y, hit, onset, rec }); }
function state(p) {
  const g = p.g, y = p.y, B = base();
  // climate: the natural ice-age cycle, plus what industry adds
  p.natural = natural(y);
  p.sea = p.natural < 0 ? p.natural / 6 * 125 : p.natural * 6;
  let total = 0, realTotal = 0, clockSum = 0, n = 0;
  for (const r of RID) {
    const R = p.regions[r]; if (!R.settled) { R.pop = 0; continue; }
    // the region's clock: real time where its steps came on time; late where they came late; stopped while one is still to come
    const a = R.anchors, last = a[a.length - 1]; let c = last[1] + (y - last[0]);
    const nx = p.nextClock(r); if (nx && c > nx.y) c = nx.y;
    if (c < R.clock) c = R.clock; R.clock = c;
    let k = 1; for (const s of p.shocks) { const d = s.hit[r]; if (d) k *= dip(y - s.y, d, s.onset, s.rec); }
    const b = interp(B[r], c, true) * 1e6; R.base = b; R.pop = b * k; total += R.pop; realTotal += b * kernel(REAL, r, c); clockSum += c * R.pop; n++;
  }
  p.pop = total; p.clock = total > 0 ? clockSum / total : y;
  const c = p.clock;
  // industry's carbon follows the world's clock and the number of people (half the people burn half the fuel)
  // people compared with the real number at the same point on each region's path: 1 while history is on course
  p.scale = realTotal > 0 ? total / realTotal : 1; if (Math.abs(p.scale - 1) < 1e-9) p.scale = 1;
  mana(p);
  souls(p);
  // more minds at work, and mana in the hands of those who can use it, both quicken the pace
  p.rate = Math.max(0.05, Math.min(5, p.scale * (1 + 0.6 * p.manaShare)));
  // lands rich in mana run on it; lands poor in it burn coal and oil
  p.excess = g.fired.industrial != null ? interp(EXCESS, c) * Math.min(3, p.scale) * (1 - p.manaPower) : 0;
  p.co2 = 280 + (p.natural < 0 ? p.natural * 16 : p.natural * 5) + p.excess;
  p.warming = 0.78 * 3 * Math.log2((280 + p.excess) / 280);
  p.temp = p.natural + p.warming;
  p.gdp = interp(GDP, c, true) * (1 + 0.5 * p.manaShare); p.lifeExp = interp(LIFEEXP, c) + 6 * p.manaShare * (p.poolOk ?? 1);   // menders lengthen life, as far as their pools reach
  if (total > p.peak) { p.peak = total; p.peakY = y; }
}
const fmtPop = n => n >= 1e9 ? (n / 1e9).toFixed(n >= 1e10 ? 1 : 2) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + ' million' : Math.round(n / 1000) + ',000';
function end(p, y, text) { if (!p.alive) return; p.alive = false; p.ended = text; for (const r of RID) p.regions[r].pop = 0; p.pop = 0; p.g.note(y, '🕯️', text + `. Humanity lasted ${Math.round(y - START).toLocaleString('en-US')} years`, { kind: 'caused', big: true }); }

function step(p) {
  if (!p.alive) return;
  const g = p.g, y0 = p.y, W = p.W;
  // when every year is the same as the last (far future: nothing left to happen, nothing recovering), the years to the World's next step pass in one go
  let y1 = y0 + 1; if (y0 > 502000 && p.seenHaz >= W.hazards.length && !p.shocks.some(s => Math.min(s.onset, s.rec) < 1e5 && y0 - s.y < s.onset + 8 * s.rec)) { const n = Math.floor(p.yearOf(W.t) - y0); if (n > 1) { y1 = y0 + n; p.step += n - 1; } }
  p.y = y1; p.step++;
  if (p.step % 500 === 0 && p.shocks.length > 8) p.shocks = p.shocks.filter(s => y1 - s.y < s.onset + 8 * s.rec);
  // what the World does to people
  while (p.seenHaz < W.hazards.length && p.yearOf(W.hazards[p.seenHaz].t) < y1) {
    const h = W.hazards[p.seenHaz++], hy = p.yearOf(h.t); if (hy < START) continue;
    if (h.type === 'supervolcano') { shock(p, hy, ALL(Math.min(0.5, 0.025 * h.size * h.size)), 5, 300); if (h.name) g.note(hy, '🌋', 'The Toba super-eruption darkens the skies for years. How hard it hit people is debated; they came through it', { kind: 'chance', id: 'toba' }); else g.note(hy, '🌋', 'A super-eruption: ash covers a subcontinent, and summers fail around the world for several years', { kind: 'chance', big: true }); }
    else if (h.type === 'heat') { shock(p, hy, ALL(0.9), 1e6, 1e8); g.note(hy, '🏜️', 'On the new supercontinent most of the land is too hot for mammals, people among them. The survivors keep to the coasts and the poles', { kind: 'caused', big: true }); }
    else if (h.type === 'impact') { if (h.size >= 10) end(p, hy, `An asteroid ${Math.round(h.size)} km across strikes the world. No harvest grows for years, and people do not survive it`); else { shock(p, hy, ALL(0.75), 3, 1000); g.note(hy, '☄️', `An asteroid ${Math.round(h.size)} km across strikes the world. Harvests fail worldwide for years and most people starve`, { kind: 'chance', big: true }); } }
    else if (h.type === 'eruptions' && h.size >= 0.3) { shock(p, hy, ALL(Math.min(0.9, h.size)), 20000, 100000); g.note(hy, '🌋', 'Vast, long-lasting eruptions begin to poison the air and the seas', { kind: 'chance', big: true }); }
  }
  if (!p.alive) return;
  if (W.g.fired.c3 != null && p.tOf(y1) >= W.g.fired.c3) return end(p, y1, 'With too little carbon dioxide left for crops or forests, the world can no longer feed people');
  if (W.sterile || W.ended || (W.t > W.NOW && W.O2 < 10)) return end(p, y1, 'The world can no longer support people');
  state(p);
  if (g.fired.holocene == null && p.natural >= -1 && y1 > -20000 + 0 && p.sawIce) g.fire('holocene', y1);
  if (p.natural < -3) p.sawIce = true;
  if (y1 >= TODAY && g.fired.today == null && Math.abs(p.shift) < 0.5) g.fire('today', TODAY);
  g.step(y0, y1, p);
  for (const [n, label] of [[1e9, '1 billion'], [2e9, '2 billion'], [4e9, '4 billion'], [8e9, '8 billion'], [1e10, '10 billion']]) if (p.pop >= n && !p.popMarks[n]) { p.popMarks[n] = y1; g.note(y1, '👥', `There are ${label} people`, { kind: 'caused' }); }
  if (g.fired.industrial != null) for (const [d, text] of [[1.5, 'The world is 1.5 °C warmer than before industry'], [2, 'The world is 2 °C warmer than before industry'], [3, 'The world is 3 °C warmer than before industry']]) if (p.warming >= d && !p.popMarks['w' + d]) { p.popMarks['w' + d] = y1; g.note(y1, '🌡️', text, { kind: 'caused' }); }
  // the agents: every year once there are states, every 25 years before that and in the far future
  if (p.agents) { const A = p.agents, every = (A.states.length && y1 < 2400) || (y1 > -3600 && y1 < 2400) ? 1 : 25; if (A.lastTick == null || y1 - A.lastTick >= every) { G.Agents.tick(p, y1, Math.min(25, A.lastTick == null ? 1 : y1 - A.lastTick)); A.lastTick = y1; } }
  if (p.pop < 100 && p.step > 10) return end(p, y1, 'Too few people are left to carry on');
  // people change the World: the air they have altered
  W.dT = p.warming; W.co2Mult = p.co2 / (p.co2 - p.excess);
  const gap = Math.max(1, Math.min(2000, Math.abs(y1 - TODAY) / 150));
  if (!p.lastRec || y1 - p.lastRec >= gap) { p.lastRec = y1; p.history.push({ y: y1, pop: p.pop, r: RID.map(r => p.regions[r].pop), co2: p.co2, temp: p.temp, gdp: p.gdp, life: p.lifeExp, soul: p.souls ? p.souls.mean : 0, mana: p.manaShare, mages: RID.reduce((s, r) => s + p.regions[r].mages * p.regions[r].pop, 0) }); }
}
G.People = { CORE, SOUL, soulShare, GDPT: GDP, shock, end, create, step, REC, REGIONS, RID, SOURCES, SETTINGS, regionOfCountry, fmtPop, START, TODAY, POP, YEARS };
})(typeof window !== 'undefined' ? window : self);
