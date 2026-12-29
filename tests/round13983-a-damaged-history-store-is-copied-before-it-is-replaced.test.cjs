/* Round 13983 (w3-storage): a damaged history store is copied before it is replaced. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
// Round 13982 (w14): the page is read through tests/page-source.cjs; the bundle's name comes from the helper's
// own list, because the assembled page has no src attributes left to match.
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

const i = app.indexOf('function readHist() {');
assert.ok(i >= 0, 'the bundle still has the shelf history reader');
const readHist = app.slice(i, app.indexOf('\n', i));
assert.ok(readHist.indexOf('__vpHistCorruptSaid13983') >= 0, 'the reader keeps a copy of a damaged value');
assert.ok(readHist.indexOf('"vp-corrupt-" + HK') >= 0, 'it copies the bytes under the app\'s own vp-corrupt name');
assert.ok(readHist.indexOf('__vpCorruptNotice9389') >= 0, 'it asks the app\'s own notice to say it');

const HK = 'vp-lphist.v1';
const damagedRaw = '{"file:a.mp4|10|1":{"p":3,"t":2';
function run(mode) {
  const store = {};
  if (mode === 'damaged') store[HK] = damagedRaw;
  if (mode === 'healthy') store[HK] = JSON.stringify({ 'file:old.mp4|9|1': { p: 5, t: 1, d: 60 } });
  const said = [];
  const localStorage = {
    getItem: (k) => {
      if (mode === 'blocked') { const e = new Error('blocked'); e.name = 'SecurityError'; throw e; }
      return k in store ? store[k] : null;
    },
    setItem: (k, v) => {
      if (mode === 'blocked') { const e = new Error('blocked'); e.name = 'SecurityError'; throw e; }
      store[k] = String(v);
    },
    removeItem: (k) => { delete store[k]; },
  };
  const ctx = { localStorage, JSON, Object, String, Array, console, window: {} };
  ctx.window.__vpCorruptNotice9389 = function (key, copied) { said.push([key, copied]); };
  vm.runInNewContext(readHist + '\nvar HK = ' + JSON.stringify(HK) + '; this.__read = readHist;', ctx);
  const map = ctx.__read();
  return { map, said, copied: store['vp-corrupt-' + HK] };
}
const damaged = run('damaged'), healthy = run('healthy'), blocked = run('blocked');
assert.deepEqual(Object.keys(damaged.map), [], 'a damaged store still hands back an empty map, so the page keeps running');
assert.equal(damaged.copied, damagedRaw, 'the damaged bytes are kept before anything writes over them');
assert.equal(damaged.said.length, 1, 'the person is told once');
assert.deepEqual(damaged.said[0], [HK, true], 'the notice is told which store, and that a copy was kept');
assert.deepEqual(Object.keys(healthy.map), ['file:old.mp4|9|1'], 'a healthy store keeps its rows');
assert.equal(healthy.said.length, 0, 'a healthy store says nothing');
assert.equal(healthy.copied, undefined, 'a healthy store keeps no copy');
assert.deepEqual(Object.keys(blocked.map), [], 'a store the browser refuses still hands back an empty map');
assert.equal(blocked.said.length, 0, 'a refusal is not a damaged value: nothing is said about the bytes');

const wordsAt = app.indexOf('STORE_WORDS9931');
assert.ok(wordsAt >= 0, 'the store-word table is still there');
const words = app.slice(wordsAt, wordsAt + 2600);
assert.ok(words.indexOf('"vp-lphist.v1": "Recommended"') >= 0, 'the history store has a name a person reads, in the table the notice reads');

console.log('PASS a damaged history store is copied before it is replaced and said once, a healthy store is untouched, a refused read is neither, and the shelf has a name a person reads');
