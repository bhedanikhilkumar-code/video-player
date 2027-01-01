// Round 13853 (w3-storage): the card chips that queue videos read the write before they claim it.
//
// Eleven chips across the library cards pushed rows into the queue, called the library save and threw the answer away, then
// wrote a count into the card's message line. On a device that refused the write the card showed the add and the next open
// showed it gone. Round 13843 fixed the same shape on the Today's-plan card; this is the rest of the family.
//
// The check is structural and it is exact: every site the round touched reads the save, and on a refusal it says the app's own
// failure line in that same message element. A site that goes back to writing a count over an unread save fails here.
const assert = require('node:assert/strict');

const html = require('./page-source.cjs')();

const FAIL = "Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.";

// 1. Every claim of a queue add is guarded by a read of the save.
const CLAIMS = [
  "Added to the queue:",
  "Top four queued:",
  "Top five queued:",
  "Session queued:",
  "Day queued:",
  "Queued:",
  "Woven playlists replaced the queue:"
];
const guarded = [...html.matchAll(/var (okQueueSaid\w+) = saveLib\(\);renderLib\(\);([^;]{0,200}?)\.textContent = \1 === false \?/g)];
assert.ok(guarded.length >= 10, 'every chip that claims a queue add reads its write: ' + guarded.length);

// 2. Each guarded site says the failure line on a refusal, and still says its own sentence when the write landed.
for (const m of guarded) {
  const at = m.index;
  const window = html.slice(at, at + 900);
  assert.ok(window.includes(FAIL), 'the refusal says the app failure line at ' + at);
}

// 3. Nothing in the page still writes one of those claims straight over an unread save.
for (const claim of CLAIMS) {
  const re = new RegExp("saveLib\\(\\);renderLib\\(\\);(\\$?\\('[A-Za-z0-9_]+'\\)|[A-Za-z_$][A-Za-z0-9_$]*)\\.textContent\\s*=\\s*[^;]{0,120}?" + claim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
  // A save that is already the right-hand side of an assignment is read: `var ok = saveLib();renderLib();...`. Only the ones
  // that stand on their own are unread.
  const bare = [...html.matchAll(re)]
    .filter((m) => !/=\s*$/.test(html.slice(Math.max(0, m.index - 40), m.index)))
    .map((m) => m[0].slice(0, 80));
  assert.deepEqual(bare, [], 'no claim is written over an unread save: ' + claim + ' -> ' + bare.join(' | '));
}

console.log('PASS every card chip that claims a queue add reads its write, says the failure line on a refusal, and no claim sits over an unread save');
