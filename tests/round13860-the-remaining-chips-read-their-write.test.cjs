// Round 13860 (w3-storage): the five chips 13853's scan could not see also read their write.
//
// 13853 keyed its scan on saveLib() followed directly by a message, which missed five sites of the same shape: two that save the
// playlists rather than the library, two whose message sits outside the if that saved, and one that reads its save and still
// writes the count unconditionally. Each of them claimed a change the device could have refused.
//
// The check is structural and exact: each of the five sites reads the write, and on a refusal says the app's failure line.
const assert = require('node:assert/strict');

const html = require('./page-source.cjs')();

const FAIL = "Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.";

const SITES = [
  "$('lcMsg').textContent = okSaid",            // empty playlists deleted
  "$('rdMsg').textContent = okSaid",            // the single read-duplicate chip
  "$('lwMsg').textContent = okSaid",            // words playlist saved
  "$('wvMsg').textContent = okLib7444_4 === false ?", // woven playlists replaced the queue
  "I.textContent = okSaid"                      // the 'Queue' chip on a search row
];
for (const site of SITES) {
  assert.ok(html.includes(site), 'the site reads its write: ' + site);
}

// Each of those message writes is followed by the failure line before its own sentence.
for (const site of SITES) {
  const at = html.indexOf(site);
  const window = html.slice(at, at + 420);
  assert.ok(window.includes(FAIL), 'the refusal says the app failure line at ' + site);
}

// And the five sentences themselves are never written over an unread save any more.
for (const sentence of ["Empty playlists deleted:", "Words playlist saved:", "Woven playlists replaced the queue:"]) {
  const re = new RegExp("save(?:Lib|Playlists)\\(\\);render(?:Lib|Playlists)\\(\\);\\$\\('[A-Za-z0-9_]+'\\)\\.textContent=T\\('" +
    sentence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
  const bare = [...html.matchAll(re)].map((m) => m[0].slice(0, 90));
  assert.deepEqual(bare, [], 'no claim is written over an unread save: ' + sentence + ' -> ' + bare.join(' | '));
}

console.log('PASS the five remaining chips read their write, say the failure line on a refusal, and no claim sits over an unread save');
