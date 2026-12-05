// SimLab documents: runs every simulation's default history headlessly and writes readable documents and
// spreadsheets to web/docs/. A GitHub Action runs this after every push that changes a simulation, so the
// documents always match the code. Run locally with:  npm install --prefix tools/docs && node tools/docs/build.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), { execSync } = require('child_process');
const XLSX = require('xlsx');
const ROOT = path.resolve(__dirname, '../..'), WEB = path.join(ROOT, 'web'), OUT = path.join(WEB, 'docs');
const REPO = process.env.GITHUB_REPOSITORY || 'hammondchristian07-sketch/simlab';
fs.mkdirSync(OUT, { recursive: true });

// ---------- helpers ----------
function sandbox(dir, files) {
  const ctx = { console, Math, Date, JSON, performance: { now: () => Date.now() } };
  ctx.self = ctx; vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  return ctx;
}
const git = cmd => { try { return execSync('git ' + cmd, { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return ''; } };
const commit = git('rev-parse --short HEAD'), when = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
const changelog = git('log -n 300 --date=short --pretty=format:%ad%x09%h%x09%s').split('\n').filter(Boolean).map(l => { const [date, hash, msg] = l.split('\t'); return { date, hash, msg }; }).filter(c => !/\[skip ci\]|Update documents/.test(c.msg));
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmtAge = y => y < 1 ? Math.round(y * 365) + ' days' : y < 1e4 ? Math.round(y).toLocaleString('en-US') + ' years' : y < 1e6 ? Math.round(y / 1e3) + ' thousand years' : y < 1e9 ? (y / 1e6).toFixed(y < 1e7 ? 1 : 0) + ' million years' : y < 1e12 ? (y / 1e9).toFixed(y < 1e11 ? 2 : 0) + ' billion years' : y < 1e15 ? (y / 1e12).toFixed(1) + ' trillion years' : '10^' + Math.log10(y).toFixed(1) + ' years';
const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>:root{--bg:#0b0d14;--card:#151925;--line:#232838;--text:#e8ebf3;--dim:#8a91a6;--accent:#7aa2ff;--gold:#e0b35a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
header{position:sticky;top:0;background:rgba(11,13,20,.95);border-bottom:1px solid var(--line);padding:12px 16px;display:flex;gap:12px;align-items:center;z-index:2}
header a{color:var(--accent);text-decoration:none;font-size:20px}header h1{font-size:17px;margin:0}main{max-width:820px;margin:0 auto;padding:12px 16px 60px}
h2{scroll-margin-top:64px;font-size:15px;letter-spacing:.06em;text-transform:uppercase;color:var(--dim);margin:28px 0 8px;border-bottom:1px solid var(--line);padding-bottom:6px}h3{font-size:15px;margin:18px 0 6px}
.meta{color:var(--dim);font-size:12px}.ev{display:grid;grid-template-columns:112px 22px 1fr;gap:6px;padding:6px 0;border-bottom:1px solid #1a1e2b;font-size:14px}.ev .y{color:var(--dim);font-size:12px;padding-top:2px}.ev.major{color:#fff}.ev.major .t{font-weight:600}
table{border-collapse:collapse;width:100%;font-size:13px;margin:6px 0}th,td{text-align:left;border-bottom:1px solid var(--line);padding:6px 6px;vertical-align:top}th{color:var(--dim);font-weight:600}
.card{display:block;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin:10px 0;color:inherit;text-decoration:none}.card b{font-size:16px}.card p{margin:4px 0 0;color:var(--dim);font-size:13px}
.note{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:8px 0}.note b{display:block}.note small{color:var(--dim)}code{background:#1d2230;padding:1px 5px;border-radius:5px;font-size:12px}
.toc a{color:var(--accent);text-decoration:none;display:inline-block;margin:2px 10px 2px 0;font-size:13px}</style></head>
<body><header><a href="./">‹</a><h1>${esc(title)}</h1></header><main>${body}<p class="meta" style="margin-top:30px">Generated ${when} from commit ${commit}. These pages are rebuilt automatically every time a simulation changes.</p></main></body></html>`;
const evRow = (when, icon, text, major) => `<div class="ev${major ? ' major' : ''}"><span class="y">${esc(when)}</span><span>${icon || ''}</span><span class="t">${esc(text)}</span></div>`;
const table = (cols, rows) => `<table><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>`;
function settingsRows(sim, list) { return list.map(c => ({ simulation: sim, group: c[7], setting: c[1], key: c[0], default: c[2], min: c[3], max: c[4], unit: c[6], help: c[8] || '' })); }
function varRows(sim, V) {
  const rows = Object.entries(V.globals).map(([k, v]) => ({ simulation: sim, scope: 'world', name: k, meaning: v[0], 'rules can change it': v[2] ? 'yes' : 'no' }));
  for (const [sc, S] of Object.entries(V.scopes || {})) for (const [k, v] of Object.entries(S.vars)) rows.push({ simulation: sim, scope: 'EACH ' + sc.toUpperCase(), name: k, meaning: v[0], 'rules can change it': v[2] ? 'yes' : 'no' });
  return rows;
}
function book(sheets) { const wb = XLSX.utils.book_new(); for (const [name, rows] of sheets) { const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ '': 'nothing yet' }]); ws['!cols'] = Object.keys(rows[0] || { '': 1 }).map(k => ({ wch: Math.min(80, Math.max(10, k.length + 2, ...rows.slice(0, 200).map(r => String(r[k] ?? '').length * 0.9))) })); XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31)); } return wb; }
// =====================================================================================
// EARTH: run the default history (the real record, then one possible future) and write it all down
const DIR = path.join(WEB, 'sims/earth');
const X = sandbox(DIR, ['core.js', 'rules.js', 'universe.js', 'evolution.js', 'world.js', 'people.js', 'agents.js', 'vocab.js', 'engine.js']);
const IVE = JSON.parse(fs.readFileSync(path.join(DIR, 'data/iveskaal.json'), 'utf8'));
const E = X.Engine.create({ cycles: 1, lands: IVE.countries, races: IVE.races });
{ const t0 = Date.now(); while (X.Engine.step(E)) if (Date.now() - t0 > 600000) throw new Error('The default run did not finish'); }
const { U, W, P } = E;
const kind = e => e.kind === 'rule' ? 'rule' : e.kind === 'chance' ? 'cause outside the simulation' : 'caused';
const short = t => { t = String(t).split(/[:.(]/)[0]; return t.length > 70 ? t.slice(0, 67) + '…' : t; };
const why = (sim, e) => (e.causes || []).map(id => sim.g.by[id] ? short(sim.g.by[id].text) : '').filter(Boolean).join('; ');
const sims = [
  ['universe', 'Universe', '🌌', U, t => X.Universe.fmtAge(t) + ' after the Big Bang', `One step is one million years. Cycle ${E.sea.cycle}: from the Big Bang to the moment the story ends and the Watcher resets it.`],
  ['world', 'World', '🌍', W, t => X.World.fmtMa(W.ma(t)), `One step is 100,000 years. ${W.name === 'Iveskaal' ? 'Iveskaal, the world the gods chose and shaped' : 'The Earth'}, from its formation to its end. Started by the Universe.`],
  ['people', 'People', '🧍', P, y => P.label(y), 'One step is one year. The peoples of Iveskaal, from the first humans. Started by the World.'],
];
const logs = {};
for (const [k, , , sim] of sims) logs[k] = sim.g.log.slice().sort((a, b) => a.t - b.t);
const todayOf = { universe: U.NOW, world: U.NOW, people: X.People.TODAY };
// the chronicle
let body = `<p class="meta">The default run: every setting at its measured value, no rules. Up to today each event is from the real record, at its real date. After today there is no record; what follows comes from published projections alone. Nothing is random.</p><p class="toc">${sims.map(s => `<a href="#${s[0]}">${s[2]} ${s[1]}</a>`).join('')}</p>`;
let md = `# Earth: the default run\n\nEvery setting at its measured value, no rules. Up to today each event is from the real record. After today: published projections only. Nothing is random.\n\n_Generated ${when} from commit ${commit}._\n`;
for (const [k, name, icon, sim, lab, blurb] of sims) {
  const past = logs[k].filter(e => e.t <= todayOf[k]), fut = logs[k].filter(e => e.t > todayOf[k]);
  const futShown = fut.slice(0, 250);
  body += `<h2 id="${k}">${icon} ${name}</h2><p class="meta">${blurb} ${past.length} events up to today; ${fut.length} after.</p><h3>The record</h3>${past.map(e => evRow(lab(e.t), e.icon, e.text, e.big)).join('')}<h3>After today (projections)</h3>${futShown.map(e => evRow(lab(e.t), e.icon, e.text, e.big)).join('') || '<p class="meta">Nothing.</p>'}${fut.length > futShown.length ? `<p class="meta">${fut.length - futShown.length} smaller chance events are in the spreadsheet.</p>` : ''}`;
  md += `\n## ${name}\n\n${blurb}\n\n### The record\n\n${past.map(e => `- **${lab(e.t)}** ${e.icon || ''} ${e.text}`).join('\n')}\n\n### After today (projections)\n\n${futShown.map(e => `- **${lab(e.t)}** ${e.icon || ''} ${e.text}`).join('\n')}\n`;
}
fs.writeFileSync(path.join(OUT, 'earth-chronicle.html'), page('Earth: the default run', body));
fs.writeFileSync(path.join(OUT, 'earth-chronicle.md'), md);
// the handbook: the record itself, causes, settings, rule values, sources
const recs = { universe: U.g.defs, world: W.g.defs, people: P.g.defs };
const SRC = { universe: ['Cosmology: Planck Collaboration 2018', 'Star formation history: Madau & Dickinson 2014', 'Milky Way: Xiang & Rix 2022; Helmi et al. 2018', 'The Sun: Sackmann, Boothroyd & Kraemer 1993; Schröder & Smith 2008', 'Andromeda: van der Marel et al. 2019', 'Far future: Adams & Laughlin 1997'], world: X.World.SOURCES, people: X.People.SOURCES };
const recRows = (k, sim, lab) => recs[k].map(d => ({ simulation: k, event: short(typeof d.text === 'function' ? (d.name || d.id) : d.text), 'real date': lab(d.t), type: d.open ? 'arises from the state of the simulation' : d.kind === 'chance' ? 'cause outside the simulation' : 'caused', 'caused by': [d.after, ...(d.needs || [])].filter(Boolean).map(id => sim.g.by[id] ? short(sim.g.by[id].text) : id).join('; '), 'can be prevented by name': d.name || '', source: d.src || '' }));
const allRec = sims.flatMap(([k, , , sim, lab]) => recRows(k, sim, lab));
const setRows = [...X.Universe.SETTINGS.map(c => ({ simulation: 'universe', setting: c[1], 'real value': c[2], min: c[3], max: c[4], unit: c[6], note: c[7] })), ...X.People.SETTINGS.map(s => ({ simulation: 'people', setting: s.name, 'real value': s.def, min: s.min, max: s.max, unit: s.unit, note: s.note }))];
const vRows = [...varRows('universe', X.Vocab.UNIVERSE), ...varRows('world', X.Vocab.WORLD), ...varRows('people', X.Vocab.PEOPLE)];
let hb = `<p class="meta">How the three simulations work, the record they hold, and everything you can change.</p>
<h2>How it works</h2>
<div class="note"><b>Life power and mana</b><small>The bang's raw power drove inflation and then split into energy and matter. The part that never split is life power: it lies thin everywhere and is what creates living beings. Where it gathers thickly (stars, planet cores) it becomes mana, the most efficient source of power there is, which enhances and powers them. Mana rises from the core through veins in the rock; a little of it hardens into crystal as it goes, so the veins thin over billions of years and mana's push on life weakens with them. Land on a vein is lush. Engines burn crystal, a store that runs out. Three layers: the below forms by itself under the world and formless spirits arise there; the gods build Ammaruun above; cored beasts arise on the veins and one line becomes the titans, who eat the veins down until the land can no longer feed a giant and they starve, a few surviving in the deep sea; drops of the dark sea leak in through the skin and wear it; one falls on this world, sinks to the bottom of the below and rots it by touch into Uldaska, and the spirits flee up to become the folk spirits; once the world is finished the gods go to war, Death and Endings alone against the rest: a thrown weapon makes the Struck Sea, Death is cast down into the below, its fall tears the pit and dries the veins of the Deadland, and Time and Order takes the Throne; the victors make souls, which are born with each body, go down a river at death and are born again, growing older with every life, and which survive resets; with Death chained its domain goes wild, about two souls in a thousand deaths are lost to the dark sea, so deaths are uneven and the dead sometimes rise, most often in the Deadland and where many have just died; thin spots between layers open and close, turning a land's weather strange for a season or hanging a sourceless light over it. Evolution runs at the Earth's pace; near the veins life changes faster and stranger and is hardier, a small push on life as a whole (5% and 4% at most); using mana takes a core, which forms in a soul about five hundred lives old (about four people in ten, of any race), and training. Magic costs the pool first, then the caster's own years of life, and it strains the mind the whole time. The Life power setting scales all of it; at 0 nothing ever lives.</small></div>
<div class="note"><b>The nine</b><small>Where a knot of mana grows dense enough it wakes as a god. The nine primordials wake one by one as the densest mana in the cosmos passes what each needs (3.85 to 5.27 billion years after the first bang with the default settings). They are knots of power, so a reset does not unmake them: from the second cycle on they are there from the first moment.</small></div>
<div class="note"><b>Other worlds</b><small>Life power is everywhere, so other worlds have life too. The Universe counts them for our galaxy from the history of star formation: at least 300 million rocky worlds with seas by today (Bryson et al. 2021), life 840 million years after each forms, minds after 4.54 billion on one world in a hundred, and one people in a hundred star-faring (the two shares are guesses). None has gods. One star-farer, the Visitor, comes in the age of beasts.</small></div>
<div class="note"><b>The shaping</b><small>The gods that are awake choose the newly formed planet and are bound to it. Earth and Stone shapes first and names it Iveskaal; the other eight build on that, each when the thing it works with exists. Their feuds leave two odd places, different each cycle. Geology does the work slowly, so the seven continents and four great seas are finished only 33 million years before today. The World still runs on the Earth's measured record but tells every event as Iveskaal's own. Weather is harsher, so harvests swing a third more widely. </small></div>
<div class="note"><b>Lands and races</b><small>People live on Iveskaal's own map: sixty homelands on seven continents. Humans begin in the Cradle; first peoples branch from them where a group stays in one homeland for about 30,000 years; beast-born races wake where near-minded beasts live beside people on a vein; elder races were made by the gods. Races differ in lifespan and hold old grudges and friendships. People's events are still the Earth's record, retold with Iveskaal's places, until later rules give Iveskaal its own history.</small></div>
<div class="note"><b>The dark sea and the Watcher</b><small>The universe is a bubble in a timeless dark sea; the Big Bang was a dream of that sea bursting, and the sea's own stuff set hard around it as a skin. A Watcher watches one world. When its story is over (for now: when the last people are gone) the Watcher resets the whole cosmos from a copy of the first moment. Each reset tears the skin by ${X.Universe.SEA.TEAR * 100}% of its first thickness; the skin heals between resets, but only as well as the Watcher's gaze holds it and never all of the tear; each reset wears the gaze by ${X.Universe.SEA.WEAR * 100}%. When the skin is thinner than ${X.Universe.SEA.HOLD * 100}% divided by the gaze it cannot take another bang, and the bubble is unmade. From a whole skin that allows ${X.Universe.SEA_LAST} cycles; the default run is cycle ${X.Universe.SEA_NOW}. A copy made through a thinner skin is less exact, so each cycle's chance drifts a little from the first. This document shows one cycle.</small></div>
<div class="note"><b>Real data</b><small>Dates, sizes and measurements come from published science and history. Left alone, the run replays what happened.</small></div>
<div class="note"><b>Cause and effect</b><small>Every event follows from earlier events after the real gap of time, once its conditions hold. A late cause makes everything after it late; a cause that never comes takes its effects with it. A few events have causes outside what is simulated (an asteroid's orbit, a mantle plume) and keep their real dates.</small></div>
<div class="note"><b>The butterfly effect</b><small>Change one thing and the change travels down every chain of causes that leads from it, and nowhere else. The same change always gives the same history.</small></div>
<div class="note"><b>The pace of history</b><small>Among People, the time from a cause to its effect shortens when there are more people than there really were and lengthens when there are fewer (Kremer 1993).</small></div>
<div class="note"><b>Agents</b><small>Inside People, every land is a community that tries to stay fed and every state tries to stay secure and to grow. Failed harvest, empty stores, famine, flight, unrest, rebellion or conquest, ruined fields: wars, alliances, migrations and collapses happen when these pressures produce them. On the real record the agents only read the pressures; once history diverges, they make it.</small></div>
<div class="note"><b>Three simulations</b><small>The Universe (1-million-year steps) starts the World (100,000-year steps) when the Earth forms; the World starts People (1-year steps) if a line of descent comes to a mind. A child never runs ahead of its parent.</small></div>
<div class="note"><b>Evolution</b><small>A minor simulation inside the World (10,000-year steps) with one rule: it must follow the natural process of evolution. There is no list of what will live. Lines of descent inherit with small chance changes, the world selects among them, they split where there is room and end when they fit badly, and catastrophes take the large and the narrowly fitted first. The living make the oxygen, so the chain runs both ways. The pace of the great steps is the Earth's; what takes them, who holds the land, who dies and who inherits, and whether a mind ever comes, are not set anywhere.</small></div>
<h2>The record</h2>${sims.map(([k, name, icon, sim, lab]) => `<h3>${icon} ${name}: ${recs[k].length} events</h3>${table(['Real date', 'Event', 'Type', 'Caused by'], recRows(k, sim, lab).map(r => [r['real date'], r.event, r.type, r['caused by']]))}`).join('')}
<h2>Settings</h2>${table(['Simulation', 'Setting', 'Real value', 'Unit', 'Note'], setRows.map(r => [r.simulation, r.setting, r['real value'], r.unit, r.note]))}
<h2>Values rules can use</h2>${table(['Simulation', 'Scope', 'Name', 'Meaning', 'Can change'], vRows.map(r => Object.values(r)))}
<h2>Sources</h2>${sims.map(([k, name]) => `<h3>${name}</h3><ul>${SRC[k].map(s => `<li>${esc(s)}</li>`).join('')}</ul>`).join('')}`;
fs.writeFileSync(path.join(OUT, 'earth-handbook.html'), page('Earth: the handbook', hb));
// the spreadsheet
const r3 = v => v == null || !isFinite(v) ? '' : +v.toPrecision(4);
const evSheet = (k, sim, lab) => logs[k].slice(0, 2000).map(e => ({ when: lab(e.t), event: e.text, type: kind(e), 'because of': why(sim, e), key: e.big ? 'yes' : '' }));
const RID = X.People.RID, YEARS = X.People.YEARS, POP = X.People.POP;
XLSX.writeFile(book([
  ['Universe events', evSheet('universe', U, sims[0][4])], ['World events', evSheet('world', W, sims[1][4])], ['People events', evSheet('people', P, sims[2][4])],
  ['Universe over time', U.history.filter((h, i) => (h.t <= 2e11 ? i % 50 : i % 20) === 0).map(h => ({ 'age (years)': h.t, 'temperature K': r3(h.T), 'star birth (peak = 1)': r3(h.sfr), 'Sun brightness': r3(h.sunL) }))],
  ['World over time', W.history.filter((h, i) => i % 6 === 0 || Math.abs(h.ma) < 3).map(h => ({ 'million years ago': r3(h.ma), 'temperature °C': r3(h.T), 'CO2 ppm': r3(h.co2), 'oxygen %': r3(h.o2), 'living lines (Evolution)': h.lines || 0, 'animal diversity (100 = Earth today)': r3(h.life), 'Sun brightness': r3(h.L), 'day length h': r3(h.day) }))],
  ['Tree of life', W.evo ? W.evo.kinds.filter(k => k.tot >= 3).map(k => ({ kind: k.name, 'branched from': k.par >= 0 ? W.evo.kinds[k.par].name : '', 'arose': X.World.fmtMa(W.ma(k.born)), 'died out': k.gone == null ? 'still alive' : X.World.fmtMa(W.ma(k.gone)), 'lines alive': k.n, 'lines at its height': k.peak, 'lines ever': k.tot, 'the first of them': k.form })) : []],
  ['People over time', P.history.map(h => ({ year: Math.round(h.y), people: Math.round(h.pop), ...Object.fromEntries(RID.map((r, i) => [r, Math.round(h.r[i])])), 'CO2 ppm': r3(h.co2), 'temperature vs 1750 °C': r3(h.temp), 'income $': Math.round(h.gdp), 'life expectancy': r3(h.life) }))],
  ['Population record', YEARS.map((y, i) => ({ year: y, ...Object.fromEntries(RID.map(r => [r + ' (millions)', POP[r][i]])), 'world (millions)': +RID.reduce((s, r) => s + POP[r][i], 0).toFixed(1), note: y > 2025 ? (y > 2100 ? 'held near the last projection' : 'UN projection') : 'record' }))],
  ['Agents (model reading)', P.agents ? P.agents.log.map(e => ({ when: P.label(e.t), event: e.text, 'pressures behind it': e.why })) : []],
  ['The record', allRec], ['Settings', setRows], ['Rule values', vRows],
  ['Sources', sims.flatMap(([k, name]) => SRC[k].map(s => ({ simulation: name, source: s })))],
  ['Changelog', changelog.map(c => ({ date: c.date, commit: c.hash, change: c.msg }))]]), path.join(OUT, 'earth-data.xlsx'));
// remove documents of simulations that no longer exist
for (const f of fs.readdirSync(OUT)) if (/^(veyra|universe)-/.test(f)) fs.unlinkSync(path.join(OUT, f));
// the index page, opened from the SimLab launcher
const raw = f => `https://github.com/${REPO}/raw/main/web/docs/${f}`;
const n = k => logs[k].filter(e => e.t <= todayOf[k]).length;
const idx = `<p class="meta">Documents and spreadsheets for the simulation, rebuilt automatically whenever it changes. Pages open here; spreadsheets open in your phone's browser or spreadsheet app.</p>
<h2>Earth</h2>
<a class="card" href="earth-chronicle.html"><b>📜 The default run</b><p>The Universe (${n('universe')} events to today), the World (${n('world')}) and People (${n('people')}), in order, then what published projections say comes after. People peak at ${X.People.fmtPop(P.peak)} in ${P.label(P.peakY)}.</p></a>
<a class="card" href="earth-handbook.html"><b>📘 The handbook</b><p>How cause and effect and the butterfly effect work, every event in the record with its causes, every setting, every value rules can use, and the sources.</p></a>
<a class="card" href="${raw('earth-data.xlsx')}"><b>📊 Earth data (spreadsheet)</b><p>Events of all three simulations, each one over time, the population record, the causal record, settings, rule values, sources, changelog.</p></a>
<a class="card" href="https://github.com/${REPO}/blob/main/web/docs/earth-chronicle.md"><b>📝 The default run as Markdown</b><p>The same chronicle on GitHub, for copying into notes.</p></a>
<h2>Changes</h2>${table(['Date', 'Change'], changelog.slice(0, 40).map(c => [c.date, c.msg]))}`;
fs.writeFileSync(path.join(OUT, 'index.html'), page('SimLab documents', idx).replace('<a href="./">‹</a>', '<a href="../">‹</a>'));
console.log('Documents written to web/docs');
