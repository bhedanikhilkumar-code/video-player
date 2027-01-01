/* Round 13999 (w3-storage): a damaged media shelf is copied before a link replaces it. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
// Round N (w14): the page is read through tests/page-source.cjs; the bundle's name comes from the helper's own
// list, because the assembled page has no src attributes left to match.
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

const KEY = 'vp-media-shelf346.v1';
const COPY = 'vp-corrupt-' + KEY;

assert.ok(app.indexOf('window.__vpMediaShelfRead13999 = function') >= 0, 'the media shelf reads through one place');
const strays = (app.match(/cleanMediaShelf346\(JSON\.parse\(localStorage\.getItem\("vp-media-shelf346\.v1"\)/g) || []).length;
assert.equal(strays, 0, 'no caller parses the store on its own any more: ' + strays);
assert.ok(app.indexOf('a=window.__vpMediaShelfRead13999();') >= 0, 'the saved-queue reader goes through it');
assert.ok((app.match(/items=window\.__vpMediaShelfRead13999\(\);/g) || []).length >= 3, 'every export read goes through it');
assert.ok(app.indexOf('window.__vpMediaShelfDamaged13999?') >= 0, 'the export card asks whether the shelf could be read');

const i = app.indexOf('window.__vpMediaShelfRead13999 = function');
const j = app.indexOf('\n    };', i);
assert.ok(j > i, 'the reader closes');
const reader = app.slice(i, j + '\n    };'.length);

function run(mode) {
  const damagedRaw = '[{"url":"https://example.invalid/a.mp4","name":"a"';
  const healthyRaw = JSON.stringify([{ url: 'https://example.invalid/old.mp4', name: 'old' }]);
  const store = {};
  if (mode === 'damaged') store[KEY] = damagedRaw;
  if (mode === 'healthy') store[KEY] = healthyRaw;
  const said = [];
  const localStorage = {
    getItem: (k) => {
      if (mode === 'blocked') { const e = new Error('blocked'); e.name = 'SecurityError'; throw e; }
      return k in store ? store[k] : null;
    },
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  const ctx = { localStorage, JSON, Object, String, Array, console, window: {} };
  ctx.window.__vpCorruptNotice9389 = function (key, copied) { said.push([key, copied]); };
  ctx.cleanMediaShelf346 = (a) => (Array.isArray(a) ? a.filter((x) => x && typeof x.url === 'string') : []);
  vm.runInNewContext(reader + '\nthis.__read = window.__vpMediaShelfRead13999;', ctx);
  const rows = ctx.__read();
  return { rows, said, store, damagedFlag: ctx.window["__vpMediaShelfDamaged13999"] === true };
}

const damaged = run('damaged');
assert.equal(damaged.rows.length, 0, 'a damaged shelf hands back an empty list, so the page keeps running');
assert.equal(damaged.store[COPY], '[{"url":"https://example.invalid/a.mp4","name":"a"', 'the damaged bytes are kept before anything writes over them');
assert.equal(damaged.said.length, 1, 'the person is told once');
assert.deepEqual(damaged.said[0], [KEY, true], 'the notice is told which store, and that a copy was kept');
assert.equal(damaged.damagedFlag, true, 'the card can ask whether the shelf could be read');
damaged.rows.push({ url: 'https://example.invalid/new.mp4', name: 'new' });
damaged.store[KEY] = JSON.stringify(damaged.rows);
assert.equal(JSON.parse(damaged.store[KEY]).length, 1, 'the shelf holds the new link alone');
assert.equal(damaged.store[COPY], '[{"url":"https://example.invalid/a.mp4","name":"a"', 'and the old bytes are still in the copy after the add');

const healthy = run('healthy');
assert.equal(healthy.rows.length, 1, 'a healthy shelf keeps its link');
assert.equal(healthy.rows[0].url, 'https://example.invalid/old.mp4', 'and it is the one that was there');
assert.equal(healthy.said.length, 0, 'a healthy shelf says nothing');
assert.equal(healthy.store[COPY], undefined, 'a healthy shelf keeps no copy');
assert.equal(healthy.damagedFlag, false, 'a healthy shelf is not reported as damaged');

const blocked = run('blocked');
assert.equal(blocked.rows.length, 0, 'a refused read hands back an empty list');
assert.equal(blocked.said.length, 0, 'a refused read says nothing about the bytes');
assert.equal(blocked.store[COPY], undefined, 'a refused read copies nothing');

console.log('PASS a damaged media shelf is copied before a link replaces it and said once, the copy still holds the old links after the add, a healthy shelf is untouched, and a refused read is neither');
