// Round 14061 (w3-storage): a damaged notes store is copied before a note replaces it, and the cards say so once.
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

const KEY = 'vp-notes.v1';
const COPY = 'vp-corrupt-vp-notes.v1';

const start = src.indexOf('window.__vpNoteRaw14061 = function');
assert.ok(start > 0, 'the notes store reader is in the bundle');
const end = src.indexOf('\n    };', start);
assert.ok(end > start, 'the notes store reader ends');
const helper = src.slice(start, end + 7);

const rstart = src.indexOf('function libNote5559(id) {');
assert.ok(rstart > 0, 'the note card reader is in the bundle');
const rend = src.indexOf('\n  }', rstart);
const reader = src.slice(rstart, rend + 4);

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
  vm.runInNewContext('var libNoteRaw5559 = null, libNoteMap5559 = {};\n' + helper + '\n' + reader + '\nthis.__note = libNote5559;', ctx);
  return { ctx, notice };
}

{
  const damaged = '{"dQw4w9WgXcQ":"remember this part","aBcDeFgHiJk":"and this';
  const store = { [KEY]: damaged };
  const { ctx, notice } = build(store);
  assert.equal(ctx.__note('dQw4w9WgXcQ'), '', 'a damaged store reads as no note, as it did before');
  assert.equal(store[COPY], damaged, 'the damaged bytes are copied before anything writes over them');
  assert.equal(notice.length, 1, 'the person is told once');
  assert.deepEqual(notice[0], [KEY, true], 'the notice names the notes and that a copy was kept');
  ctx.__note('dQw4w9WgXcQ');
  assert.equal(notice.length, 1, 'the notice is said once, not on every read');
  store[KEY] = JSON.stringify({ dQw4w9WgXcQ: 'edited note' });
  assert.equal(store[COPY], damaged, 'the copy still holds the old notes after the next note is saved');
}

{
  const healthy = JSON.stringify({ dQw4w9WgXcQ: 'remember this part' });
  const store = { [KEY]: healthy };
  const { ctx, notice } = build(store);
  assert.equal(ctx.__note('dQw4w9WgXcQ'), 'remember this part', 'a healthy store answers with the note it holds');
  assert.equal(store[KEY], healthy, 'a healthy store is not written to');
  assert.equal(COPY in store, false, 'no copy is kept of a healthy store');
  assert.equal(notice.length, 0, 'a healthy store says nothing');
}

{
  const store = { [KEY]: '{"dQw4w9WgXcQ":"remember this part"}' };
  const { ctx, notice } = build(store, { refuseRead: true });
  assert.equal(ctx.__note('dQw4w9WgXcQ'), '', 'a refused read answers nothing');
  assert.equal(COPY in store, false, 'a refused read adds no copy');
  assert.equal(notice.length, 0, 'a refused read says nothing');
  assert.equal(store[KEY], '{"dQw4w9WgXcQ":"remember this part"}', 'a refused read leaves the store alone');
}

console.log('PASS a damaged notes store is copied before a note replaces it and said once, a healthy store is untouched, a refused read adds nothing, and the copy still holds the old notes after the next save');
