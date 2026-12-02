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
// feed a civilisation from a finished cosmos run, the way the worker does live
function runPeople(Hm, cz, call, h, maxSteps) {
  const toYear = t => Hm.START_YEAR + (t - call);
  const samples = cz.envOut.filter(e => e.t >= call - 2e6);
  h.cosmicEvents = cz.evtOut.filter(e => e.t >= call).map(e => ({ ...e, year: toYear(e.t) }));
  const end = cz.events.find(e => /Big Rip|Big Crunch|maximum entropy/.test(e.text)); if (end) h.cosmicEnd = { year: toYear(end.t), cause: end.text.split(':')[0] };
  const so = cz.events.find(e => /last star fades/.test(e.text)); if (so) h.cosmicStarsOut = toYear(so.t);
  let si = 0, Lref = null; const tl = [];
  let next = h.year;
  while (h.alive && h.steps < maxSteps) {
    const tc = call + (h.year - Hm.START_YEAR);
    while (si < samples.length - 1 && samples[si + 1].t <= tc) si++;
    const s = samples[si]; if (s && Lref == null && s.L) Lref = s.L;
    const last = samples[samples.length - 1];
    h.env = last && last.gone && tc >= last.t ? { gone: true, Ts: 3000 } : s;
    if (s && s.L && Lref) h.sunlight = s.L / Lref;
    Hm.step(h, Infinity);
    if (h.year >= next) { tl.push({ ...h }); next = h.year < 0 ? h.year + 5000 : h.year < 3000 ? h.year + 50 : h.year * 2; }
  }
  return tl;
}

