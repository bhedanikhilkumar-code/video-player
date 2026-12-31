// Round 16402 (w11): the after-finishing rating card reports which rating is set.
//
// The card builds five buttons that say what each one rates and never said which one is set, while the info row beside the
// player has reported its chosen star since 16233/16244. This holds the card to the same rule: every star carries an
// aria-pressed that is true for the rating the video already has, and the tap re-sets all five from the store.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const named = (html.match(/app-1\.[0-9a-f]{10}\.js/) || [])[0];
assert.ok(named, 'index.html names an app-1 bundle');
const bundle = fs.readFileSync(path.join(root, named), 'utf8');
const at = bundle.indexOf('rate-after-stars');
assert.notEqual(at, -1, 'the after-finish rating card is in the bundle');

const card = bundle.slice(at, at + 4000);
assert.notEqual(card.indexOf('setAttribute("aria-pressed", String(afterRate'), -1,
  'each star carries its pressed state when the card is built: ' + card.slice(0, 300));
assert.notEqual(card.indexOf('x.setAttribute("aria-pressed", String(nowRate'), -1,
  'and the tap re-sets all five from the store');
assert.notEqual(card.indexOf('window.__vpRateMap9905()'), -1, 'both reads come from the same rating store the info row uses');
