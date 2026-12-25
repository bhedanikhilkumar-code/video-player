// Round 14071 (w3-storage): a damaged channel map is copied before a rename replaces it, and the rows say so once.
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

const KEY = 'vp-chanmap.v1';
const COPY = 'vp-corrupt-vp-chanmap.v1';

const start = src.indexOf('window.__vpChanRaw14071 = function');
assert.ok(start > 0, 'the channel map reader is in the bundle');
const end = src.indexOf('\n    };', start);
assert.ok(end > start, 'the channel map reader ends');
const helper = src.slice(start, end + 7);

const rstart = src.indexOf('function libChan5564(id) {');
assert.ok(rstart > 0, 'the channel name reader is in the bundle');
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
  vm.runInNewContext('var libChanRaw5564 = null, libChanMap5564 = {};\n' + helper + '\n' + reader + '\nthis.__chan = libChan5564;', ctx);
  return { ctx, notice };
}

{
  const damaged = '{"UCabc123":"My channel","UCdef456":"Other';
  const store = { [KEY]: damaged };
  const { ctx, notice } = build(store);
  assert.equal(ctx.__chan('UCabc123'), '', 'a damaged store reads as no channel name, as it did before');
  assert.equal(store[COPY], damaged, 'the damaged bytes are copied before anything writes over them');
  assert.equal(notice.length, 1, 'the person is told once');
  assert.deepEqual(notice[0], [KEY, true], 'the notice names the channel map and that a copy was kept');
  ctx.__chan('UCabc123');
  assert.equal(notice.length, 1, 'the notice is said once, not on every read');
  store[KEY] = JSON.stringify({ UCabc123: 'Renamed channel' });
  assert.equal(store[COPY], damaged, 'the copy still holds the old names after the next rename');
}

{
  const healthy = JSON.stringify({ UCabc123: 'My channel' });
  const store = { [KEY]: healthy };
  const { ctx, notice } = build(store);
  assert.equal(ctx.__chan('UCabc123'), 'My channel', 'a healthy store answers with the name it holds');
  assert.equal(store[KEY], healthy, 'a healthy store is not written to');
  assert.equal(COPY in store, false, 'no copy is kept of a healthy store');
  assert.equal(notice.length, 0, 'a healthy store says nothing');
}

{
  const store = { [KEY]: '{"UCabc123":"My channel"}' };
  const { ctx, notice } = build(store, { refuseRead: true });
  assert.equal(ctx.__chan('UCabc123'), '', 'a refused read answers nothing');
  assert.equal(COPY in store, false, 'a refused read adds no copy');
  assert.equal(notice.length, 0, 'a refused read says nothing');
  assert.equal(store[KEY], '{"UCabc123":"My channel"}', 'a refused read leaves the store alone');
}

console.log('PASS a damaged channel map is copied before a rename replaces it and said once, a healthy store is untouched, a refused read adds nothing, and the copy still holds the old names after the next rename');