// =====================================================================================
// VERYA
function veyra() {
  const D = path.join(WEB, 'sims', 'fiction');
  const lore = JSON.parse(fs.readFileSync(path.join(D, 'lore.json'), 'utf8'));
  const X = sandbox(D, ['myth.js', 'tectonics.js', 'planet.js', 'cosmos.js', 'civ.js', 'vocab.js']);
  const fmtAge = X.Cosmos.fmtAge;
  const t0 = Date.now();
  const out = X.Planet.build({ ...lore.planet, untilMyr: 7000 });
  const M = out.myth;
  const cz = X.Cosmos.create({ names: lore.names }); X.Cosmos.setMyth(cz, { ripples: M.ripples, starAt: M.starAt });
  let call = null; while (!cz.ended) { X.Cosmos.step(cz); if (cz.humanityCall && call == null) call = cz.humanityCall.t; }
  let h = null, tl = [];
  if (call != null) {
    let hv = null; for (const x of M.heaven) if (x.t <= call) hv = x;
    X.Humanity.usePlanet({ regions: out.planet.regions, links: out.planet.links, origin: out.planet.origin, heaven: hv ? { heads: hv.heads, houses: hv.houses, demons: hv.demons, demonsAt: M.demonsBy && M.demonsBy <= call ? M.demonsBy : null, underRuler: hv.underRuler } : null });
    X.Humanity.calibrateRef({}, lore.planet.seed, lore.names);
    h = X.Humanity.create({}, lore.planet.seed, lore.names);
    tl = runPeople(X.Humanity, cz, call, h, 60000);
  }
  console.log('Veyra run', Date.now() - t0, 'ms');
  const S = M.summary, yearT = y => call + (y - X.Humanity.START_YEAR);
  // one merged timeline: the gods, the cosmos, the plates, the people
  const all = [];
  for (const e of M.ledger) all.push({ t: e.t, when: fmtAge(e.t), src: { founding: 'Founding Gods', heaven: 'Heaven', world: 'The world', underworld: 'The underworld' }[e.area] || 'Gods', icon: e.icon, text: e.text, major: e.major });
  for (const e of cz.events) if (e.kind !== 'earth' || /humans|appear/.test(e.text)) all.push({ t: e.t, when: fmtAge(e.t), src: 'Cosmos', icon: e.icon, text: e.text, major: e.kind === 'era' });
  for (const e of out.events) all.push({ t: out.formAt + e.age * 1e6, when: fmtAge(out.formAt + e.age * 1e6), src: 'Geology', icon: e.icon, text: e.text, major: false });
  if (h) for (const e of h.events) all.push({ t: yearT(e.year), when: X.Humanity.fmtYear(e.year), src: 'Humans', icon: e.icon, text: e.text, major: ['🧍', '👹', '⛓️', '👶', '🪦', '🏭', '🪐', '🙏'].includes(e.icon) });
  all.sort((a, b) => a.t - b.t);
  const war = S.war, eras = [
    ['The waking', 0, S.founding.find(f => f.name === 'the Gentle One').settled],
    ['The Great Gods and the forging', S.founding.find(f => f.name === 'the Gentle One').settled, M.formAt],
    ['A young world, and Heaven', M.formAt, war ? war.start : Infinity],
    ['The War in Heaven', war ? war.start : Infinity, war ? war.end + 3e6 : Infinity],
    ['The reign of Time', war ? war.end + 3e6 : Infinity, call || Infinity],
    ['The humans', call || Infinity, Infinity]];
  // ---- the chronicle (HTML + Markdown) ----
  const key = [
    ['The world forms', fmtAge(M.formAt)], ['Heaven is made', S.heavenMade ? fmtAge(S.heavenMade) : '—'], ['The War in Heaven', war ? `${fmtAge(war.start)}, ${Math.round((war.end - war.start) / 1e6)} million years, ${war.battles} battles` : 'never'],
    ['Order the Great Gods fell', war ? war.dead.join(', ') : '—'], ['The Twelve made', S.twelveAt ? fmtAge(S.twelveAt) : '—'], ['Civil wars of Heaven (whole run)', S.civilWars.length],
    ['The underworld', S.under.ruler ? `${S.under.ruler}, from ${fmtAge(S.under.since)}` : 'never entered'], ['First demons', S.under.demonsAt ? fmtAge(S.under.demonsAt) : '—'],
    ['First humans', call ? fmtAge(call) : 'never'], ['The line of daughters', h && h.line ? `${h.line.mother} and the demon ${h.line.demon}, ${X.Humanity.fmtYear(h.line.start)}` : '—'],
    ['Kael', h && h.line && h.line.kael ? `born ${X.Humanity.fmtYear(h.line.kael)} after ${h.line.gen} generations` : 'not born'], ['The humans', h ? (h.alive ? 'still alive when the run stopped' : `last of them ${X.Humanity.fmtYear(h.year)} — ${h.cause}`) : '—']];
  let body = `<p class="meta">The default history of Veyra (seed ${lore.planet.seed}, default settings, no rules), told event by event from the simulation's ledger.</p>` + table(['', 'Default run'], key) +
    `<div class="toc">${eras.map((e, i) => `<a href="#era${i}">${esc(e[0])}</a>`).join('')}</div>`;
  let md = `# Veyra — the chronicle\n\nThe default history (seed ${lore.planet.seed}, default settings, no rules). Generated ${when} from commit ${commit}.\n\n| | Default run |\n|---|---|\n${key.map(([a, b]) => `| ${a} | ${b} |`).join('\n')}\n`;
  eras.forEach(([name, a, b], i) => {
    const evs = all.filter(e => e.t >= a && e.t < b && !(e.src === 'Geology' && /mountain range|weld together/.test(e.text)));
    body += `<h2 id="era${i}">${esc(name)}</h2>` + evs.map(e => evRow(e.when, e.icon, (e.src === 'Humans' || e.src === 'Cosmos' || e.src === 'Geology' ? '' : '') + e.text, e.major)).join('');
    md += `\n## ${name}\n\n` + evs.map(e => `- **${e.when}** ${e.icon} ${e.major ? '**' + e.text + '**' : e.text}`).join('\n') + '\n';
  });
  fs.writeFileSync(path.join(OUT, 'veyra-chronicle.html'), page('Veyra — the chronicle', body));
  fs.writeFileSync(path.join(OUT, 'veyra-chronicle.md'), md);
  // ---- the handbook ----
  const setRows = [...settingsRows('Cosmos', X.Cosmos.CONSTANTS), ...settingsRows('Gods', X.Myth.SETTINGS.map(([k, l, d, a, b, st, u, hp]) => [k, l, d, a, b, st, u, 'Steps', hp])), ...settingsRows('People', X.Humanity.CONSTANTS)];
  const vRows = [...varRows('Cosmos', X.Vocab.COSMOS), ...varRows('People', X.Vocab.HUMANITY)];
  let hb = `<p class="meta">Everything about how Veyra works: the rules added to the world, every setting, and every value a rule can read or change.</p><div class="toc"><a href="#notes">World notes</a><a href="#settings">Settings</a><a href="#vars">Rule values</a><a href="#lang">Writing rules</a><a href="#files">How it is built</a></div>`;
  hb += `<h2 id="notes">World notes — every rule added, newest first</h2>` + lore.notes.slice().reverse().map(n => `<div class="note"><b>${esc(n.title)}</b><small>${esc(n.date)}</small><div>${esc(n.text)}</div></div>`).join('');
  hb += `<h2 id="settings">Settings</h2>` + table(['Simulation', 'Group', 'Setting', 'Default', 'Range', 'What it does'], setRows.map(r => [r.simulation, r.group, r.setting, `${r.default} ${r.unit}`, `${r.min} – ${r.max}`, r.help]));
  hb += `<h2 id="vars">Values rules can use</h2>` + table(['Simulation', 'Scope', 'Name', 'Meaning', 'Can change'], vRows.map(r => [r.simulation, r.scope, r.name, r.meaning, r['rules can change it']]));
  hb += `<h2 id="lang">Writing rules</h2><p>Each rule starts with <code>IF</code>, <code>WHEN</code>, <code>AT AGE</code> (Cosmos), <code>AT YEAR</code> (people), <code>EVERY n YEARS</code>, <code>ONCE</code> or <code>EACH REGION</code>, then <code>THEN</code> and actions separated by <code>;</code> or new lines, for example <code>ONCE IF tech &gt;= 2.8 THEN beliefPush = 0.5; log "The age of doubt"</code>. Number words (thousand, million, billion) work.</p>`;
  hb += `<h2 id="files">How it is built</h2>` + table(['File', 'What it does'], [['myth.js', 'The gods\' history: a ledger with named causes, character sheets, keyed dice, the War in Heaven, Heaven, the underworld; ripples to the other sims'], ['tectonics.js', 'Plate tectonics on a 2° grid, 10-million-year steps; the gods can steer it'], ['planet.js', 'Runs the myth and the plates together and turns the result into the world\'s regions'], ['cosmos.js', 'The universe from the Big Bang: expansion, mana, stars, the forged star and world, climate, life'], ['civ.js', 'Human history: regions, technology, people, belief, souls, demons, false gods, the line of daughters'], ['vocab.js / rules.js', 'The values rules can use, and the rule language'], ['lore.json', 'Names, the world seed and the World notes']]);
  fs.writeFileSync(path.join(OUT, 'veyra-handbook.html'), page('Veyra — the handbook', hb));
  // ---- the spreadsheet ----
  const sheets = [
    ['Summary', [...key.map(([a, b]) => ({ item: a, 'default run': b })), { item: 'Generated', 'default run': when }, { item: 'Commit', 'default run': commit }]],
    ['Timeline', all.map(e => ({ 'years since the Big Bang': Math.round(e.t), when: e.when, source: e.src, icon: e.icon, event: e.text, major: e.major ? 'yes' : '' }))],
    ['Founding Gods', S.founding.map(f => ({ name: f.name, nature: f.traits.join(', '), woke: fmtAge(f.wake), settled: f.settled ? fmtAge(f.settled) : '', where: f.place || '', rule: f.alone ? 'alone' : f.children.length ? 'with lesser gods: ' + f.children.map(c => `${c.name} (${c.role}; ${c.fate || ''})`).join('; ') : '', 'forbade dark energy': f.banned ? fmtAge(f.banned) : 'never', 'secretly used it': f.darkTouched ? fmtAge(f.darkTouched) : '', friends: f.friends.join(', '), grudges: f.enemies.join(', '), purposes: f.goals.map(g => `${g.state === 'achieved' ? '✓' : g.state === 'failed' ? '✗' : '…'} ${g.what}`).join('; '), works: f.made.join(', ') }))],
    ['Great Gods', S.great.map(g => ({ god: g.the, nature: g.traits.join(', '), servants: g.servants, champion: g.champion, fate: g.alive ? 'lives' : `killed by ${g.killedBy || 'Time'}`, when: g.died ? fmtAge(g.died) : '' }))],
    ['Heads of Heaven', S.heads.map(x => ({ name: x.name, domain: x.domain, sex: x.sex === 'f' ? 'goddess' : 'god', house: x.house || '', origin: x.raised ? 'the Raised' : 'made by Time', from: fmtAge(x.born), fate: x.cast ? 'cast down' : x.alive ? 'holds the seat' : 'dead', when: x.cast ? fmtAge(x.cast) : !x.alive && x.died ? fmtAge(x.died) : '', nature: x.traits.join(', ') }))],
    ['Heaven over time', M.heaven.filter((s, i) => i % 10 === 0).map(s => { const by = id => (s.heads.find(x => x.id === id) || {}).name || ''; const tot = s.houses.reduce((a, x) => a + x.share, 0) || 1; const r = { when: fmtAge(s.t), 'right hand': by(s.right), 'high circle': s.high.map(by).join(', '), 'keepers of the law': s.keepers || '', 'Kiviin chapters': s.chapters, demons: s.demons, 'ruler below': s.underRuler || '' }; for (const x of s.houses) r[x.name + ' %'] = Math.round(x.share / tot * 100); return r; })],
    ['Civil wars', S.civilWars.map(c => ({ n: c.n, began: fmtAge(c.at), rebel: c.rebel, domain: c.rebelDomain, 'rose with': c.rebels.join(', '), 'stood with Time': c.loyal.join(', '), winner: c.won, 'rebel\'s fate': c.fate || '', 'Heads killed': c.killed.join(', ') }))],
    ['Kiviin', [...S.kiviin.map(k => ({ type: 'chapter', name: k.name, text: '', added: fmtAge(k.at), broken: '' })), ...S.laws.map(l => ({ type: 'law', name: l.name, text: l.text, added: '', broken: l.broken }))]],
    ['Regions', out.planet.regions.map(g => ({ region: g.name, 'area (million km²)': +g.area.toFixed(1), latitude: +g.lat.toFixed(0), farmland: +g.fert.toFixed(2), mountains: +g.mount.toFixed(2), mana: +(g.mana || 0).toFixed(2), coast: +g.coast.toFixed(2), origin: g.idx === out.planet.origin ? 'first humans' : '' }))],
    ['Humans over time', tl.map(x => ({ year: X.Humanity.fmtYear(x.year), era: x.era, people: Math.round(x.people), technology: +x.techLevel.toFixed(2), 'warming °C': +(x.warming || 0).toFixed(2), 'CO2 ppm': Math.round(x.co2 || 0), belief: +(x.belief || 0).toFixed(2), 'false faith': +(x.falseShare || 0).toFixed(3), 'souls in Heaven': Math.round(x.heaven || 0), 'souls in the underworld': Math.round(x.hell || 0) }))],
    ['Human wars', h ? (h.wars || []).map(w => ({ year: X.Humanity.fmtYear(w.year), attacker: w.a, defender: w.b, winner: w.winner, cause: w.why, dead: w.dead })) : []],
    ['Settings', setRows], ['Rule values', vRows],
    ['World notes', lore.notes.map(n => ({ date: n.date, rule: n.title, text: n.text }))],
    ['Changelog', changelog.map(c => ({ date: c.date, commit: c.hash, change: c.msg }))]];
  XLSX.writeFile(book(sheets), path.join(OUT, 'veyra-data.xlsx'));
  return { events: all.length, kael: h && h.line && h.line.kael, humans: call };
}

