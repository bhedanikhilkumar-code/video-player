/* Round 14717 (w3-storage): a history store holding valid JSON of the wrong shape is copied and said once, like a damaged one. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

const i = app.indexOf('function readHist() {');
assert.ok(i >= 0, 'the bundle still has the shelf history reader');
const readHist = app.slice(i, app.indexOf('\n', i));

const HK = 'vp-lphist.v1';
const healthyMap = { 'file:a.mp4|10|1': { p: 3, t: 2, d: 60 }, 'file:b.mp4|20|2': { p: 1, t: 1, d: 30 } };
// Valid JSON, wrong shape: the store is a map of rows, and this is a list.
const WRONG = ['file:a.mp4|10|1', 'file:b.mp4|20|2'];

function run(mode) {
  const store = {};
  if (mode === 'healthy') store[HK] = JSON.stringify(healthyMap);
  if (mode === 'wrongShape') store[HK] = JSON.stringify(WRONG);
  if (mode === 'wrongString') store[HK] = JSON.stringify('just a name');
  if (mode === 'wrongNumber') store[HK] = '42';
  if (mode === 'damaged') store[HK] = '{"file:a.mp4|10|1":{"p":3,"t":2';
  const said = [];
  const localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  const ctx = { localStorage, JSON, Object, String, Array, TypeError, console, window: {} };
  ctx.window.__vpCorruptNotice9389 = function (key, copied) { said.push([key, copied]); };
  vm.runInNewContext(readHist + '\nvar HK = ' + JSON.stringify(HK) + '; this.__read = readHist;', ctx);
  const map = ctx.__read();
  return { map, said, copied: store['vp-corrupt-' + HK] };
}

const healthy = run('healthy');
assert.deepEqual(Object.keys(healthy.map).sort(), Object.keys(healthyMap).sort(), 'a healthy store keeps every row');
assert.equal(healthy.said.length, 0, 'a healthy store says nothing');
assert.equal(healthy.copied, undefined, 'a healthy store keeps no copy');

for (const [mode, raw] of [['wrongShape', JSON.stringify(WRONG)], ['wrongString', JSON.stringify('just a name')], ['wrongNumber', '42']]) {
  const r = run(mode);
  assert.deepEqual(Object.keys(r.map), [], 'a ' + mode + ' store hands back an empty map, so the page keeps running');
  assert.equal(r.copied, raw, 'the ' + mode + ' bytes are kept before anything writes over them');
  assert.equal(r.said.length, 1, 'the person is told once about a ' + mode + ' store');
  assert.deepEqual(r.said[0], [HK, true], 'the notice is told which store, and that a copy was kept (' + mode + ')');
}

const damaged = run('damaged');
assert.equal(damaged.said.length, 1, 'a store that will not parse is still copied and said once');
assert.equal(damaged.copied, '{"file:a.mp4|10|1":{"p":3,"t":2', 'the unparseable bytes are still kept');

console.log('PASS a history store holding valid JSON of the wrong shape is copied and said once, the same as one that will not parse, and a healthy store is untouched');
