// Round 13914 (w3-storage): the other three share links say which store refused.
//
// The queue, Watch later and favourites share scripts each wrote their store and the session marker that says what came back
// inside one try - the shape round 13899 fixed in the playlist script. A browser that refuses sessionStorage threw after the
// store had taken the rows, so the banner said "Could not save" over a save that worked and the reload that shows it never ran.
// All three also printed a shorter sentence than the app's own.
//
// Mutation check: put either write back in the other's try and the vm case goes red; put the short sentence back and the first
// assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

const html = require('./page-source.cjs')();

// Round NNNN (w5): the app's own refusal sentence moved. All four share scripts say "Could not save: browser storage is full or
// blocked. Your latest changes may be lost - export a backup." now, and the sentence this pinned is gone from the page entirely -
// so the guard was red over four sites that agree with each other, which is the thing it exists to check.
const CANON = "Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.";
const SHORT = "Could not save: browser storage is full or blocked.";
const KEYS = ['vp-qshare-added', 'vp-wlshare-added', 'vp-favshare-added'];

// 1. Each marker has a try of its own, and no share script says the short sentence any more.
for (const key of KEYS) {
  assert.ok(html.includes('try { sessionStorage.setItem("' + key + '", '),
    'the marker ' + key + ' is written in its own try, so it cannot decide what the store write did');
}
assert.equal(html.includes('T("' + SHORT + '")'), false,
  'no share script says a shorter sentence than the app for a refused save');
// Each of the four share scripts (the playlist one from round 13899, and these three) says the app sentence just above the
// marker it writes, so the check is scoped to the site rather than counted across a page that says it sixty other places.
for (const key of ['vp-plshare-added', ...KEYS]) {
  const at = html.indexOf('try { sessionStorage.setItem("' + key + '"');
  assert.ok(at > 0, 'the marker ' + key + ' is written in its own try');
  // Round 15458 (w3-storage): this looked back a fixed 900 characters, and the sentence drifted past that window as
  // sentences were added between it and the marker (round 15353 put two comments and the cap sentence in between; the
  // distance for the queue marker is 1347 now). What the claim needs is that the sentence beside the marker is the one
  // in its own handler, so the guard takes the nearest app sentence before the marker and refuses one that belongs to
  // another function.
  const canonAt = html.lastIndexOf('T("' + CANON + '")', at);
  assert.ok(canonAt > 0, 'the app sentence for a refusal is said before ' + key + ' is written');
  assert.equal(/function\s+[A-Za-z_$][\w$]*\s*\(/.test(html.slice(canonAt, at)), false,
    'the store write beside ' + key + ' says the app sentence from its own handler, not one from another function');
}

// 2. Behaviour: run the favourites handler, which is the last of the three, with each store refusing in turn.
const start = html.lastIndexOf('function take(replace) {');
assert.ok(start > 0, 'the favourites take() is where this guard expects it');
const body = html.indexOf('{', start);
let depth = 0, end = -1;
for (let k = body; k < html.length; k++) {
  if (html[k] === '{') depth++;
  else if (html[k] === '}') { depth--; if (depth === 0) { end = k + 1; break; } }
}
assert.ok(end > body, 'the handler closes where this guard can find it');
const src = html.slice(start, end);

function run(opts) {
  const said = { text: '' };
  const store = {};
  const replaced = [];
  const ctx = vm.createContext({
    p: { get textContent() { return said.text; }, set textContent(v) { said.text = v; } },
    T: (x) => x,
    LIB_KEY: 'vp-lib.v1',
    l: { favs: [] },
    items2: [{ id: 'aaaaaaaaaaa', title: 'one' }, { id: 'bbbbbbbbbbb', title: 'two' }],
    readLib: () => ({ favs: [] }),
    location: { pathname: '/index.html', replace: (u) => replaced.push(u) },
    localStorage: { setItem: (k, v) => { if (opts.local) throw new Error('quota'); store[k] = v; } },
    sessionStorage: { setItem: () => { if (opts.session) throw new Error('blocked'); } }
  });
  vm.runInContext(src + '\ntake(false);', ctx);
  return { said: said.text, replaced, store };
}

const refused = run({ local: true, session: false });
assert.equal(refused.said, CANON, 'a refused store write says the app sentence: ' + refused.said);
assert.deepEqual(refused.replaced, [], 'and does not reload over a write that did not happen');

const markerOnly = run({ local: false, session: true });
assert.equal(markerOnly.said, '', 'a marker that cannot be written is not reported as a failed save: ' + markerOnly.said);
assert.equal(markerOnly.replaced.length, 1, 'and the reload that shows the saved rows still runs');
assert.ok(markerOnly.store['vp-lib.v1'], 'the rows were stored');

console.log('PASS the queue, Watch later and favourites share links write their marker in its own try, say the app sentence for a refused store write, and reload a save that worked');
