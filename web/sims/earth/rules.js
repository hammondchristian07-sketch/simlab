// Rule language for the Earth simulation.
//
//   IF warming > 2 THEN cleanGrowth += 1
//   AT YEAR 2040 THEN solar *= 0.98; log "The Sun dims"
//   EVERY 50 YEARS THEN dust = 20
//   ONCE IF population > 10 THEN birthRate *= 0.8
//   EACH COUNTRY IF region == "Europe" THEN clean = max(clean, 80)
//
// Rules run at the start of every simulated year, top to bottom.
// Compiled into closures — no eval — so a bad rule can't break the page.
(function (global) {
'use strict';

const r1 = x => Math.round(x * 10) / 10;
// name: [description, getter, setter|null]
const GLOBAL = {
  year:          ['Current year', w => w.year],
  warming:       ['Warming vs pre-industrial (°C)', w => w.warming],
  temp:          ['Global mean temperature (°C)', w => w.meanTemp],
  co2:           ['Atmospheric CO₂ (ppm)', w => w.co2, (w, v) => w.co2 = Math.max(0, v)],
  solar:         ['Sun output (W/m², 1361 today)', w => w.solar, (w, v) => w.solar = Math.max(0, v)],
  orbit:         ['Distance from Sun (AU)', w => w.orbit, (w, v) => w.orbit = Math.max(0.1, v)],
  tilt:          ['Axial tilt (°)', w => w.tilt, (w, v) => w.tilt = Math.max(0, Math.min(90, v))],
  dayLength:     ['Day length (hours)', w => w.dayLength, (w, v) => w.dayLength = Math.max(1, v)],
  gravity:       ['Gravity (m/s²)', w => w.gravity, (w, v) => w.gravity = Math.max(0.5, v)],
  atmosphere:    ['Atmosphere mass (× Earth)', w => w.atmosphere, (w, v) => w.atmosphere = Math.max(0.01, v)],
  dust:          ['Sky-blocking dust/ash (W/m², decays 35%/yr)', w => w.dust, (w, v) => w.dust = Math.max(0, v)],
  albedo:        ['Extra planet reflectivity (0–0.5)', w => w.extraAlbedo, (w, v) => w.extraAlbedo = Math.max(-0.2, Math.min(0.5, v))],
  seaLevel:      ['Sea level rise since 2025 (m)', w => w.seaLevel, (w, v) => w.seaLevel = v],
  ice:           ['Planet ice cover (%)', w => w.ice],
  oceanPH:       ['Ocean pH', w => w.oceanPH],
  forest:        ['Forest cover (% of land)', w => w.forest, (w, v) => w.forest = Math.max(0, Math.min(60, v))],
  biodiversity:  ['Biodiversity (1 = 2025)', w => w.biodiversity, (w, v) => w.biodiversity = Math.max(0, v)],
  fish:          ['Fish stocks (1 = 2025)', w => w.fish, (w, v) => w.fish = Math.max(0, v)],
  population:    ['World population (billions)', w => w.pop / 1e9],
  gdp:           ['World GDP (trillion $)', w => w.gdp / 1e12],
  emissions:     ['CO₂ emissions (Gt/yr)', w => w.emissions],
  cleanEnergy:   ['Clean share of world energy (%)', w => w.cleanShare],
  food:          ['World food supply ÷ need', w => w.foodRatio],
  conflicts:     ['Countries at war', w => w.conflicts],
  techGrowth:    ['Productivity growth (%/yr)', w => w.techGrowth * 100, (w, v) => w.techGrowth = v / 100],
  cleanGrowth:   ['Clean energy push (1 = trend)', w => w.cleanGrowth, (w, v) => w.cleanGrowth = Math.max(0, v)],
  birthRate:     ['World birth-rate multiplier', w => w.birthMult, (w, v) => w.birthMult = Math.max(0, v)],
  deathRate:     ['World death-rate multiplier', w => w.deathMult, (w, v) => w.deathMult = Math.max(0, v)],
  efficiency:    ['Energy efficiency gain (%/yr)', w => w.efficiency * 100, (w, v) => w.efficiency = v / 100],
  carbonCapture: ['CO₂ pulled from the air (Gt/yr)', w => w.carbonCapture, (w, v) => w.carbonCapture = Math.max(0, v)],
  conflictProne: ['Conflict tendency multiplier', w => w.conflictProne, (w, v) => w.conflictProne = Math.max(0, v)],
};
const COUNTRY = {
  name:         ['Country name', (w, c) => c.name],
  region:       ['Africa, Americas, Asia, Europe, Oceania', (w, c) => c.region],
  subregion:    ['e.g. "Western Europe", "South America"', (w, c) => c.sub],
  lat:          ['Latitude', (w, c) => c.lat],
  lon:          ['Longitude', (w, c) => c.lon],
  pop:          ['Population (millions)', (w, c) => c.pop / 1e6, (w, c, v) => c.pop = Math.max(0, v * 1e6)],
  gdpPerCap:    ['GDP per person ($)', (w, c) => c.gdpcap, (w, c, v) => { const f = Math.max(50, v) / c.gdpcap; c.gdpcap *= f; c.potential *= f; }],
  growth:       ['Economic growth last year (%)', (w, c) => c.growth * 100],
  clean:        ['Clean energy share (%)', (w, c) => c.clean * 100, (w, c, v) => c.clean = Math.max(0, Math.min(1, v / 100))],
  emissions:    ['CO₂ emissions (Mt/yr)', (w, c) => c.co2],
  food:         ['Food security (1 = 2025)', (w, c) => c.foodSec],
  stress:       ['Social stress (war risk above ~0.3)', (w, c) => c.stress],
  war:          ['At war (1) or peace (0)', (w, c) => c.war, (w, c, v) => { c.war = v ? 1 : 0; c.warYears = 0; }],
  localTemp:    ['Local mean temperature (°C)', (w, c) => c.localT],
  localWarming: ['Local warming vs pre-industrial (°C)', (w, c) => c.anomaly],
  birthRate:    ['Birth-rate multiplier', (w, c) => c.birthMult, (w, c, v) => c.birthMult = Math.max(0, v)],
  deathRate:    ['Death-rate multiplier', (w, c) => c.deathMult, (w, c, v) => c.deathMult = Math.max(0, v)],
};
const FUNCS = {
  min: Math.min, max: Math.max, abs: Math.abs, sqrt: Math.sqrt, log: Math.log, exp: Math.exp,
  round: Math.round, floor: Math.floor, ceil: Math.ceil, sin: Math.sin, cos: Math.cos,
  clamp: (x, a, b) => Math.max(a, Math.min(b, x)),
  random: (a = 0, b = 1) => a + Math.random() * (b - a),
  chance: p => Math.random() < p,
};
const KEYWORDS = new Set(['if', 'when', 'then', 'each', 'country', 'countries', 'every', 'years', 'once', 'at', 'and', 'or', 'not', 'true', 'false', 'log', 'stop']);
const HEADS = new Set(['if', 'when', 'each', 'every', 'once', 'at']);

class RuleError extends Error { constructor(msg, line) { super(msg); this.line = line; } }

function tokenize(src) {
  const toks = []; let i = 0, line = 1;
  const re = /[ \t\r]*(?:(#[^\n]*)|(\n)|(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|("(?:[^"\\]|\\.)*")|([A-Za-z_][A-Za-z0-9_]*)|(\+=|-=|\*=|\/=|==|!=|<=|>=|&&|\|\||[-+*\/%^<>=(),;!]))/y;
  while (i < src.length) {
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) { if (/^\s*$/.test(src.slice(i))) break; throw new RuleError(`Unexpected "${src.slice(i).trim()[0]}"`, line); }
    i = re.lastIndex;
    if (m[1]) continue;
    if (m[2]) { toks.push({ t: 'nl', line }); line++; continue; }
    if (m[3]) toks.push({ t: 'num', v: parseFloat(m[3]), line });
    else if (m[4]) toks.push({ t: 'str', v: JSON.parse(m[4]), line });
    else if (m[5]) { const lw = m[5].toLowerCase(); toks.push(KEYWORDS.has(lw) ? { t: 'kw', v: lw, line, raw: m[5] } : { t: 'id', v: m[5], line }); }
    else if (m[6]) toks.push({ t: 'op', v: m[6], line });
  }
  toks.push({ t: 'eof', line });
  return toks;
}

function parse(src) {
  const toks = tokenize(src); let p = 0;
  const peek = () => toks[p], next = () => toks[p++];
  const is = (t, v) => toks[p].t === t && (v === undefined || toks[p].v === v);
  const expect = (t, v, what) => { if (!is(t, v)) throw new RuleError(`Expected ${what || v || t} but found "${toks[p].v ?? 'end'}"`, toks[p].line); return next(); };
  const skipNl = () => { while (is('nl')) p++; };
  let scope = 'global';

  // Pratt expression parser
  const PREC = { 'or': 1, '||': 1, 'and': 2, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6, '^': 7 };
  function prefix() {
    const t = next();
    if (t.t === 'num') return () => t.v;
    if (t.t === 'str') return () => t.v;
    if (t.t === 'kw' && (t.v === 'true' || t.v === 'false')) { const v = t.v === 'true'; return () => v; }
    if (t.t === 'kw' && t.v === 'not' || t.t === 'op' && t.v === '!') { const e = expr(2); return ctx => !e(ctx); }
        if (t.t === 'op' && t.v === '-') { const e = expr(6); return ctx => -e(ctx); }
    if (t.t === 'op' && t.v === '+') return expr(6);
    if (t.t === 'op' && t.v === '(') { const e = expr(0); expect('op', ')'); return e; }
    if (t.t === 'id') {
      if (is('op', '(')) {
        const f = FUNCS[t.v.toLowerCase()];
        if (!f) throw new RuleError(`Unknown function "${t.v}"`, t.line);
        next(); const args = [];
        if (!is('op', ')')) { do { args.push(expr(0)); } while (is('op', ',') && next()); }
        expect('op', ')');
        return ctx => f(...args.map(a => a(ctx)));
      }
      return varGetter(t.v, t.line);
    }
    throw new RuleError(`Unexpected "${t.v ?? 'end of rule'}"`, t.line);
  }
  function expr(minPrec) {
    let left = prefix();
    for (;;) {
      const t = peek(); const op = (t.t === 'op' || (t.t === 'kw' && (t.v === 'and' || t.v === 'or'))) ? t.v : null;
      const pr = op && PREC[op];
      if (!pr || pr <= minPrec && op !== '^' || (op === '^' && pr < minPrec)) break;
      next();
      const right = expr(op === '^' ? pr - 1 : pr);
      const l = left;
      left = ({
        'or': c => l(c) || right(c), '||': c => l(c) || right(c), 'and': c => l(c) && right(c), '&&': c => l(c) && right(c),
        '==': c => eq(l(c), right(c)), '!=': c => !eq(l(c), right(c)), '<': c => l(c) < right(c), '>': c => l(c) > right(c),
        '<=': c => l(c) <= right(c), '>=': c => l(c) >= right(c), '+': c => l(c) + right(c), '-': c => l(c) - right(c),
        '*': c => l(c) * right(c), '/': c => { const d = right(c); return d === 0 ? 0 : l(c) / d; }, '%': c => l(c) % right(c), '^': c => Math.pow(l(c), right(c)),
      })[op];
    }
    return left;
  }
  const eq = (a, b) => typeof a === 'string' || typeof b === 'string' ? String(a).toLowerCase() === String(b).toLowerCase() : a === b;
  function lookup(name, line) {
    if (scope === 'country' && COUNTRY[name]) return ['c', COUNTRY[name]];
    if (GLOBAL[name]) return ['g', GLOBAL[name]];
    const lower = name.toLowerCase();
    const all = { ...GLOBAL, ...(scope === 'country' ? COUNTRY : {}) };
    const guess = Object.keys(all).find(k => k.toLowerCase() === lower);
    if (guess) return lookup(guess, line);
    if (scope === 'global' && COUNTRY[name]) throw new RuleError(`"${name}" is a country value — start the rule with EACH COUNTRY`, line);
    throw new RuleError(`Unknown value "${name}"`, line);
  }
  function varGetter(name, line) {
    const [kind, d] = lookup(name, line);
    return kind === 'c' ? ctx => d[1](ctx.w, ctx.c) : ctx => d[1](ctx.w);
  }

  function action() {
    const t = peek();
    if (t.t === 'kw' && t.v === 'log') {
      next(); const s = expect('str', undefined, 'a message in "quotes"').v;
      const parts = s.split(/\{(\w+)\}/).map((seg, i) => i % 2 ? varGetter(seg, t.line) : () => seg);
      return ctx => ctx.log(parts.map(f => { const v = f(ctx); return typeof v === 'number' ? (Math.abs(v) >= 100 ? Math.round(v) : r1(v)) : v; }).join(''));
    }
    if (t.t === 'kw' && t.v === 'stop') { next(); return ctx => ctx.stop(); }
    const id = t.t === 'id' ? next() : expect('id', undefined, 'a value to change');
    const [kind, d] = lookup(id.v, id.line);
    if (!d[2]) throw new RuleError(`"${id.v}" can be read but not changed`, id.line);
    const op = expect('op', undefined, '=, +=, -=, *= or /=');
    if (!['=', '+=', '-=', '*=', '/='].includes(op.v)) throw new RuleError(`Use =, +=, -=, *= or /= after "${id.v}"`, op.line);
    const e = expr(0);
    const get = kind === 'c' ? ctx => d[1](ctx.w, ctx.c) : ctx => d[1](ctx.w);
    const set = kind === 'c' ? (ctx, v) => d[2](ctx.w, ctx.c, v) : (ctx, v) => d[2](ctx.w, v);
    const f = { '=': (a, b) => b, '+=': (a, b) => a + b, '-=': (a, b) => a - b, '*=': (a, b) => a * b, '/=': (a, b) => b ? a / b : a }[op.v];
    return ctx => { const v = f(get(ctx), e(ctx)); if (Number.isFinite(v)) set(ctx, v); };
  }

  function statement() {
    const line = peek().line; scope = 'global';
    const r = { line, each: false, every: 0, once: false, cond: null, atYear: null, actions: [] };
    let sawHead = false;
    for (;;) {
      if (is('kw', 'each')) { next(); if (!is('kw', 'country') && !is('kw', 'countries')) throw new RuleError('Write EACH COUNTRY', line); next(); r.each = true; scope = 'country'; sawHead = true; }
      else if (is('kw', 'every')) { next(); const n = expect('num', undefined, 'a number of years').v; if (is('kw', 'years') || (is('id') && /^years?$/i.test(peek().v))) next(); r.every = Math.max(1, Math.round(n)); sawHead = true; }
      else if (is('kw', 'once')) { next(); r.once = true; sawHead = true; }
      else if (is('kw', 'at')) { next(); if (is('id') && /^year$/i.test(peek().v)) next(); r.atYear = expect('num', undefined, 'a year').v; sawHead = true; }
      else if (is('kw', 'if') || is('kw', 'when')) { next(); r.cond = expr(0); sawHead = true; }
      else break;
    }
    if (!sawHead) throw new RuleError('Start the rule with IF, AT YEAR, EVERY, ONCE or EACH COUNTRY', line);
    skipNl();
    expect('kw', 'then', 'THEN');
    skipNl();
    r.actions.push(action());
    for (;;) {
      if (is('op', ';')) { next(); skipNl(); if (is('eof') || (peek().t === 'kw' && HEADS.has(peek().v))) break; r.actions.push(action()); continue; }
      if (is('nl')) { skipNl(); if (is('eof') || (peek().t === 'kw' && HEADS.has(peek().v))) break; r.actions.push(action()); continue; }
      if (is('eof')) break;
      throw new RuleError(`Unexpected "${peek().v}" — separate actions with ;`, peek().line);
    }
    return r;
  }

  const out = [];
  skipNl();
  while (!is('eof')) { out.push(statement()); skipNl(); }
  return out;
}

// Compile a rule card's text; returns {ok, statements, error, line}
function compile(text) {
  try { return { ok: true, statements: parse(text) }; }
  catch (e) { return { ok: false, error: e.message, line: e.line }; }
}

// Run all enabled rules against the world for the current year
function apply(w, compiled, onStop) {
  for (const rule of compiled) {
    if (!rule.statements) continue;
    rule.state = rule.state || {};
    const log = text => Earth.logEvent(w, '📜', text, ctxC && ctxC.id);
    let ctxC = null;
    for (let si = 0; si < rule.statements.length; si++) {
      const s = rule.statements[si];
      if (s.every && (w.year - 2025) % s.every !== 0) continue;
      if (s.atYear != null && w.year !== Math.round(s.atYear)) continue;
      const targets = s.each ? w.countries : [null];
      for (const c of targets) {
        if (c && c.pop <= 0) continue;
        const key = si + ':' + (c ? c.id : '');
        if (s.once && rule.state[key]) continue;
        ctxC = c;
        const ctx = { w, c, log, stop: onStop };
        try {
          if (s.cond && !s.cond(ctx)) continue;
          for (const a of s.actions) a(ctx);
          if (s.once) rule.state[key] = 1;
        } catch (e) { /* a runtime glitch in one rule never stops the world */ }
      }
    }
  }
}

global.Rules = { compile, apply, GLOBAL, COUNTRY, FUNCS };
})(window);
