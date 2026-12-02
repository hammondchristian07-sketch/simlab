// PEOPLE — humanity. One step is one year. Started by the World when Homo sapiens has evolved.
//
// The record: population by region (HYDE 3.3; McEvedy & Jones 1978; Maddison Project 2023; UN World Population
// Prospects 2024, medium variant to 2100), the dated events of prehistory and history, the measured death
// tolls of the great plagues and wars, ice-core climate (EPICA, Vostok; Osman et al. 2021), carbon dioxide
// (ice cores, Mauna Loa), income (Maddison) and life expectancy (Riley 2005; UN). Figures before about 1800
// are estimates and are rounded. After today nothing is recorded: the run follows UN projections to 2100 and
// an SSP2-4.5 emissions path (IPCC AR6), holds level after that, and draws plagues, wars and disasters from
// their historical rates.
// Cause and effect: each region's numbers follow its own clock, which is set by the steps it has actually
// taken (settlement, farming, cities, iron, printing, science, industry, fertiliser...). A step that comes
// late makes everything after it late; a step that never comes stops the clock there.
(function (G) {
'use strict';
const { Graph, interp, dip } = G.Core;
const START = -297975, TODAY = 2025;                 // 300,000 years before 2025

const REGIONS = [
  { id: 'AFR', name: 'Africa south of the Sahara', color: '#e0a23a' }, { id: 'MEA', name: 'Middle East and North Africa', color: '#d9d06a' },
  { id: 'EUR', name: 'Europe', color: '#6f9be8' }, { id: 'CAS', name: 'Central Asia', color: '#b08ad6' }, { id: 'SAS', name: 'South Asia', color: '#e8845c' },
  { id: 'EAS', name: 'East Asia', color: '#e25c6a' }, { id: 'SEA', name: 'South-East Asia', color: '#4fc0a8' }, { id: 'OCE', name: 'Australia and the Pacific', color: '#58b6dd' },
  { id: 'NAM', name: 'North and Central America', color: '#8fc45a' }, { id: 'SAM', name: 'South America', color: '#3f9f5f' }];
const RID = REGIONS.map(r => r.id), OLD = ['AFR', 'MEA', 'EUR', 'CAS', 'SAS', 'EAS', 'SEA'];
function regionOfCountry(c) {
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
  { id: 'ooa', y: -68000, kind: 'caused', after: 'start', settle: 'MEA', sigma: 0.2, icon: '👣', big: true, text: 'Out of Africa: a small group crosses into Arabia. Everyone outside Africa today descends mostly from this dispersal (earlier ones left little trace)' },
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
  { id: 'farm-mea', y: -9500, kind: 'caused', after: 'holocene', needs: ['ooa'], farm: 'MEA', sigma: 0.3, icon: '🌾', big: true, text: 'Farming: in the Fertile Crescent people begin to grow wheat and barley and to herd sheep and goats. Villages become permanent' },
  { id: 'farm-eas', y: -7000, kind: 'caused', after: 'holocene', needs: ['eas'], farm: 'EAS', sigma: 0.3, icon: '🌾', text: 'Farming begins independently in China: millet on the Yellow River, rice on the Yangtze' },
  { id: 'farm-sas', y: -7000, kind: 'caused', after: 'holocene', needs: ['sas'], farm: 'SAS', sigma: 0.3, icon: '🌾', text: 'Farming villages in South Asia (Mehrgarh)' },
  { id: 'farm-eur', y: -6500, kind: 'caused', after: 'farm-mea', needs: ['eur'], farm: 'EUR', icon: '🌾', text: 'Farmers from Anatolia spread into Europe, bringing their crops and animals' },
  { id: 'farm-sam', y: -5000, kind: 'caused', after: 'holocene', needs: ['sam'], farm: 'SAM', sigma: 0.3, icon: '🥔', text: 'Farming begins independently in the Andes: potatoes, quinoa, llamas' },
  { id: 'farm-nam', y: -5000, kind: 'caused', after: 'holocene', needs: ['nam'], farm: 'NAM', sigma: 0.3, icon: '🌽', text: 'Farming begins independently in Mexico: maize, beans and squash' },
  { id: 'farm-oce', y: -5000, kind: 'caused', after: 'holocene', needs: ['sahul'], farm: 'OCE', sigma: 0.3, icon: '🍌', text: 'Farming begins independently in the New Guinea highlands: taro and bananas' },
  { id: 'farm-cas', y: -5000, kind: 'caused', after: 'farm-mea', needs: ['cas'], farm: 'CAS', icon: '🐎', text: 'Farming and herding reach Central Asia; on the steppe the horse is tamed' },
  { id: 'farm-afr', y: -3000, kind: 'caused', after: 'holocene', farm: 'AFR', sigma: 0.3, icon: '🌾', text: 'Farming begins independently in West Africa and the Sahel: sorghum, millet, yams. Bantu-speaking farmers later carry it across the continent' },
  { id: 'farm-sea', y: -3000, kind: 'caused', after: 'farm-eas', needs: ['sea'], farm: 'SEA', icon: '🌾', text: 'Rice farming spreads into South-East Asia, and by canoe into the Pacific' },
  { id: 'cities', y: -3500, kind: 'caused', after: 'farm-mea', clock: true, icon: '🏛️', big: true, name: 'First cities', text: 'The first cities: Uruk in Mesopotamia holds tens of thousands of people, with temples, rulers, taxes and specialised crafts' },
  { id: 'writing', y: -3300, kind: 'caused', after: 'cities', icon: '✍️', big: true, name: 'Writing', text: 'Writing is invented in Sumer, to keep accounts, and soon after in Egypt. History begins' },
  { id: 'indus', y: -2600, kind: 'caused', after: 'farm-sas', icon: '🏛️', text: 'Planned cities with drains and standard weights rise along the Indus' },
  { id: 'pyramid', y: -2560, kind: 'caused', after: 'writing', icon: '🔺', text: 'The Great Pyramid of Giza is completed' },
  { id: 'shang', y: -1600, kind: 'caused', after: 'farm-eas', icon: '🏛️', text: 'Bronze-working kingdoms on the Yellow River (the Shang), and the first Chinese writing' },
  { id: 'iron', y: -1200, kind: 'caused', after: 'cities', clock: true, icon: '⚒️', big: true, name: 'Iron', text: 'Iron-working spreads from Anatolia. Tools and weapons become cheap' },
  { id: 'bronzecollapse', y: -1177, kind: 'chance', name: 'Bronze Age collapse', hit: { MEA: 0.12 }, onset: 50, rec: 300, icon: '🔥', text: 'Within a few decades the Bronze Age kingdoms of the eastern Mediterranean fall: drought, earthquakes, raids and broken trade' },
  { id: 'olmec', y: -1200, kind: 'caused', after: 'farm-nam', icon: '🗿', text: 'The first cities of the Americas (the Olmec in Mexico; Caral in Peru is older still)' },
  { id: 'alphabet', y: -1050, kind: 'caused', after: 'writing', icon: '🔤', text: 'The Phoenician alphabet: two dozen letters anyone can learn. Greek, Latin, Hebrew and Arabic scripts descend from it' },
  { id: 'axial', y: -500, kind: 'caused', after: 'iron', icon: '📜', big: true, text: 'Within a few centuries, in separate lands: Confucius, the Buddha, the Hebrew prophets, the Greek philosophers' },
  { id: 'qin', y: -221, kind: 'caused', after: 'shang', icon: '🏯', text: 'China is unified under one emperor (the Qin, then the Han)' },
  { id: 'rome', y: -27, kind: 'caused', after: 'iron', icon: '🏛️', text: 'Rome rules the whole Mediterranean. Rome and Han China each hold about 60 million people' },
  { id: 'jesus', y: 30, kind: 'chance', name: 'Jesus of Nazareth', needs: ['rome'], icon: '✝️', text: 'Jesus of Nazareth preaches in Roman Judaea and is crucified. His followers\' faith becomes Christianity' },
  { id: 'paper', y: 105, kind: 'caused', after: 'qin', icon: '📄', text: 'Paper-making is recorded at the Han court' },
  { id: 'antonine', y: 165, kind: 'chance', name: 'Antonine Plague', needs: ['rome'], hit: { EUR: 0.08, MEA: 0.08 }, onset: 15, rec: 80, icon: '☠️', text: 'The Antonine Plague (probably smallpox) kills perhaps 5 to 10 million in the Roman Empire' },
  { id: 'romefall', y: 476, kind: 'caused', after: 'rome', icon: '🏚️', text: 'The western Roman Empire ends' },
  { id: 'justinian', y: 541, kind: 'chance', name: 'Plague of Justinian', hit: { EUR: 0.22, MEA: 0.22 }, onset: 8, rec: 200, icon: '☠️', big: true, text: 'The Plague of Justinian: bubonic plague kills tens of millions around the Mediterranean (how many is debated)' },
  { id: 'muhammad', y: 622, kind: 'chance', name: 'Muhammad', icon: '☪️', text: 'Muhammad founds the first Muslim community at Medina. Within a century Islam reaches from Spain to India' },
  { id: 'anlushan', y: 755, kind: 'chance', name: 'An Lushan Rebellion', needs: ['qin'], hit: { EAS: 0.15 }, onset: 8, rec: 100, icon: '⚔️', text: 'The An Lushan Rebellion tears Tang China apart; millions die of war and famine' },
  { id: 'gunpowder', y: 850, kind: 'caused', after: 'paper', icon: '🧨', text: 'Gunpowder is discovered by Chinese alchemists; woodblock printing is already in use' },
  { id: 'mongols', y: 1206, kind: 'chance', name: 'Mongol conquests', hit: { EAS: 0.25, CAS: 0.3, MEA: 0.12, EUR: 0.03 }, onset: 60, rec: 150, icon: '🏹', big: true, text: 'Genghis Khan unites the Mongols. Their conquests, from Korea to Hungary, kill perhaps 40 million' },
  { id: 'blackdeath', y: 1347, kind: 'chance', name: 'Black Death', hit: { EUR: 0.4, MEA: 0.33, CAS: 0.2, EAS: 0.1, SAS: 0.03 }, onset: 6, rec: 150, icon: '☠️', big: true, text: 'The Black Death: plague kills between a third and a half of Europe and the Middle East within six years' },
  { id: 'press', y: 1450, kind: 'caused', after: 'paper', clock: true, name: 'Printing press', icon: '🖨️', big: true, text: 'Printing with movable metal type (Gutenberg). Books become cheap and ideas travel fast' },
  { id: 'columbus', y: 1492, kind: 'caused', after: 'press', name: 'Columbian exchange', hit: { NAM: 0.85, SAM: 0.8 }, onset: 120, rec: 280, icon: '⛵', big: true, text: 'Ships from Europe reach the Americas (Columbus). Smallpox, measles and conquest kill most of the native peoples; maize and potatoes go the other way and feed the Old World' },
  { id: 'science', y: 1543, kind: 'caused', after: 'press', clock: true, name: 'Scientific Revolution', icon: '🔭', big: true, text: 'The Scientific Revolution: Copernicus puts the Sun at the centre; Galileo, Kepler and Newton follow. Nature is tested by experiment' },
  { id: 'thirty', y: 1618, kind: 'chance', name: 'Thirty Years\' War', hit: { EUR: 0.05 }, onset: 30, rec: 80, icon: '⚔️', text: 'The Thirty Years\' War: about 8 million die in central Europe' },
  { id: 'mingqing', y: 1630, kind: 'chance', name: 'Fall of the Ming', hit: { EAS: 0.15 }, onset: 30, rec: 80, icon: '⚔️', text: 'Famine, rebellion and conquest end the Ming dynasty in China; perhaps 25 million die' },
  { id: 'industrial', y: 1760, kind: 'caused', after: 'science', clock: true, name: 'Industrial Revolution', icon: '🏭', big: true, text: 'The Industrial Revolution begins in Britain: steam engines burn coal to drive machines. Incomes, flat for millennia, begin to climb, and carbon dioxide with them' },
  { id: 'vaccine', y: 1796, kind: 'caused', after: 'science', name: 'Vaccination', icon: '💉', text: 'The first vaccine (Jenner, against smallpox)' },
  { id: 'rail', y: 1825, kind: 'caused', after: 'industrial', icon: '🚂', text: 'The first public steam railway' },
  { id: 'taiping', y: 1850, kind: 'chance', name: 'Taiping Rebellion', hit: { EAS: 0.06 }, onset: 14, rec: 50, icon: '⚔️', text: 'The Taiping Rebellion in China: 20 to 30 million dead, the bloodiest civil war in history' },
  { id: 'germ', y: 1861, kind: 'caused', after: 'vaccine', name: 'Germ theory', icon: '🔬', big: true, text: 'Germ theory (Pasteur, Koch): diseases are caused by microbes. Clean water, sewers and antisepsis follow, and death rates begin a long fall' },
  { id: 'electric', y: 1879, kind: 'caused', after: 'industrial', clock: true, name: 'Electricity', icon: '💡', big: true, text: 'Electric light and power; within a decade the petrol engine and the car' },
  { id: 'flight', y: 1903, kind: 'caused', after: 'electric', icon: '✈️', text: 'The first powered aeroplane flight (the Wright brothers)' },
  { id: 'haber', y: 1909, kind: 'caused', after: 'electric', clock: true, name: 'Haber-Bosch process', icon: '🧪', big: true, text: 'The Haber-Bosch process makes fertiliser from the nitrogen of the air. It now grows the food of about half of humanity' },
  { id: 'ww1', y: 1914, kind: 'chance', name: 'First World War', hit: { EUR: 0.035, MEA: 0.03 }, onset: 4, rec: 30, icon: '⚔️', big: true, text: 'The First World War: about 20 million dead' },
  { id: 'flu', y: 1918, kind: 'chance', name: '1918 influenza', hit: { ...ALL(0.02), SAS: 0.05, AFR: 0.03 }, onset: 2, rec: 20, icon: '☠️', big: true, text: 'The 1918 influenza pandemic kills about 50 million people, some 2.5% of humanity, in two years' },
  { id: 'antibiotics', y: 1928, kind: 'caused', after: 'germ', name: 'Antibiotics', icon: '💊', text: 'Penicillin is discovered (Fleming); antibiotics are in wide use by the 1940s' },
  { id: 'ww2', y: 1939, kind: 'chance', name: 'Second World War', hit: { EUR: 0.07, EAS: 0.035, SEA: 0.02 }, onset: 6, rec: 30, icon: '⚔️', big: true, text: 'The Second World War: 70 to 85 million dead, the deadliest war in history' },
  { id: 'nuclear', y: 1945, kind: 'caused', after: 'electric', name: 'Nuclear weapons', icon: '☢️', big: true, text: 'The first nuclear weapons are built and used. For the first time people can destroy their own civilisation' },
  { id: 'computer', y: 1946, kind: 'caused', after: 'electric', icon: '🖥️', text: 'The first general-purpose electronic computers' },
  { id: 'chinafamine', y: 1959, kind: 'chance', name: 'Great Chinese Famine', hit: { EAS: 0.04 }, onset: 3, rec: 10, icon: '🥀', text: 'The Great Chinese Famine: 15 to 45 million deaths' },
  { id: 'green', y: 1965, kind: 'caused', after: 'haber', clock: true, name: 'Green Revolution', icon: '🌾', big: true, text: 'The Green Revolution: new high-yield wheat and rice, with fertiliser and irrigation, more than double harvests in Asia and Latin America' },
  { id: 'moon', y: 1969, kind: 'caused', after: 'flight', needs: ['computer'], icon: '🌕', big: true, text: 'People walk on the Moon (Apollo 11)' },
  { id: 'smallpox', y: 1980, kind: 'caused', after: 'vaccine', needs: ['flight'], icon: '🎉', text: 'Smallpox, which killed about 300 million people in the 20th century alone, is declared wiped out' },
  { id: 'web', y: 1991, kind: 'caused', after: 'computer', clock: true, name: 'Internet', icon: '🌐', big: true, text: 'The World Wide Web opens the internet to everyone' },
  { id: 'covid', y: 2020, kind: 'chance', name: 'COVID-19', hit: ALL(0.003), onset: 2, rec: 5, icon: '😷', text: 'The COVID-19 pandemic: about 20 to 27 million excess deaths. Vaccines are made within a year' },
  { id: 'ai', y: 2022, kind: 'caused', after: 'web', clock: true, icon: '🤖', text: 'Machines that write and reason in ordinary language come into everyday use' },
  { id: 'today', y: TODAY, open: true, icon: '📍', big: true, text: 'Today. From here on there is no record: only projections, and chance' },
];
const SOURCES = ['Population: HYDE 3.3 (Klein Goldewijk et al. 2023); McEvedy & Jones 1978; Maddison Project 2023; UN World Population Prospects 2024 (medium variant, to 2100)', 'Prehistory dates: Hublin et al. 2017 (Jebel Irhoud); Clarkson et al. 2017; Oktaviana et al. 2024; Dillehay 2015; Larson et al. 2014 (origins of farming)', 'Death tolls: Our World in Data; Johnson & Mueller 2002 (1918 influenza); Benedictow 2004 (Black Death); Koch et al. 2019 (the Americas after 1492); WHO 2022 and The Economist (COVID-19 excess deaths)', 'Ice-age climate: EPICA 2004; Osman et al. 2021; sea level: Lambeck et al. 2014', 'Carbon dioxide and warming: ice cores and NOAA Mauna Loa; IPCC AR6 (2021), SSP2-4.5 for the future', 'Income: Maddison Project 2023. Life expectancy: Riley 2005; UN WPP 2024', 'Natural extinction risk: Snyder-Beattie, Ord & Bonsall 2019'];
const SETTINGS = [
  { id: 'extinction', name: 'Natural extinction risk', unit: 'per million years', def: 1, min: 0, max: 1000, note: 'A typical mammal species lasts about a million years. Human-made risks have no measured rate and are not included unless you add them below.' },
  { id: 'nuclearwar', name: 'Chance of nuclear war', unit: '% per year, once the weapons exist', def: 0, min: 0, max: 100, note: 'There is no measured rate (it has never happened), so the record-based default is 0. Experts\' guesses run from 0.1 to 1.' },
];
// real kernel of all real shocks on region r at record year y (used to take them out of the measured table)
const realHits = REC.filter(d => d.hit);
function kernel(list, r, y) { let k = 1; for (const s of list) { const d = s.hit[r]; if (d) k *= dip(y - s.y, d, s.onset, s.rec); } return k; }
const TOBA = { y: TODAY - 74000, hit: ALL(0.1), onset: 5, rec: 300 };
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
  p.g = Graph(p, defs, { name: 'people', seed: o.seed ?? 1, horizon: 25, prevent: o.prevent, start: START });
  const g = p.g;
  // every step is a cause: record when it happened, for the clocks
  for (const d of g.defs) { const fx0 = d.fx; d.fx = (sim, t) => {
    if (d.settle) { const R = p.regions[d.settle]; R.settled = true; R.anchors = [[t, d.y]]; R.clock = d.y; }
    if (d.farm) { p.regions[d.farm].farming = true; p.regions[d.farm].anchors.push([t, d.y]); }
    if (d.clock) for (const r of RID) p.regions[r].anchors.push([t, d.y]);
    if (d.hit) p.shocks.push({ y: t, hit: d.hit, onset: d.onset, rec: d.rec });
    if (fx0) fx0(sim, t);
  }; }
  const clockDefs = {}; for (const r of RID) clockDefs[r] = g.defs.filter(d => d.clock || d.farm === r);
  p.nextClock = r => { const l = clockDefs[r]; while (l.length && g.fired[l[0].id] != null) l.shift(); return l[0]; };
  if (o.parentDiv) g.diverge(Math.max(START, p.yearOf(o.parentDiv.at)), 'the World differs: ' + o.parentDiv.cause);
  if (Math.abs(p.shift) > 0.5) g.diverge(START, 'people appeared at a different time');
  if (SETTINGS.some(s => p.settings[s.id] !== s.def)) p.changed = true;
  if (o.butterfly != null) p.butterfly = +o.butterfly;
  g.fire('start', START);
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
    R.pop = interp(B[r], c, true) * 1e6 * k; total += R.pop; clockSum += c * R.pop; n++;
  }
  p.pop = total; p.clock = total > 0 ? clockSum / total : y;
  const c = p.clock;
  // industry's carbon follows the world's clock and the number of people (half the people burn half the fuel)
  if (g.fired.industrial != null && c < 2300) { const realPop = RID.reduce((s, r) => s + interp(B[r], c, true) * kernel(realHits, r, c), 0) * 1e6; p.scale = realPop > 0 ? Math.min(3, total / realPop) : 1; }
  p.excess = g.fired.industrial != null ? interp(EXCESS, c) * (p.scale || 1) : 0;
  p.co2 = 280 + (p.natural < 0 ? p.natural * 16 : p.natural * 5) + p.excess;
  p.warming = 0.78 * 3 * Math.log2((280 + p.excess) / 280);
  p.temp = p.natural + p.warming;
  p.gdp = interp(GDP, c, true); p.lifeExp = interp(LIFEEXP, c);
  if (total > p.peak) { p.peak = total; p.peakY = y; }
}
const fmtPop = n => n >= 1e9 ? (n / 1e9).toFixed(n >= 1e10 ? 1 : 2) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + ' million' : Math.round(n / 1000) + ',000';
// chance, at historical rates: used for the whole future, and for the past once it has diverged
function roll(p, y) {
  const g = p.g, D = g.dice, live = RID.filter(r => p.regions[r].pop > 1000), name = r => REGIONS.find(x => x.id === r).name;
  if (!live.length) return;
  // great plagues: Antonine, Justinian, Black Death, the Americas after 1492, 1918 — about one in 300 years since cities began
  if (g.fired.cities != null && D.u('plague', y) < 1 / 300) {
    const med = g.fired.antibiotics != null ? 0.004 : g.fired.germ != null ? 0.02 : 0.08;
    const depth = Math.min(0.5, med * Math.exp(1.0 * D.normal('plagueD', y))), joined = g.fired.columbus != null, o = D.pick('plagueR', live, y);
    const reach = joined || g.fired.flight != null ? live : live.filter(r => OLD.includes(r) === OLD.includes(o));
    const hit = {}; let dead = 0; for (const r of reach) { hit[r] = depth * (r === o ? 1 : 0.4 + 0.6 * D.u('plague:' + r, y)); dead += hit[r] * p.regions[r].pop; }
    shock(p, y, hit, 4, depth > 0.1 ? 150 : 25);
    if (dead > p.pop * 0.004) g.note(y, '☠️', `A plague spreads from ${name(o)}. About ${fmtPop(dead)} die` + (depth > 0.15 ? `: in the worst-hit lands, one person in ${Math.round(1 / depth)}` : ''), { kind: 'chance', gen: true, big: dead > p.pop * 0.05 });
  }
  // great wars and the famines that go with them: about one in 150 years kills more than 1% of a region
  if (g.fired.iron != null && D.u('war', y) < 1 / 150) {
    const depth = Math.min(0.3, 0.03 * Math.exp(0.8 * D.normal('warD', y))), o = D.pick('warR', live, y), hit = { [o]: depth };
    if (D.u('war2', y) < 0.4) hit[D.pick('warR2', live, y)] = depth * 0.6;
    let dead = 0; for (const r in hit) dead += hit[r] * p.regions[r].pop;
    shock(p, y, hit, 8, 40);
    if (dead > p.pop * 0.004) g.note(y, '⚔️', `War${Object.keys(hit).length > 1 ? 's' : ''} in ${Object.keys(hit).map(name).join(' and ')}, with famine and disease in ${Object.keys(hit).length > 1 ? 'their' : 'its'} train. About ${fmtPop(dead)} die`, { kind: 'chance', gen: true, big: dead > p.pop * 0.03 });
  }
  if (g.fired.nuclear != null && p.settings.nuclearwar > 0 && D.u('nuke', y) < p.settings.nuclearwar / 100) {
    const hit = {}; for (const r of live) hit[r] = ['EUR', 'NAM', 'EAS', 'CAS'].includes(r) ? 0.5 : 0.25;
    shock(p, y, hit, 3, 200); g.note(y, '☢️', 'Nuclear war. The cities of the north burn, and the smoke brings years of failed harvests everywhere (Xia et al. 2022 estimate more than half of humanity could starve)', { kind: 'chance', gen: true, big: true });
  }
  if (D.u('end', y) < p.settings.extinction / 1e6) end(p, y, 'For reasons the record cannot foresee, as happens in the end to every species, the last people die');
}
function end(p, y, text) { if (!p.alive) return; p.alive = false; p.ended = text; for (const r of RID) p.regions[r].pop = 0; p.pop = 0; p.g.note(y, '🕯️', text + `. Humanity lasted ${Math.round(y - START).toLocaleString('en-US')} years`, { kind: 'caused', big: true }); }

