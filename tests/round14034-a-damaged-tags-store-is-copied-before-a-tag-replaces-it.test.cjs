// Round 14034 (w3-storage): a damaged tags store is copied before a tag replaces it, and the cards say so once.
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

const KEY = 'vp-tags.v1';
const COPY = 'vp-corrupt-vp-tags.v1';

const start = src.indexOf('window.__vpTagRaw14034 = function');
assert.ok(start > 0, 'the tags store reader is in the bundle');
const end = src.indexOf('\n    };', start);
assert.ok(end > start, 'the tags store reader ends');
const helper = src.slice(start, end + 7);

const rstart = src.indexOf('function videoHasTag389b(id, tag) {');
assert.ok(rstart > 0, 'the tags card reader is in the bundle');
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
  vm.runInNewContext('var tagsRawCache389b = null, tagsMapCache389b = {};\n' + helper + '\n' + reader + '\nthis.__hasTag = videoHasTag389b;', ctx);
  return { ctx, notice };
}

{
  const damaged = '{"dQw4w9WgXcQ":["music","live"],"aBcDeFgHiJk":["talk"';
  const store = { [KEY]: damaged };
  const { ctx, notice } = build(store);
  assert.equal(ctx.__hasTag('dQw4w9WgXcQ', 'music'), false, 'a damaged store reads as no tags, as it did before');
  assert.equal(store[COPY], damaged, 'the damaged bytes are copied before anything writes over them');
  assert.equal(notice.length, 1, 'the person is told once');
  assert.deepEqual(notice[0], [KEY, true], 'the notice names the tags and that a copy was kept');
  ctx.__hasTag('dQw4w9WgXcQ', 'music');
  assert.equal(notice.length, 1, 'the notice is said once, not on every read');
  store[KEY] = JSON.stringify({ dQw4w9WgXcQ: ['music', 'live', 'new'] });
  assert.equal(store[COPY], damaged, 'the copy still holds the old tags after the next tag is saved');
}

{
  const healthy = JSON.stringify({ dQw4w9WgXcQ: ['music', 'live'] });
  const store = { [KEY]: healthy };
  const { ctx, notice } = build(store);
  assert.equal(ctx.__hasTag('dQw4w9WgXcQ', 'music'), true, 'a healthy store answers with the tags it holds');
  assert.equal(store[KEY], healthy, 'a healthy store is not written to');
  assert.equal(COPY in store, false, 'no copy is kept of a healthy store');
  assert.equal(notice.length, 0, 'a healthy store says nothing');
}

{
  const store = { [KEY]: '{"dQw4w9WgXcQ":["music"]}' };
  const { ctx, notice } = build(store, { refuseRead: true });
  assert.equal(ctx.__hasTag('dQw4w9WgXcQ', 'music'), false, 'a refused read answers nothing');
  assert.equal(COPY in store, false, 'a refused read adds no copy');
  assert.equal(notice.length, 0, 'a refused read says nothing');
  assert.equal(store[KEY], '{"dQw4w9WgXcQ":["music"]}', 'a refused read leaves the store alone');
}

console.log('PASS a damaged tags store is copied before a tag replaces it and said once, a healthy store is untouched, a refused read adds nothing, and the copy still holds the old tags after the next save');
