// Round 14108 (w3-storage): a damaged last-restore record is copied before the next restore replaces it, and the card says so once.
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

const KEY = 'vp-lastrestore.v1';
const COPY = 'vp-corrupt-vp-lastrestore.v1';

const start = src.indexOf('window.__vpLastRestore14108 = function');
assert.ok(start > 0, 'the last-restore reader is in the bundle');
const end = src.indexOf('\n    };', start);
assert.ok(end > start, 'the last-restore reader ends');
const helper = src.slice(start, end + 7);

assert.ok(src.includes('var last7650 = window.__vpLastRestore14108();'), 'the storage card reads the record through the helper');
assert.ok(src.includes('var lr9413 = window.__vpLastRestore14108();'), 'the reload sentence reads the record through the helper');
// Round 15441 (w3-storage): this pinned one exact line of the bundle, and it went red on main when the import's own
// condition grew a third term (the line the person is shown, round 15090) - the order it was written to check never
// changed. the write is the anchor now: the write is the anchor, and the read must be the call just before it, in the same statement,
// rather than a string that has to be spelled the same way forever.
const _lrWrite = src.indexOf('impSet3314("vp-lastrestore.v1"');
assert.ok(_lrWrite > 0, 'the restore writes the last-restore record');
assert.ok(src.slice(Math.max(0, _lrWrite - 400), _lrWrite).includes('window.__vpLastRestore14108()'),
  'the restore reads the record through the helper before it writes over it: '
  + JSON.stringify(src.slice(Math.max(0, _lrWrite - 160), _lrWrite)));
assert.equal(src.includes('JSON.parse(localStorage.getItem("vp-lastrestore.v1")'), false,
  'no place parses the store on its own any more');
// The card paints at load, so the helper has to be defined before the first read of it in the file, not only present.
assert.ok(start < src.indexOf('var last7650 = window.__vpLastRestore14108();'), 'the helper is defined before the card reads it');
assert.ok(start < src.indexOf('var lr9413 = window.__vpLastRestore14108();'), 'the helper is defined before the reload sentence reads it');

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
  vm.runInNewContext(helper + '\nthis.__last = __vpLastRestore14108;', ctx);
  return { ctx, notice };
}

{
  const damaged = '{"at":1700000000000,"text":"Restored 3 lists';
  const store = { [KEY]: damaged };
  const { ctx, notice } = build(store);
  assert.equal(ctx.__last(), null, 'a damaged record reads as no record, as it did before');
  assert.equal(store[COPY], damaged, 'the damaged bytes are copied before anything writes over them');
  assert.equal(notice.length, 1, 'the person is told once');
  assert.deepEqual(notice[0], [KEY, true], 'the notice names the last restore and that a copy was kept');
  ctx.__last();
  assert.equal(notice.length, 1, 'the notice is said once, not on every read');
  store[KEY] = JSON.stringify({ at: 1700000000001, text: 'Restored 1 list', line: '' });
  assert.equal(store[COPY], damaged, 'the copy still holds the old record after the next restore saves');
}

{
  const healthy = JSON.stringify({ at: 1700000000000, text: 'Restored 3 lists', line: 'Done' });
  const store = { [KEY]: healthy };
  const { ctx, notice } = build(store);
  const rec = ctx.__last();
  assert.equal(rec && rec.text, 'Restored 3 lists', 'a healthy record answers with the sentence it holds');
  assert.equal(store[KEY], healthy, 'a healthy record is not written to');
  assert.equal(COPY in store, false, 'no copy is kept of a healthy record');
  assert.equal(notice.length, 0, 'a healthy record says nothing');
}

{
  const notARecord = JSON.stringify('Restored 3 lists');
  const store = { [KEY]: notARecord };
  const { ctx, notice } = build(store);
  assert.equal(ctx.__last(), null, 'a store holding something other than a record reads as no record');
  assert.equal(COPY in store, false, 'a store that parses is not copied, whatever it holds');
  assert.equal(notice.length, 0, 'a store that parses says nothing');
}

{
  const store = { [KEY]: '{"at":1,"text":"Restored 3 lists"}' };
  const { ctx, notice } = build(store, { refuseRead: true });
  assert.equal(ctx.__last(), null, 'a refused read answers no record');
  assert.equal(COPY in store, false, 'a refused read adds no copy');
  assert.equal(notice.length, 0, 'a refused read says nothing');
  assert.equal(store[KEY], '{"at":1,"text":"Restored 3 lists"}', 'a refused read leaves the store alone');
}

console.log('PASS a damaged last-restore record is copied before the next restore replaces it and said once, a healthy record is untouched, a store that parses is never copied, a refused read adds nothing, and the copy still holds the old record after the next save');