function step(p) {
  if (!p.alive) return;
  const g = p.g, y0 = p.y, y1 = y0 + 1, W = p.W;
  if (p.changed) { g.diverge(START, 'a setting was changed'); p.changed = false; }
  if (p.butterfly != null && p.butterfly >= y0 && p.butterfly < y1) g.diverge(p.butterfly, 'a butterfly: one tiny difference');
  p.y = y1; p.step++;
  if (p.step % 500 === 0 && p.shocks.length > 8) p.shocks = p.shocks.filter(s => y1 - s.y < s.onset + 8 * s.rec);
  // what the World does to people
  while (p.seenHaz < W.hazards.length && p.yearOf(W.hazards[p.seenHaz].t) < y1) {
    const h = W.hazards[p.seenHaz++], hy = p.yearOf(h.t); if (hy < START) continue;
    if (h.type === 'supervolcano') { shock(p, hy, ALL(Math.min(0.5, 0.025 * h.size * h.size)), 5, 300); if (h.name) g.note(hy, '🌋', 'The Toba super-eruption darkens the skies for years. How hard it hit people is debated; they came through it', { kind: 'chance', id: 'toba' }); else g.note(hy, '🌋', 'A super-eruption: ash covers a subcontinent, and summers fail around the world for several years', { kind: 'chance', gen: true, big: true }); }
    else if (h.type === 'impact') { if (h.size >= 10) end(p, hy, `An asteroid ${Math.round(h.size)} km across strikes the Earth. No harvest grows for years, and people do not survive it`); else { shock(p, hy, ALL(0.75), 3, 1000); g.note(hy, '☄️', `An asteroid ${Math.round(h.size)} km across strikes the Earth. Harvests fail worldwide for years and most people starve`, { kind: 'chance', gen: true, big: true }); } }
    else if (h.type === 'eruptions' && h.size >= 0.3) { shock(p, hy, ALL(Math.min(0.9, h.size)), 20000, 100000); g.note(hy, '🌋', 'Vast, long-lasting eruptions begin to poison the air and the seas', { kind: 'chance', gen: true, big: true }); }
  }
  if (!p.alive) return;
  if (W.sterile || W.ended || (W.t > W.NOW && W.O2 < 10)) return end(p, y1, 'The Earth can no longer support people');
  state(p);
  if (g.fired.holocene == null && p.natural >= -1 && y1 > -20000 + 0 && p.sawIce) g.fire('holocene', y1);
  if (p.natural < -3) p.sawIce = true;
  if (y1 >= TODAY && g.fired.today == null && Math.abs(p.shift) < 0.5) g.fire('today', TODAY);
  if (y1 > TODAY || g.free(y0)) roll(p, y1);
  if (!p.alive) return;
  g.step(y0, y1, p);
  for (const [n, label] of [[1e9, '1 billion'], [2e9, '2 billion'], [4e9, '4 billion'], [8e9, '8 billion'], [1e10, '10 billion']]) if (p.pop >= n && !p.popMarks[n]) { p.popMarks[n] = y1; g.note(y1, '👥', `There are ${label} people`, { kind: 'caused' }); }
  if (g.fired.industrial != null) for (const [d, text] of [[1.5, 'The world is 1.5 °C warmer than before industry'], [2, 'The world is 2 °C warmer than before industry'], [3, 'The world is 3 °C warmer than before industry']]) if (p.warming >= d && !p.popMarks['w' + d]) { p.popMarks['w' + d] = y1; g.note(y1, '🌡️', text, { kind: 'caused' }); }
  if (p.pop < 100 && p.step > 10) return end(p, y1, 'Too few people are left to carry on');
  // people change the World: the air they have altered
  W.dT = p.warming; W.co2Mult = p.co2 / (p.co2 - p.excess);
  const gap = Math.max(1, Math.min(2000, Math.abs(y1 - TODAY) / 150));
  if (!p.lastRec || y1 - p.lastRec >= gap) { p.lastRec = y1; p.history.push({ y: y1, pop: p.pop, r: RID.map(r => p.regions[r].pop), co2: p.co2, temp: p.temp, gdp: p.gdp, life: p.lifeExp }); }
}
G.People = { shock, end, create, step, REC, REGIONS, RID, SOURCES, SETTINGS, regionOfCountry, fmtPop, START, TODAY, POP, YEARS };
})(typeof window !== 'undefined' ? window : self);
