// Rule language shared by the Cosmos and Humanity simulations.
//
//   IF warming > 2 THEN cleanGrowth += 1
//   AT YEAR 2040 THEN dust = 30; log "Asteroid!"          (Humanity: calendar year, negative = BCE)
//   AT AGE 14 billion THEN sunBoost = 1.1                 (Cosmos: years since the Big Bang)
//   EVERY 50 YEARS THEN ...       ONCE IF population > 10 THEN ...
//   EACH COUNTRY IF region == "Europe" THEN clean = 100   EACH REGION IF farming == 0 THEN tech += 0.1
//
// Numbers may use words: 3 billion, 2.5 million, 10 thousand, 1e12.
// Rules compile to closures (no eval), so a bad rule can't break the simulation.
(function (G) {
'use strict';

class RuleError extends Error { constructor(msg, line) { super(msg); this.line = line; } }
const KEYWORDS = new Set(['if', 'when', 'then', 'each', 'every', 'years', 'once', 'at', 'and', 'or', 'not', 'true', 'false', 'log', 'stop']);
const HEADS = new Set(['if', 'when', 'each', 'every', 'once', 'at']);
const SCALE = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
const FUNCS = {
  min: Math.min, max: Math.max, abs: Math.abs, sqrt: Math.sqrt, log: Math.log, log10: Math.log10, exp: Math.exp,
  round: Math.round, floor: Math.floor, ceil: Math.ceil, sin: Math.sin, cos: Math.cos, pow: Math.pow,
  clamp: (x, a, b) => Math.max(a, Math.min(b, x)), random: (a = 0, b = 1) => a + Math.random() * (b - a), chance: p => Math.random() < p,
};

function tokenize(src) {
  const toks = []; let i = 0, line = 1;
  const re = /[ \t\r]*(?:(#[^\n]*)|(\n)|(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|("(?:[^"\\]|\\.)*")|([A-Za-z_][A-Za-z0-9_]*)|(\+=|-=|\*=|\/=|==|!=|<=|>=|&&|\|\||[-+*\/%^<>=(),;!]))/y;
  while (i < src.length) {
    re.lastIndex = i; const m = re.exec(src);
    if (!m) { if (/^\s*$/.test(src.slice(i))) break; throw new RuleError(`Unexpected "${src.slice(i).trim()[0]}"`, line); }
    i = re.lastIndex;
    if (m[1]) continue;
    if (m[2]) { toks.push({ t: 'nl', line }); line++; continue; }
    if (m[3]) toks.push({ t: 'num', v: parseFloat(m[3]), line });
    else if (m[4]) toks.push({ t: 'str', v: JSON.parse(m[4]), line });
    else if (m[5]) { const lw = m[5].toLowerCase(); toks.push(KEYWORDS.has(lw) ? { t: 'kw', v: lw, line } : { t: 'id', v: m[5], line }); }
    else if (m[6]) toks.push({ t: 'op', v: m[6], line });
  }
  toks.push({ t: 'eof', line });
  return toks;
}

// vocab: { globals: {name: [desc, get(w), set?(w,v)]}, scopes: {country: {vars: {name: [desc, get(w,x), set?(w,x,v)]}, list: w => [...]}},
//          timeVar: 'year' | 'age', start }
function make(vocab) {
  const scopeNames = {};
  for (const k of Object.keys(vocab.scopes || {})) { scopeNames[k] = k; scopeNames[k + 's'] = k; if (k === 'country') scopeNames.countries = k; }

  function parse(src) {
    const toks = tokenize(src); let p = 0, scope = null;
    const peek = () => toks[p], next = () => toks[p++];
    const is = (t, v) => toks[p].t === t && (v === undefined || toks[p].v === v);
    const expect = (t, v, what) => { if (!is(t, v)) throw new RuleError(`Expected ${what || v || t} but found "${toks[p].v ?? 'end'}"`, toks[p].line); return next(); };
    const skipNl = () => { while (is('nl')) p++; };
    const PREC = { 'or': 1, '||': 1, 'and': 2, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6, '^': 7 };
    const eq = (a, b) => typeof a === 'string' || typeof b === 'string' ? String(a).toLowerCase() === String(b).toLowerCase() : a === b;
    function number() { let v = next().v; if (is('id') && SCALE[peek().v.toLowerCase()]) v *= SCALE[next().v.toLowerCase()]; return v; }
    function lookup(name, line) {
      const sc = scope && vocab.scopes[scope];
      const find = tbl => tbl && (tbl[name] ? name : Object.keys(tbl).find(k => k.toLowerCase() === name.toLowerCase()));
      let k;
      if (sc && (k = find(sc.vars))) return ['s', sc.vars[k], k];
      if ((k = find(vocab.globals))) return ['g', vocab.globals[k], k];
      for (const [sn, s] of Object.entries(vocab.scopes || {})) if (find(s.vars)) throw new RuleError(`"${name}" belongs to each ${sn} — start the rule with EACH ${sn.toUpperCase()}`, line);
      throw new RuleError(`Unknown value "${name}"`, line);
    }
    const getter = (name, line) => { const [kind, d] = lookup(name, line); return kind === 's' ? ctx => d[1](ctx.w, ctx.x) : ctx => d[1](ctx.w); };
    function prefix() {
      if (is('num')) { const v = number(); return () => v; }
      const t = next();
      if (t.t === 'str') return () => t.v;
      if (t.t === 'kw' && (t.v === 'true' || t.v === 'false')) { const v = t.v === 'true'; return () => v; }
      if ((t.t === 'kw' && t.v === 'not') || (t.t === 'op' && t.v === '!')) { const e = expr(2); return ctx => !e(ctx); }
      if (t.t === 'op' && t.v === '-') { const e = expr(6); return ctx => -e(ctx); }
      if (t.t === 'op' && t.v === '+') return expr(6);
      if (t.t === 'op' && t.v === '(') { const e = expr(0); expect('op', ')'); return e; }
      if (t.t === 'id') {
        if (is('op', '(')) {
          const f = FUNCS[t.v.toLowerCase()]; if (!f) throw new RuleError(`Unknown function "${t.v}"`, t.line);
          next(); const args = [];
          if (!is('op', ')')) { do { args.push(expr(0)); } while (is('op', ',') && next()); }
          expect('op', ')'); return ctx => f(...args.map(a => a(ctx)));
        }
        return getter(t.v, t.line);
      }
      throw new RuleError(`Unexpected "${t.v ?? 'end of rule'}"`, t.line);
    }
    function expr(minPrec) {
      let left = prefix();
      for (;;) {
        const t = peek(); const op = (t.t === 'op' || (t.t === 'kw' && (t.v === 'and' || t.v === 'or'))) ? t.v : null;
        const pr = op && PREC[op];
        if (!pr || (op !== '^' && pr <= minPrec) || (op === '^' && pr < minPrec)) break;
        next(); const right = expr(op === '^' ? pr - 1 : pr), l = left;
        left = ({
          'or': c => l(c) || right(c), '||': c => l(c) || right(c), 'and': c => l(c) && right(c), '&&': c => l(c) && right(c),
          '==': c => eq(l(c), right(c)), '!=': c => !eq(l(c), right(c)), '<': c => l(c) < right(c), '>': c => l(c) > right(c),
          '<=': c => l(c) <= right(c), '>=': c => l(c) >= right(c), '+': c => l(c) + right(c), '-': c => l(c) - right(c),
          '*': c => l(c) * right(c), '/': c => { const d = right(c); return d === 0 ? 0 : l(c) / d; }, '%': c => l(c) % right(c), '^': c => Math.pow(l(c), right(c)),
        })[op];
      }
      return left;
    }
    function action() {
      const t = peek();
      if (t.t === 'kw' && t.v === 'log') {
        next(); const s = expect('str', undefined, 'a message in "quotes"').v;
        const parts = s.split(/\{(\w+)\}/).map((seg, i) => i % 2 ? getter(seg, t.line) : () => seg);
        return ctx => ctx.log(parts.map(f => { const v = f(ctx); return typeof v === 'number' ? fmtNum(v) : v; }).join(''));
      }
      if (t.t === 'kw' && t.v === 'stop') { next(); return ctx => ctx.stop(); }
      const id = t.t === 'id' ? next() : expect('id', undefined, 'a value to change');
      const [kind, d, name] = lookup(id.v, id.line);
      if (!d[2]) throw new RuleError(`"${name}" can be read but not changed`, id.line);
      const op = expect('op', undefined, '=, +=, -=, *= or /=');
      if (!['=', '+=', '-=', '*=', '/='].includes(op.v)) throw new RuleError(`Use =, +=, -=, *= or /= after "${name}"`, op.line);
      const e = expr(0);
      const get = kind === 's' ? ctx => d[1](ctx.w, ctx.x) : ctx => d[1](ctx.w);
      const set = kind === 's' ? (ctx, v) => d[2](ctx.w, ctx.x, v) : (ctx, v) => d[2](ctx.w, v);
      const f = { '=': (a, b) => b, '+=': (a, b) => a + b, '-=': (a, b) => a - b, '*=': (a, b) => a * b, '/=': (a, b) => b ? a / b : a }[op.v];
      return ctx => { const v = f(+get(ctx) || 0, e(ctx)); if (typeof v === 'number' ? Number.isFinite(v) : true) set(ctx, v); };
    }
    function statement() {
      const line = peek().line; scope = null;
      const r = { line, each: null, every: 0, once: false, cond: null, at: null, actions: [] };
      let head = false;
      for (;;) {
        if (is('kw', 'each')) {
          next(); const s = is('id') && scopeNames[peek().v.toLowerCase()];
          if (!s) throw new RuleError('Write EACH ' + Object.keys(vocab.scopes || {}).map(x => x.toUpperCase()).join(' or EACH '), line);
          next(); r.each = s; scope = s; head = true;
        } else if (is('kw', 'every')) {
          next(); if (!is('num')) throw new RuleError('Write EVERY <number> YEARS', line);
          const n = number(); if (is('kw', 'years') || (is('id') && /^years?$/i.test(peek().v))) next(); r.every = Math.max(1, n); head = true;
        } else if (is('kw', 'once')) { next(); r.once = true; head = true; }
        else if (is('kw', 'at')) {
          next();
          if (is('id') && /^(year|age)$/i.test(peek().v)) {
            const w = next().v.toLowerCase();
            if (w !== vocab.timeVar) throw new RuleError(vocab.timeVar === 'age' ? 'Cosmos rules use AT AGE (years since the Big Bang)' : 'Humanity rules use AT YEAR (calendar year)', line);
          }
          if (!is('num') && !is('op', '-')) throw new RuleError('Write AT ' + vocab.timeVar.toUpperCase() + ' <number>', line);
          const neg = is('op', '-') ? (next(), -1) : 1; r.at = neg * number(); head = true;
        } else if (is('kw', 'if') || is('kw', 'when')) { next(); r.cond = expr(0); head = true; }
        else break;
      }
      if (!head) throw new RuleError('Start with IF, AT ' + vocab.timeVar.toUpperCase() + ', EVERY, ONCE or EACH', line);
      skipNl(); expect('kw', 'then', 'THEN'); skipNl();
      r.actions.push(action());
      for (;;) {
        if (is('op', ';') || is('nl')) { next(); skipNl(); if (is('eof') || (peek().t === 'kw' && HEADS.has(peek().v))) break; r.actions.push(action()); continue; }
        if (is('eof')) break;
        throw new RuleError(`Unexpected "${peek().v}" — separate actions with ;`, peek().line);
      }
      return r;
    }
    const out = []; skipNl();
    while (!is('eof')) { out.push(statement()); skipNl(); }
    return out;
  }

  function compile(text) {
    try { return { ok: true, statements: parse(text) }; } catch (e) { return { ok: false, error: e.message, line: e.line }; }
  }

  // Run rules for the interval (prevT, nowT]. hooks: { log(text, x), stop() }
  function apply(w, rules, prevT, nowT, hooks) {
    for (const rule of rules) {
      if (!rule.statements) continue;
      rule.state = rule.state || {};
      rule.statements.forEach((s, si) => {
        if (s.at != null && !(prevT < s.at && s.at <= nowT)) return;
        if (s.every) { const b = vocab.start ?? 0; if (Math.floor((nowT - b) / s.every) === Math.floor((prevT - b) / s.every)) return; }
        const targets = s.each ? (vocab.scopes[s.each].list(w) || []) : [null];
        for (const x of targets) {
          const key = si + ':' + (x ? (x.id || x.name) : '');
          if (s.once && rule.state[key]) continue;
          const ctx = { w, x, log: t => hooks.log(t, x), stop: hooks.stop };
          try {
            if (s.cond && !s.cond(ctx)) continue;
            for (const a of s.actions) a(ctx);
            if (s.once) rule.state[key] = 1;
          } catch (e) { /* one bad value never stops the simulation */ }
        }
      });
    }
  }
  return { compile, apply, vocab };
}

function fmtNum(v) {
  const a = Math.abs(v);
  if (a >= 1e15) return v.toExponential(2);
  if (a >= 1e12) return (v / 1e12).toFixed(2) + ' trillion';
  if (a >= 1e9) return (v / 1e9).toFixed(2) + ' billion';
  if (a >= 1e6) return (v / 1e6).toFixed(2) + ' million';
  if (a >= 100) return String(Math.round(v));
  if (a === 0) return '0';
  if (a < 0.01) return v.toExponential(1);
  return String(Math.round(v * 100) / 100);
}

G.Rules = { make, FUNCS, fmtNum };
})(typeof window !== 'undefined' ? window : self);
