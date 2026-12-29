// Round 13925 (w3-storage): a resume point the device refused is not shown as a place to continue.
//
// The playlist resume store keeps one point per playlist name, and the playlist card draws a "Continue at video N of M" chip
// for every point in that map. Its write swallowed a refusal, so the map kept a point the store never took: the card promised a
// place to continue, and the next open had the playlist at the top with no word - round 8773's rule, a row shown that the
// device did not take.
//
// Mutation check: put the empty catch back and the vm case goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

const html = require('./page-source.cjs')();

// 1. The store reads its write, and the old empty catch is gone.
assert.equal(html.includes('function persist() { try { localStorage.setItem(KEY, JSON.stringify(res)); } catch (e) {} }'),
  false, 'the resume store no longer swallows a refused write');
assert.ok(html.includes('localStorage.setItem(KEY, JSON.stringify(res)); return true; } catch (e) {'),
  'it reads the write it makes');

// 2. Behaviour: run the real persist() with a store that refuses, and read the map back.
const at = html.indexOf('localStorage.setItem(KEY, JSON.stringify(res)); return true; } catch (e) {');
assert.ok(at > 0, 'the resume store is where this guard expects it');
const start = html.lastIndexOf('function persist() {', at);
assert.ok(start > 0, 'its persist() begins where this guard can find it');
const body = html.indexOf('{', start);
let depth = 0, end = -1;
for (let k = body; k < html.length; k++) {
  if (html[k] === '{') depth++;
  else if (html[k] === '}') { depth--; if (depth === 0) { end = k + 1; break; } }
}
assert.ok(end > body, 'persist() closes where this guard can find it');
const src = html.slice(start, end);

function run(opts) {
  const stored = { 'vp-plresume.v1': JSON.stringify({ Kept: { id: 'aaaaaaaaaaa' } }) };
  const ctx = vm.createContext({
    KEY: 'vp-plresume.v1',
    res: { Kept: { id: 'aaaaaaaaaaa' }, Newly: { id: 'bbbbbbbbbbb' } },
    localStorage: {
      getItem: (k) => stored[k] === undefined ? null : stored[k],
      setItem: (k, v) => { if (opts.refuse) throw new Error('quota'); stored[k] = v; }
    }
  });
  vm.runInContext(src + '\n__ok = persist();', ctx);
  return { ok: ctx.__ok, res: ctx.res, stored };
}

const refused = run({ refuse: true });
assert.equal(refused.ok, false, 'a refused write answers false: ' + refused.ok);
assert.deepEqual(Object.keys(refused.res), ['Kept'],
  'and the map goes back to the one point the store holds, so no chip is drawn for the refused one: ' + JSON.stringify(refused.res));
assert.equal(refused.res.Newly, undefined, 'the refused point is not in the map any more');
assert.equal(refused.res.Kept.id, 'aaaaaaaaaaa', 'and the stored point is still there');

const landed = run({ refuse: false });
assert.equal(landed.ok, true, 'a write that lands answers true');
assert.deepEqual(Object.keys(landed.res).sort(), ['Kept', 'Newly'], 'and keeps both points');

// 3. The two-second tick must not leave the map ahead of the store either. The interval writes the point again when the map
//    no longer holds it, so against a refusing store every tick tries and every tick puts the map back; what must never happen
//    is a tick that ends with the map holding a point the store refused.
const tickStart = html.indexOf('setInterval(function () {', end);
assert.ok(tickStart > 0, 'the resume tick is where this guard expects it');
const tickBody = html.indexOf('{', tickStart);
depth = 0; end = -1;
for (let k = tickBody; k < html.length; k++) {
  if (html[k] === '{') depth++;
  else if (html[k] === '}') { depth--; if (depth === 0) { end = k + 1; break; } }
}
assert.ok(end > tickBody, 'the tick closes where this guard can find it');
const tick = html.slice(tickBody, end);

const raced = (() => {
  const stored = { 'vp-plresume.v1': JSON.stringify({ Kept: { id: 'aaaaaaaaaaa' } }) };
  const ctx = vm.createContext({
    KEY: 'vp-plresume.v1',
    res: { Kept: { id: 'aaaaaaaaaaa' } },
    active: { name: 'Newly', items: [{ id: 'bbbbbbbbbbb' }, { id: 'ccccccccccc' }] },
    curId: 'bbbbbbbbbbb',
    qPos: 0,
    lib: { queue: [{ id: 'bbbbbbbbbbb' }] },
    inOrder: () => true,
    renderPlaylists: () => {},
    T: (x) => x,
    localStorage: {
      getItem: (k) => stored[k] === undefined ? null : stored[k],
      setItem: () => { throw new Error('quota'); }
    }
  });
  vm.runInContext(src + '\n(function () ' + tick + ')();', ctx);
  return { res: ctx.res, stored };
})();
assert.deepEqual(Object.keys(raced.res), ['Kept'],
  'after a tick against a refusing store the map still holds only what the store holds: ' + JSON.stringify(raced.res));
assert.equal(raced.stored['vp-plresume.v1'], JSON.stringify({ Kept: { id: 'aaaaaaaaaaa' } }),
  'and the store was not touched');

console.log('PASS a refused resume write puts the map back to what the store holds, a tick against a refusing store leaves it there, and a store that accepts keeps both points');
