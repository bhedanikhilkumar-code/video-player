// Round 13893 (w3-storage): the playlist cap is declared once, and the share script reads the app's.
//
// The playlist share script inline in index.html declared its own `PL_MAX = 30` beside the app bundle's. Two declarations of one
// cap: nothing lies today, because the share script's one cap sentence names no number, but the two can drift and then a share
// that adds a playlist refuses at a different count than the app does. That is round 13842's lesson at the level of the file.
//
// Asserting "declared once" over the page's text alone would have been a lie before this round and would pass for the wrong
// reason after it, so this guard does three things: it counts the declarations and names the share script as the place that
// must not have one, it runs the app's declaration and its export in a vm and reads the number back, and it reads the share
// script's own source to prove it asks the app instead of holding a copy.
//
// Mutation check: give the share script its own PL_MAX back and this goes red by name; drop the export and it goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

const html = require('./page-source.cjs')();

// 1. One declaration in the whole page, and it is the app bundle's.
const decls = [...html.matchAll(/PL_MAX\s*=\s*\d+\s*;/g)];
assert.equal(decls.length, 1,
  'the playlist cap is declared once in the page - the playlist share script inline in index.html must not declare one: '
  + decls.map((m) => m[0]).join(' / '));

// 2. The app's declaration runs, and its export hands the number out.
const DECL = 'var PL_KEY = "vp-playlists.v1", PL_MAX = 30;';
const EXPORT = 'window.__vpPlMax = function () { return PL_MAX; };';
const at = html.indexOf(DECL);
assert.ok(at > 0, 'the app declares the playlist cap: ' + DECL);
const expAt = html.indexOf(EXPORT, at);
assert.ok(expAt > at, 'and the app exports it where this guard can run both lines');
const snippet = html.slice(at, expAt + EXPORT.length);
const ctx = vm.createContext({ window: {} });
vm.runInContext('(function () {\n' + snippet + '\n})()', ctx);
assert.equal(typeof ctx.window.__vpPlMax, 'function', 'the page hands the playlist cap out as a function');
assert.equal(ctx.window.__vpPlMax(), 30, 'and the number it hands out is the shipped one: ' + ctx.window.__vpPlMax());

// 3. The share script holds no copy: it asks.
const i = html.indexOf('/* Playlist share links:');
const j = html.indexOf('</script>', i);
assert.ok(i > 0 && j > i, 'the playlist share script is in the page');
const share = html.slice(i, j);
assert.equal(/\bPL_MAX\b/.test(share), false, 'the share script does not name PL_MAX at all');
assert.ok(share.includes('window.__vpPlMax && pls.length >= window.__vpPlMax()'),
  'the share script asks the app for the cap when it adds a playlist');
assert.ok(share.includes('Your saved playlists are full. Delete one first.'),
  'and still says the sentence it said when the cap is reached');

console.log('PASS the playlist cap is declared once in the app bundle, the page hands it out, and the share script asks for it instead of holding a second copy');
