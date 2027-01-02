/* Round 14733 (w3-storage): the rows the recent-files cleaner drops are counted by reason, and the shelf says them once. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

const ci = app.indexOf('function cleanLpHist505(v) {');
assert.ok(ci >= 0, 'the bundle still has the recent-files cleaner');
const endMarker = 'function cleanLpLoops7459';
const cleanSrc = app.slice(ci, app.indexOf(endMarker, ci));
const ri = app.indexOf('function readHist() {');
assert.ok(ri >= 0, 'the bundle still has the shelf history reader');
const readSrc = app.slice(ri, app.indexOf('\n', ri));

function clean(value, cap) {
  const ctx = { window: { __vpRecentMax12836: cap === undefined ? 40 : cap }, Object, String, Array, JSON, console };
  vm.runInNewContext(cleanSrc + '\nthis.__clean = cleanLpHist505;', ctx);
  const out = ctx.__clean(value);
  return { out, bad: ctx.__clean.lastBad, over: ctx.__clean.lastOver, dropped: ctx.__clean.lastDropped };
}

const good = (t) => ({ p: 1, t, d: 60 });
const healthy = { 'file:a.mp4|1|1': good(3), 'file:b.mp4|2|2': good(2) };
const h = clean(healthy);
assert.deepEqual(Object.keys(h.out).sort(), Object.keys(healthy).sort(), 'a healthy store keeps every row');
assert.equal(h.bad, 0, 'a healthy store has no refused rows');
assert.equal(h.over, 0, 'a healthy store trims nothing');
assert.equal(h.dropped, 0, 'a healthy store drops nothing');

const withBad = { 'file:a.mp4|1|1': good(3), 'file:bad.mp4|2|2': 'not a row', 'file:c.mp4|3|3': good(1) };
const b = clean(withBad);
assert.deepEqual(Object.keys(b.out).sort(), ['file:a.mp4|1|1', 'file:c.mp4|3|3'], 'the rows it can read are kept');
assert.equal(b.bad, 1, 'the row it could not read is counted');
assert.equal(b.dropped, 1, 'and the total counts it too');

const many = {};
for (let i = 0; i < 45; i++) many['file:f' + i + '.mp4|1|1'] = good(i);
const o = clean(many, 40);
assert.equal(Object.keys(o.out).length, 40, 'the cap still keeps 40 rows');
assert.equal(o.over, 5, 'the rows the cap trimmed are counted');
assert.equal(o.dropped, 5, 'and the total counts them too');

function open(why) {
  const said = [];
  const ctx = { window: { __vpCorruptNotice9389: () => {}, toast: (m) => said.push(m) }, localStorage: { getItem: () => JSON.stringify(healthy), setItem: () => {} },
    JSON, Object, String, Array, TypeError, console };
  if (why) ctx.window.__vpHistDropWhy505 = why;
  vm.runInNewContext(readSrc + '\nvar HK = "vp-lphist.v1"; this.__read = readHist;', ctx);
  ctx.__read();
  ctx.__read();
  return said;
}

const saidBad = open({ bad: 2, over: 0, cap: 40 });
assert.equal(saidBad.length, 1, 'the shelf says it once, not on every open');
assert.ok(/\b2\b/.test(saidBad[0]), 'the sentence names how many rows were left out');
assert.ok(/could not read/i.test(saidBad[0]), 'and why they were left out');

const saidOver = open({ bad: 0, over: 3, cap: 40 });
assert.equal(saidOver.length, 1, 'a trimmed store says it once');
assert.ok(/\b3\b/.test(saidOver[0]), 'the sentence names how many older rows went');
assert.ok(/40/.test(saidOver[0]), 'and the number the list keeps');

assert.deepEqual(open(null), [], 'a store that dropped nothing says nothing');

console.log('PASS the recent-files cleaner counts the rows it refuses and the rows its cap trims, and the shelf says how many and why once, and nothing when nothing was dropped');
