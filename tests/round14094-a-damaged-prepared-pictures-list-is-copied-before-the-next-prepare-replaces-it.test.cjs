// Round 14094 (w3-storage): a damaged prepared-pictures list is copied before the next prepare replaces it, and the panel says so once.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
// The bundle name comes from tests/page-source.cjs, the helper that returns the page as a browser assembles it
// (round 9351: a test that reads index.html directly measures a page no browser loads).
const name = require('./page-source.cjs').namedScripts(root).find((s) => /^app-1\.[0-9a-f]+\.js$/.test(s));
assert.ok(name, 'the page names the app-1 bundle');
const src = fs.readFileSync(path.join(root, name), 'utf8');

const KEY = 'vp-pics-prepared.v1';
const COPY = 'vp-corrupt-vp-pics-prepared.v1';

const start = src.indexOf('window.__vpPicsList14094 = function');
assert.ok(start > 0, 'the prepared-pictures list reader is in the bundle');
const end = src.indexOf('\n    };', start);
assert.ok(end > start, 'the prepared-pictures list reader ends');
const helper = src.slice(start, end + 7);

// Both places that used to parse the store themselves now ask the one helper: the storage review counts from it and
// the save after a prepare writes from it, so neither can read a damaged store as an empty list on its own.
const readSite = 'try { rec342 = window.__vpPicsList14094(); } catch (e342) { rec342 = []; }';
const writeSite = 'var rec342 = window.__vpPicsList14094();';
assert.ok(src.includes(readSite), 'the storage review reads the list through the helper');
assert.ok(src.includes(writeSite), 'the save after a prepare reads the list through the helper');
assert.equal(src.includes('JSON.parse(localStorage.getItem("vp-pics-prepared.v1")'), false,
  'no place parses the store on its own any more');

function build(store, opts) {
  const notice = [];
  const ctx = { JSON, Object, String, Array, console };
  ctx.window = ctx;
  ctx.__vpCorruptNotice9389 = (k, copied) => notice.push([k, copied]);
  ctx.localStorage = {
    getItem: (k) => { if (opts && opts.refuseRead) throw new Error('refused'); return k in store ? store[k] : null; },
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  vm.runInNewContext(helper + '\nthis.__pics = __vpPicsList14094;', ctx);
  return { ctx, notice };
}

{
  const damaged = '["dQw4w9WgXcQ","9bZkp7q19f0"';
  const store = { [KEY]: damaged };
  const { ctx, notice } = build(store);
  assert.deepEqual(Array.from(ctx.__pics()), [], 'a damaged list reads as no prepared pictures, as it did before');
  assert.equal(store[COPY], damaged, 'the damaged bytes are copied before anything writes over them');
  assert.equal(notice.length, 1, 'the person is told once');
  assert.deepEqual(notice[0], [KEY, true], 'the notice names the prepared pictures and that a copy was kept');
  ctx.__pics();
  assert.equal(notice.length, 1, 'the notice is said once, not on every read');
  store[KEY] = JSON.stringify(['9bZkp7q19f0']);
  assert.equal(store[COPY], damaged, 'the copy still holds the old list after the next prepare saves');
}

{
  const healthy = JSON.stringify(['dQw4w9WgXcQ']);
  const store = { [KEY]: healthy };
  const { ctx, notice } = build(store);
  assert.deepEqual(Array.from(ctx.__pics()), ['dQw4w9WgXcQ'], 'a healthy list answers with the pictures it holds');
  assert.equal(store[KEY], healthy, 'a healthy list is not written to');
  assert.equal(COPY in store, false, 'no copy is kept of a healthy list');
  assert.equal(notice.length, 0, 'a healthy list says nothing');
}

{
  const notAList = JSON.stringify({ id: 'dQw4w9WgXcQ' });
  const store = { [KEY]: notAList };
  const { ctx, notice } = build(store);
  assert.deepEqual(Array.from(ctx.__pics()), [], 'a store holding something other than a list reads as no prepared pictures');
  assert.equal(COPY in store, false, 'a store that parses is not copied, whatever it holds');
  assert.equal(notice.length, 0, 'a store that parses says nothing');
}

{
  const store = { [KEY]: '["dQw4w9WgXcQ"]' };
  const { ctx, notice } = build(store, { refuseRead: true });
  assert.deepEqual(Array.from(ctx.__pics()), [], 'a refused read answers no prepared pictures');
  assert.equal(COPY in store, false, 'a refused read adds no copy');
  assert.equal(notice.length, 0, 'a refused read says nothing');
  assert.equal(store[KEY], '["dQw4w9WgXcQ"]', 'a refused read leaves the store alone');
}

console.log('PASS a damaged prepared-pictures list is copied before the next prepare replaces it and said once, a healthy list is untouched, a store that parses is never copied, a refused read adds nothing, and the copy still holds the old list after the next save');
