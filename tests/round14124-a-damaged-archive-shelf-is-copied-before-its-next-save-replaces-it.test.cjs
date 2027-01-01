// Round 14124 (w3-storage): a damaged archive shelf is copied before its next save replaces it, and the shelf says so once.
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

const KEY = 'vp-archive388.v1';
const COPY = 'vp-corrupt-vp-archive388.v1';

const start = src.indexOf('window.__vpArchGuard14124 = function');
assert.ok(start > 0, 'the archive shelf reader is in the bundle');
const end = src.indexOf('\n  };', start);
assert.ok(end > start, 'the archive shelf reader ends');
const helper = src.slice(start, end + 5);

// Every place that read the shelf now asks the one helper: the load, the storage listener, the backup import, the
// import's own "how many did it hold" count, the row that names where a video lives, and the save itself.
const sites = [
  'var aRaw388 = window.__vpArchGuard14124();',
  'var aSync388 = window.__vpArchGuard14124();',
  'var archRaw8247 = window.__vpArchGuard14124();',
  'var archParsed8247 = archRaw8247;',
  'var ah11283 = window.__vpArchGuard14124();',
  'var archList12493 = window.__vpArchGuard14124() || [];',
  'try { window.__vpArchGuard14124(); localStorage.setItem("vp-archive388.v1", JSON.stringify(archData388));',
];
sites.forEach((s) => assert.ok(src.includes(s), 'the shelf goes through the helper: ' + s.slice(0, 40)));
assert.equal(src.includes('JSON.parse(localStorage.getItem("vp-archive388.v1")'), false,
  'no place parses the shelf on its own any more');
assert.ok(start < src.indexOf('var aRaw388 = window.__vpArchGuard14124();'), 'the helper is defined before the load reads it');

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
  vm.runInNewContext(helper + '\nthis.__arch = __vpArchGuard14124;', ctx);
  return { ctx, notice };
}

{
  const rows = [{ id: 'dQw4w9WgXcQ', t: 'One' }, { id: '9bZkp7q19f0', t: 'Two' }];
  const damaged = JSON.stringify(rows).slice(0, 40);
  const store = { [KEY]: damaged };
  const { ctx, notice } = build(store);
  assert.equal(ctx.__arch(), null, 'a damaged shelf reads as no list, as it did before');
  assert.equal(store[COPY], damaged, 'the damaged bytes are copied before anything writes over them');
  assert.equal(notice.length, 1, 'the person is told once');
  assert.deepEqual(notice[0], [KEY, true], 'the notice names the archive and that a copy was kept');
  ctx.__arch();
  assert.equal(notice.length, 1, 'the notice is said once, not on every read');
  store[KEY] = JSON.stringify([rows[0]]);
  assert.equal(store[COPY], damaged, 'the copy still holds the old rows after the next save');
}

{
  const rows = [{ id: 'dQw4w9WgXcQ', t: 'One' }];
  const healthy = JSON.stringify(rows);
  const store = { [KEY]: healthy };
  const { ctx, notice } = build(store);
  const list = ctx.__arch();
  assert.deepEqual(Array.from(list), rows, 'a healthy shelf answers with the rows it holds');
  assert.equal(store[KEY], healthy, 'a healthy shelf is not written to');
  assert.equal(COPY in store, false, 'no copy is kept of a healthy shelf');
  assert.equal(notice.length, 0, 'a healthy shelf says nothing');
}

{
  const notAList = JSON.stringify({ id: 'dQw4w9WgXcQ' });
  const store = { [KEY]: notAList };
  const { ctx, notice } = build(store);
  assert.equal(ctx.__arch(), null, 'a shelf holding something other than a list reads as no list');
  assert.equal(COPY in store, false, 'a store that parses is not copied, whatever it holds');
  assert.equal(notice.length, 0, 'a store that parses says nothing');
}

{
  const store = { [KEY]: '[{"id":"dQw4w9WgXcQ"}]' };
  const { ctx, notice } = build(store, { refuseRead: true });
  assert.equal(ctx.__arch(), null, 'a refused read answers no list');
  assert.equal(COPY in store, false, 'a refused read adds no copy');
  assert.equal(notice.length, 0, 'a refused read says nothing');
  assert.equal(store[KEY], '[{"id":"dQw4w9WgXcQ"}]', 'a refused read leaves the store alone');
}

console.log('PASS a damaged archive shelf is copied before its next save replaces it and said once, a healthy shelf is untouched, a store that parses is never copied, a refused read adds nothing, and the copy still holds the old rows after the next save');