// =====================================================================================
// UNIVERSE (the real Earth)
function universe() {
  const D = path.join(WEB, 'sims', 'universe');
  const X = sandbox(D, ['cosmos.js', 'nations.js', 'humanity.js', 'vocab.js']);
  const fmtAge = X.Cosmos.fmtAge;
  X.Humanity.setNationData(JSON.parse(fs.readFileSync(path.join(D, 'data', 'world.json'), 'utf8')));
  const t0 = Date.now();
  const cz = X.Cosmos.create({}); let call = null; while (!cz.ended) { X.Cosmos.step(cz); if (cz.humanityCall && call == null) call = cz.humanityCall.t; }
  let h = null, tl = [];
  if (call != null) { h = X.Humanity.create({}, 42); tl = runPeople(X.Humanity, cz, call, h, 200000); }
  console.log('Universe run', Date.now() - t0, 'ms');
  const yearT = y => call + (y - X.Humanity.START_YEAR);
  const all = cz.events.filter(e => e.kind !== 'earth').map(e => ({ t: e.t, when: fmtAge(e.t), src: 'Cosmos', icon: e.icon, text: e.text, major: e.kind === 'era' }));
  if (h) for (const e of h.events) if (!/eruption|asteroid/.test(e.text)) all.push({ t: yearT(e.year), when: X.Humanity.fmtYear(e.year), src: 'Humanity', icon: e.icon, text: e.text, major: ['🪦', '🏭', '🪐', '🌾'].includes(e.icon) });
  all.sort((a, b) => a.t - b.t);
  const setRows = [...settingsRows('Cosmos', X.Cosmos.CONSTANTS), ...settingsRows('Humanity', X.Humanity.CONSTANTS)];
  const vRows = [...varRows('Cosmos', X.Vocab.COSMOS), ...varRows('Humanity', X.Vocab.HUMANITY)];
  let body = `<p class="meta">The default run of the Universe sim (no rules): the real cosmos and Earth, with humanity inside it.</p><div class="toc"><a href="#cos">The cosmos</a><a href="#hum">Humanity</a><a href="#settings">Settings</a><a href="#vars">Rule values</a></div>`;
  body += `<h2 id="cos">The cosmos</h2>` + all.filter(e => e.src === 'Cosmos').map(e => evRow(e.when, e.icon, e.text, e.major)).join('');
  body += `<h2 id="hum">Humanity</h2>` + all.filter(e => e.src === 'Humanity').slice(0, 400).map(e => evRow(e.when, e.icon, e.text, e.major)).join('');
  body += `<h2 id="settings">Settings</h2>` + table(['Simulation', 'Group', 'Setting', 'Default', 'Range', 'What it does'], setRows.map(r => [r.simulation, r.group, r.setting, `${r.default} ${r.unit}`, `${r.min} – ${r.max}`, r.help]));
  body += `<h2 id="vars">Values rules can use</h2>` + table(['Simulation', 'Scope', 'Name', 'Meaning', 'Can change'], vRows.map(r => [r.simulation, r.scope, r.name, r.meaning, r['rules can change it']]));
  fs.writeFileSync(path.join(OUT, 'universe-handbook.html'), page('Universe — the default run and handbook', body));
  XLSX.writeFile(book([
    ['Summary', [{ item: 'Humans appear', value: call ? fmtAge(call) : 'never' }, { item: 'Humanity ends', value: h ? (h.alive ? 'still alive at the end of the run' : `${X.Humanity.fmtYear(h.year)} — ${h.cause}`) : '—' }, { item: 'Universe ends', value: cz.ended }, { item: 'Generated', value: when }, { item: 'Commit', value: commit }]],
    ['Timeline', all.map(e => ({ 'years since the Big Bang': Math.round(e.t), when: e.when, source: e.src, icon: e.icon, event: e.text }))],
    ['Humanity over time', tl.map(x => ({ year: X.Humanity.fmtYear(x.year), phase: x.phase, era: x.era, people: Math.round(x.people), technology: +x.techLevel.toFixed(2), 'warming °C': +(x.warming || 0).toFixed(2), 'CO2 ppm': Math.round(x.co2 || 0), colonies: Math.round(x.colonies || 0) }))],
    ['Settings', setRows], ['Rule values', vRows],
    ['Changelog', changelog.map(c => ({ date: c.date, commit: c.hash, change: c.msg }))]]), path.join(OUT, 'universe-data.xlsx'));
}

