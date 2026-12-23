// Round 13807 (w3-storage): the lyrics cap is one number, and the sentence that names it reads it.
//
// Before this round the cap was typed in three places: the import's own cap check, the synced-lyrics import's, and the
// sentence that tells a person how many imported lyrics were left out - and that sentence took its number as an argument
// to .replace(), so a scan of the literals could not see it. 13712 and 13737 walked past exactly this shape.
//
// Mutation check: type 100 back into any of the three and this goes red; drop the declaration and it goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

// The page as a browser assembles it - through the helper, never index.html alone.
const html = require('./page-source.cjs')();

// 1. One declaration, at the shipped number.
const decl = html.match(/var LYR_CAP = (\d+);/g) || [];
assert.equal(decl.length, 1, 'the lyrics cap is declared once: ' + decl.join(', '));
assert.equal(decl[0], 'var LYR_CAP = 100;', 'and it is the shipped hundred: ' + decl[0]);

// 2. Nothing types it any more, and each of the three sites reads it.
for (const typed of ['Object.keys(lyrics).length >= 100',
                     'Object.keys(lyrSync).length >= 100',
                     'T("Not added because the lyrics list is full at {n}: ").replace("{n}", 100)']) {
  assert.equal(html.includes(typed), false, 'no lyrics site types the cap: ' + typed);
}
assert.ok(html.includes('Object.keys(lyrics).length >= LYR_CAP'), 'the lyrics import reads the cap');
assert.ok(html.includes('Object.keys(lyrSync).length >= LYR_CAP'), 'the synced-lyrics import reads the cap');
assert.ok(html.includes('T("Not added because the lyrics list is full at {n}: ").replace("{n}", LYR_CAP)'),
  'the sentence that names the cap reads it');

// 3. Behaviour: the import stops at the cap, counts what it left out, and adds when there is room.
const start = html.indexOf('var nl = 0;');
assert.ok(start > 0, 'the lyrics import block is where this test expects it');
const end = html.indexOf('var nSyn = 0;', start);
assert.ok(end > start, 'the lyrics import block ends where the synced-lyrics import begins');
const block = html.slice(start, end);

function ids(n, prefix) {
  const o = {};
  for (let i = 0; i < n; i++) o[prefix + String(i + 1).padStart(9, '0')] = 'line ' + (i + 1);
  return o;
}
function runImport(store) {
  const ctx = vm.createContext({
    lyrics: store,
    d: { lyrics: { zz000000001: 'a new line' } },
    LYR_CAP: 100,
    lyricsSave: function () { return true; },
    renderLyrics: function () {}
  });
  // lcapN3325 and nl are declared inside the block, so they are local to it: the wrapper hands them back.
  return vm.runInContext('(function () {' + block + ' return { left: lcapN3325, store: lyrics }; })()', ctx);
}

const full = runImport(ids(100, 'ph'));
assert.equal(full.left, 1, 'a full store leaves the imported lyric out and counts it: ' + full.left);
assert.equal(Object.keys(full.store).length, 100, 'and the store keeps its hundred: ' + Object.keys(full.store).length);
assert.equal(full.store.zz000000001, undefined, 'the refused lyric is not on the device');

const room = runImport(ids(99, 'ph'));
assert.equal(room.left, 0, 'a store with room refuses nothing: ' + room.left);
assert.equal(Object.keys(room.store).length, 100, 'and the imported lyric is on it');
assert.equal(room.store.zz000000001, 'a new line', 'with its own text');

console.log('PASS the lyrics cap is one number (100), both imports and the sentence read it, and the import stops where it says');
