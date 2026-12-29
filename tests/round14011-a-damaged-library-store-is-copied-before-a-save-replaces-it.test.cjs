// Round 14011 (w3-storage): a damaged library store is copied before a save replaces it, and the library says so once.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
// The bundle name comes from tests/page-source.cjs, the helper that returns the page as a browser
// assembles it (round 9351: a test that reads index.html directly measures a page no browser loads).
const name = require('./page-source.cjs').namedScripts(root).find((s) => /^app-1\.[0-9a-f]+\.js$/.test(s));
assert.ok(name, 'the page names the app-1 bundle');
const src = fs.readFileSync(path.join(root, name), 'utf8');

const KEY = 'vp-library.v1';
const COPY = 'vp-corrupt-vp-library.v1';

const start = src.indexOf('window.__vpLibraryStore14011 = function');
assert.ok(start > 0, 'the library store reader is in the bundle');
const end = src.indexOf('\n    };', start);
assert.ok(end > start, 'the library store reader ends');
const helper = src.slice(start, end + 7);

const lstart = src.indexOf('function vpLibList9912(listName) {');
assert.ok(lstart > 0, 'the library list reader is in the bundle');
const lend = src.indexOf('\n  }', lstart);
const lib = src.slice(lstart, lend + 4);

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
  vm.runInNewContext(helper + '\n' + lib, ctx);
  return { ctx, notice };
}

{
  const damaged = '{"queue":[{"id":"a","title":"Old file"},{"id":"b"';
  const store = { [KEY]: damaged };
  const { ctx, notice } = build(store);
  assert.equal(ctx.__vpLibraryStore14011(), null, 'a damaged store reads as nothing, as it did before');
  assert.equal(store[COPY], damaged, 'the damaged bytes are copied before anything writes over them');
  assert.equal(notice.length, 1, 'the person is told once');
  assert.deepEqual(notice[0], [KEY, true], 'the notice names the library and that a copy was kept');
  ctx.__vpLibraryStore14011();
  ctx.vpLibList9912('queue');
  assert.equal(notice.length, 1, 'the notice is said once, not on every read');
  store[KEY] = JSON.stringify({ queue: [{ id: 'c', title: 'New file' }] });
  assert.equal(store[COPY], damaged, 'the copy still holds the old lists after the next save');
  assert.equal(JSON.parse(store[KEY]).queue.length, 1, 'the save lands as one row over the damaged store');
}

{
  const healthy = JSON.stringify({ queue: [{ id: 'a', title: 'Old file' }] });
  const store = { [KEY]: healthy };
  const { ctx, notice } = build(store);
  const o = ctx.__vpLibraryStore14011();
  assert.ok(o && Array.isArray(o.queue), 'a healthy store reads as the object it holds');
  assert.equal(store[KEY], healthy, 'a healthy store is not written to');
  assert.equal(COPY in store, false, 'no copy is kept of a healthy store');
  assert.equal(notice.length, 0, 'a healthy store says nothing');
  const rows = ctx.vpLibList9912('queue');
  assert.ok(Array.isArray(rows) && rows.length === 1, 'the list is still there');
}

{
  const store = { [KEY]: '{"queue":[]}' };
  const { ctx, notice } = build(store, { refuseRead: true });
  assert.equal(ctx.__vpLibraryStore14011(), null, 'a refused read answers nothing');
  assert.equal(COPY in store, false, 'a refused read adds no copy');
  assert.equal(notice.length, 0, 'a refused read says nothing');
  assert.equal(store[KEY], '{"queue":[]}', 'a refused read leaves the store alone');
}

console.log('PASS a damaged library store is copied before a save replaces it and said once, a healthy store is untouched, a refused read adds nothing, and the copy still holds the old lists after the save');