// =====================================================================================
const v = veyra(); universe();
// the index page, opened from the SimLab launcher
const raw = f => `https://github.com/${REPO}/raw/main/web/docs/${f}`;
const idx = `<p class="meta">Documents and spreadsheets for every simulation, rebuilt automatically whenever a simulation changes. Pages open here; spreadsheets open in your phone's browser or spreadsheet app.</p>
<h2>Veyra</h2>
<a class="card" href="veyra-chronicle.html"><b>📜 The chronicle</b><p>The whole default history, from the black ocean to the humans: ${v.events.toLocaleString('en-US')} events in order${v.kael ? ', down to Kael' : ''}.</p></a>
<a class="card" href="veyra-handbook.html"><b>📘 The handbook</b><p>Every rule you have added (the World notes), every setting and every value rules can use.</p></a>
<a class="card" href="${raw('veyra-data.xlsx')}"><b>📊 Veyra data (spreadsheet)</b><p>Timeline, Founding Gods, Great Gods, Heads of Heaven, Heaven over time, civil wars, the Kiviin, regions, humans over time, settings, rule values, World notes, changelog.</p></a>
<a class="card" href="https://github.com/${REPO}/blob/main/web/docs/veyra-chronicle.md"><b>📝 The chronicle as Markdown</b><p>The same chronicle on GitHub, for copying into notes.</p></a>
<h2>Universe</h2>
<a class="card" href="universe-handbook.html"><b>🌌 The default run and handbook</b><p>The cosmos and humanity in the default run, every setting and every value rules can use.</p></a>
<a class="card" href="${raw('universe-data.xlsx')}"><b>📊 Universe data (spreadsheet)</b><p>Timeline, humanity over time, settings, rule values, changelog.</p></a>
<h2>Changes</h2>${table(['Date', 'Change'], changelog.slice(0, 40).map(c => [c.date, c.msg]))}`;
fs.writeFileSync(path.join(OUT, 'index.html'), page('SimLab documents', idx).replace('<a href="./">‹</a>', '<a href="../">‹</a>'));
console.log('Documents written to web/docs');
