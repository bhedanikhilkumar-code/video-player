/* Round 13974 (w3-storage): a shelf the browser would not let the app read says so - and an empty store still says it is empty.

   Runs the page's own readMap() out of the bundle in a vm twice: once with a getItem that throws (storage blocked, the Safari
   "block all cookies" case) and once with a store that answers and holds nothing. The first must report the refusal, the second
   must not - the guard holds both sides, so the empty state cannot be hidden for good by this round. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
// Round N (w14): the page is read through tests/page-source.cjs, the one door a static test uses for it; the
// bundle's name comes from the helper's own list, because the assembled page has no src attributes left to match.
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

const i = app.indexOf('function readMap(k) {');
assert.ok(i >= 0, 'the bundle still has the shelf reader this round is about');
const readMap = app.slice(i, app.indexOf('\n', i));
assert.ok(readMap.indexOf('window.__vpReadBlocked13974') >= 0, 'the reader reports a refused read');
assert.ok(/e\.name === "SecurityError"/.test(readMap), 'it reports the refusal by the error the browser throws, not by any error');
assert.ok(/e\.name === "QuotaExceededError"/.test(readMap), 'it reports a quota refusal too');

function run(mode) {
  const store = {};
  const localStorage = {
    getItem: (k) => {
      if (mode === 'throw') { const e = new Error('blocked'); e.name = 'SecurityError'; throw e; }
      if (mode === 'corrupt') return '{not json';
      return k in store ? store[k] : null;
    },
    setItem: () => {}, removeItem: () => {},
  };
  const ctx = { localStorage, JSON, Object, String, Array, console, window: {} };
  vm.runInNewContext(readMap + '\nthis.__r = readMap("vp-lphist.v1");', ctx);
  return { map: ctx.__r, blocked: ctx.window["__vpReadBlocked13974"] === true };
}
const blocked = run('throw'), empty = run('answer'), corrupt = run('corrupt');
assert.equal(blocked.blocked, true, 'a refused read is reported');
assert.deepEqual(Object.keys(blocked.map), [], 'a refused read still hands back an empty map, so the page keeps running');
assert.equal(empty.blocked, false, 'an empty store is not a refusal');
assert.deepEqual(Object.keys(empty.map), [], 'an empty store hands back an empty map');
assert.equal(corrupt.blocked, false, 'a damaged value is not a refusal - that is the corrupt-store case 9389 answers');

const shelf = app.match(/if \(!items\.length\) H\("lpRecsEmpty505"\)\.textContent = [^;]+;/);
assert.ok(shelf, 'the shelf still has one empty-state line');
assert.ok(/window\.__vpReadBlocked13974/.test(shelf[0]), 'the empty-state line asks whether the read was refused');
assert.ok(/Could not read your saved shelf: browser storage is full or blocked\./.test(shelf[0]), 'it says the read was refused in the app\'s own words');
assert.ok(/No suggestions yet\. Play a few device files/.test(shelf[0]), 'and it keeps the old sentence for a store that answered and was empty');

const sentence = 'Could not read your saved shelf: browser storage is full or blocked.';
const row = app.match(new RegExp('"' + sentence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '": \\[("[^"]*"), ("[^"]*")\\]'));
assert.ok(row, 'the sentence has a translation row');
assert.ok(/[\u0900-\u097F]/.test(row[1]), 'the Hindi row is Hindi');
assert.ok(/[\u0A80-\u0AFF]/.test(row[2]), 'the Gujarati row is Gujarati');

console.log('PASS a refused read is reported and the shelf says the read was refused, an empty store still says it is empty, a damaged value is neither, and the sentence carries both translations');
