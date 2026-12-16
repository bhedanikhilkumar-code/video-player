// Which live regions does the timer graph write?
//
// A live region is announced on every text change, so a line rewritten by a countdown or a repaint talks over whatever
// the person is listening to. Rounds 9887, 9888, 9910, 9911 and 9913 each found one of these by driving the app; this
// script finds the candidates without a browser, so the driving starts from a short list instead of from the whole page.
//
// How it works: parse the bundle the page names with acorn, map every setInterval/setTimeout call site to its enclosing
// function, close a call graph over those seeds by callee name, then find every write to .textContent on an element that
// is a live region in the markup. The element is resolved both ways it is written in this app - $("id") / getElementById
// and a variable that was assigned from it, which is how renderStats writes and why a scan that only looks for the call
// form finds nothing.
//
// READ THIS BEFORE QUOTING THE NUMBER: timer-reachable is not timer-only. A function called from a timer and also from a
// click counts here, and a candidate is a place to look, not a defect. The count this prints is a candidate count; the
// finding count is what driving proves, one candidate at a time.
//
// Usage: node scripts/check-live-region-timers.cjs [app-*.js]
const fs = require('node:fs');
const path = require('node:path');

function acorn() {
  try { return require('acorn'); }
  catch (err) {
    console.error('check-live-region-timers: this worktree has no acorn parser (a devDependency). Run `npm install` here.');
    process.exit(2);
  }
}

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let bundle = process.argv[2];
if (!bundle) {
  const named = [...html.matchAll(/app-1\.[0-9a-f]{10}\.js/g)].map((m) => m[0]);
  if (!named.length) { console.error('check-live-region-timers: index.html names no app bundle'); process.exit(2); }
  bundle = named[0];
}
const src = fs.readFileSync(path.join(root, bundle), 'utf8');

// 1. the live regions, and whether they are already silent
const live = new Map();
for (const m of html.matchAll(/<[^>]{0,400}?id="([A-Za-z0-9_:-]+)"[^>]{0,400}?>/g)) {
  const tag = m[0];
  if (!/role="(?:status|alert)"|aria-live=/.test(tag)) continue;
  const al = tag.match(/aria-live="([^"]*)"/);
  live.set(m[1], !!(al && al[1] === 'off'));
}

// 2. one walk: function spans, timer call sites, calls by name, writes to a live region
const ast = acorn().parse(src, { ecmaVersion: 2022, sourceType: 'script', allowReturnOutsideFunction: true });
const fns = [];
const timerCalls = [];
const calls = [];
const writes = [];
const varToId = new Map();
(function walk(node, parents) {
  if (!node || typeof node.type !== 'string') return;
  if (/Function/.test(node.type) && node.body) fns.push({ node, start: node.start, end: node.end, parents: parents.slice() });
  if (node.type === 'CallExpression') {
    const c = node.callee;
    const name = c && ((c.type === 'Identifier' && c.name) || (c.type === 'MemberExpression' && c.property && c.property.name));
    if (name === 'setInterval' || name === 'setTimeout') timerCalls.push(node.start);
    if (name) calls.push({ name, pos: node.start });
  }
  if (node.type === 'VariableDeclarator' && node.id && node.id.name && node.init && node.init.type === 'CallExpression') {
    const a = node.init.arguments && node.init.arguments[0];
    if (a && a.type === 'Literal' && typeof a.value === 'string') varToId.set(node.id.name, a.value);
  }
  if (node.type === 'AssignmentExpression' && node.left && node.left.type === 'MemberExpression') {
    const prop = node.left.property && node.left.property.name;
    if (prop === 'textContent' || prop === 'innerHTML') {
      const obj = node.left.object;
      if (obj.type === 'CallExpression' && obj.arguments && obj.arguments[0] && obj.arguments[0].type === 'Literal') {
        writes.push({ id: obj.arguments[0].value, pos: node.start });
      } else if (obj.type === 'Identifier' && varToId.has(obj.name)) {
        writes.push({ id: varToId.get(obj.name), pos: node.start });
      }
    }
  }
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (Array.isArray(v)) for (const c of v) walk(c, parents.concat([node]));
    else if (v && typeof v.type === 'string') walk(v, parents.concat([node]));
  }
})(ast, []);

fns.sort((a, b) => a.start - b.start);
const starts = fns.map((f) => f.start);
function fnAt(pos) {
  let lo = 0, hi = starts.length - 1, best = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (starts[mid] <= pos) { best = mid; lo = mid + 1; } else hi = mid - 1; }
  for (let k = best; k >= 0 && k > best - 400; k--) { const f = fns[k]; if (f.start <= pos && pos <= f.end) return f; }
  return null;
}
function nameOf(f) {
  if (!f) return null;
  const p = f.parents[f.parents.length - 1];
  if (p && p.type === 'VariableDeclarator' && p.id && p.id.name) return p.id.name;
  if (p && p.type === 'AssignmentExpression' && p.left && p.left.property && p.left.property.name) return p.left.property.name;
  if (f.node.id && f.node.id.name) return f.node.id.name;
  return null;
}

// 3. close the call graph over the timer seeds
const callsBy = new Map();
for (const c of calls) {
  const n = nameOf(fnAt(c.pos));
  if (!n) continue;
  if (!callsBy.has(n)) callsBy.set(n, new Set());
  callsBy.get(n).add(c.name);
}
const reach = new Set();
for (const pos of timerCalls) { const n = nameOf(fnAt(pos)); if (n) reach.add(n); }
const seeds = reach.size;
let changed = true;
while (changed) {
  changed = false;
  for (const f of [...reach]) {
    for (const g of callsBy.get(f) || []) {
      if (!reach.has(g)) { reach.add(g); changed = true; }
    }
  }
}

// 4. the candidates
const byId = new Map();
for (const w of writes) {
  if (!live.has(w.id) || live.get(w.id)) continue;
  const n = nameOf(fnAt(w.pos)) || '(top level)';
  if (!byId.has(w.id)) byId.set(w.id, new Set());
  byId.get(w.id).add(n);
}
const cand = [...byId.entries()].filter(([, s]) => [...s].some((n) => reach.has(n)));

console.log('check-live-region-timers: ' + bundle);
console.log('  live regions in index.html: ' + live.size + ', already silent: ' + [...live.values()].filter(Boolean).length);
console.log('  functions in the bundle: ' + fns.length + ', timer seeds: ' + seeds + ', timer-reachable: ' + reach.size);
console.log('  live regions written from timer-reachable code: ' + cand.length);
for (const [id, s] of cand.sort((a, b) => a[0].localeCompare(b[0]))) {
  const via = [...s].filter((n) => reach.has(n));
  const also = [...s].filter((n) => !reach.has(n));
  console.log('    ' + id.padEnd(22) + via.slice(0, 3).join(', ') + (also.length ? '  (also written by: ' + also.slice(0, 2).join(', ') + ')' : ''));
}
console.log('  Caveat: timer-reachable is not timer-only. A function called from a timer and also from a click counts, so this');
console.log('  is a candidate list, not a finding count. A candidate becomes a finding when driving the app shows the region');
console.log('  announcing a change the person did not cause - see docs/guard-discipline.md, rule 9.');
