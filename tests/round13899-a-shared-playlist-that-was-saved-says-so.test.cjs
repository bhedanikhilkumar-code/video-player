// Round 13899 (w3-storage): a shared playlist that was saved says so, even when the marker cannot be written.
//
// The playlist share script inline in index.html wrote the playlist and the session marker that says which name came back
// inside one try. A browser that refuses sessionStorage - private mode, or a session quota of its own - threw after the
// playlist store had already taken the row, so the banner said "Could not save" over a playlist that was saved, and the reload
// that shows it never ran. The refusal it did print was a shorter sentence than the app's own.
//
// Mutation check: put the two writes back in one try and the second case goes red; put the short sentence back and the first
// case goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

const html = require('./page-source.cjs')();

const CANON = "Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.";
const SHORT = "Could not save: browser storage is full or blocked.";

const i = html.indexOf('/* Playlist share links:');
const j = html.indexOf('</script>', i);
assert.ok(i > 0 && j > i, 'the playlist share script is in the page');
const share = html.slice(i, j);

// 1. The two writes are separate statements, and the playlist's refusal is the app's sentence.
assert.ok(share.includes('try { sessionStorage.setItem("vp-plshare-added", name); } catch (e2) {}'),
  'the session marker has its own try, so it cannot decide what the playlist write did');
assert.equal(share.includes('T("' + SHORT + '")'), false,
  'the share script says the app sentence for a refused playlist write, not a shorter one of its own');
assert.ok(share.includes('T("' + CANON + '")'), 'and that sentence is the app one');

// 2. Behaviour: run the real click handler with a store that refuses, and with only the marker refusing.
const start = share.indexOf('yes.addEventListener("click", function () {');
assert.ok(start > 0, 'the add handler is where this guard expects it');
const body = share.indexOf('{', share.indexOf('function () {', start));
let depth = 0, end = -1;
for (let k = body; k < share.length; k++) {
  if (share[k] === '{') depth++;
  else if (share[k] === '}') { depth--; if (depth === 0) { end = k + 1; break; } }
}
assert.ok(end > body, 'the handler closes where this guard can find it');
const src = share.slice(body, end);

function run(opts) {
  const said = { text: '' };
  const store = {};
  const replaced = [];
  const ctx = vm.createContext({
    p: { get textContent() { return said.text; }, set textContent(v) { said.text = v; } },
    T: (x) => x,
    PL_KEY: 'vp-playlists.v1',
    pl: { name: 'Shared', items: [{ id: 'aaaaaaaaaaa', title: 'one' }] },
    readPls: () => [],
    window: {},
    location: { pathname: '/index.html', replace: (u) => replaced.push(u) },
    localStorage: { setItem: (k, v) => { if (opts.local) throw new Error('quota'); store[k] = v; } },
    sessionStorage: { setItem: () => { if (opts.session) throw new Error('blocked'); } }
  });
  vm.runInContext('(function () ' + src + ')()', ctx);
  return { said: said.text, replaced, store };
}

const refused = run({ local: true, session: false });
assert.equal(refused.said, CANON, 'a refused playlist write says the app sentence: ' + refused.said);
assert.deepEqual(refused.replaced, [], 'and does not reload over a write that did not happen');

const markerOnly = run({ local: false, session: true });
assert.equal(markerOnly.said, '', 'a marker that cannot be written is not reported as a failed save: ' + markerOnly.said);
assert.equal(markerOnly.replaced.length, 1, 'and the reload that shows the saved playlist still runs');
assert.ok(markerOnly.store['vp-playlists.v1'], 'the playlist was stored');

console.log('PASS a refused playlist write says the app sentence, and a session marker that cannot be written no longer reads as a failed save');
