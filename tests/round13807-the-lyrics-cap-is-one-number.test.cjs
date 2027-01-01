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

// Round 13825 (w3-storage): a declaration found as text is not a declaration the page runs. Round 13820 found four caps declared
// inside the bundle's leading block comment, and every guard that was watching them was green because it found the line with a
// regex. This runs the page from the opening comment up to the end of this declaration and reads the name back: a line inside
// the comment leaves it undefined, and an unterminated comment does not even parse.
{
  const vm = require('node:vm');
  const open = html.indexOf('/* Round 13742');
  assert.ok(open >= 0, 'the bundle still opens with the comment this check is about');
  const at = html.indexOf('var LYR_CAP = ');
  assert.ok(at > open, 'LYR_CAP is declared in the page: ' + at);
  const end = html.indexOf(';', at) + 1;
  const ctx = vm.createContext({ window: {} });
  vm.runInContext(html.slice(open, end), ctx);
  assert.equal(typeof ctx.LYR_CAP, 'number', 'LYR_CAP is a number once the page runs: ' + typeof ctx.LYR_CAP);
  assert.equal(ctx.LYR_CAP, Number(decl[0].match(/(\d+)/)[1]), 'LYR_CAP is the shipped number once the page runs: ' + ctx.LYR_CAP);
}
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
  // Round NNNN (w5): the block now reads the store back from localStorage to decide whether a write landed (round 14039's
  // rollback), and this context had no localStorage at all - so every import was rolled back and the guard failed on "the
  // imported lyric is on it" over a page that writes it. The stub persists the map the way the app's own save does, and it
  // counts a refused store write the way the app does (impStoreRefused14028, the same shape as the impKey14028 fix below).
  const disk = {};
  const ctx = vm.createContext({
    lyrics: store,
    d: { lyrics: { zz000000001: 'a new line' } },
    LYR_KEY: 'vp-lyrics.v1',
    impStoreRefused14028: 0,
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(disk, k) ? disk[k] : null; },
      setItem: function (k, v) { disk[k] = String(v); },
      removeItem: function (k) { delete disk[k]; }
    },
    LYR_CAP: 100,
    lyricsSave: function () { return true; },
    renderLyrics: function () {}
  });
  // Round 15453 (w3-storage): the import block asks impKey14028 whether a key is one the app accepts (round 14028), and
  // this stub was written before that call existed - so the guard died on "impKey14028 is not defined" instead of
  // measuring the cap at all. It runs the page's own definition rather than a copy of the rule, so the two cannot drift.
  // The save has to be written inside the context, not in this file: a function defined here resolves localStorage, LYR_KEY and
  // lyrics in Node's scope, where none of them exist, so it threw and answered false - which is the app's "the store refused"
  // branch, and every import was rolled back. Run inside the context it persists the map the way the app's own save does.
  vm.runInContext('lyricsSave = function () { try { localStorage.setItem(LYR_KEY, JSON.stringify(lyrics)); return true; } catch (e) { return false; } };', ctx);
  const keyDef = html.match(/function impKey14028\(id\) \{[\s\S]*?\n\s{8}\}/);
  assert.ok(keyDef, 'the page still defines the key check the lyrics import calls');
  vm.runInContext(keyDef[0], ctx);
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
