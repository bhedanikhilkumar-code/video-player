/* Round 10701 (w12, timers lane), the static half: the rewind sentence explains something that just happened to the
   video, so it takes the toast line at once instead of queueing behind a note raised in the same moment. The browser
   guard for the timing is its own round; this one holds the call sites, which is the part that can be read without a
   browser.

   Measured on the tip: "Went back {n} seconds after the break." is raised in exactly two places - the player's resume
   handler and the local file's play event - and neither passed an option, so both queued. With this round both pass
   { now: true }, and toast() puts the note it displaces back on the line, so the badge sentence is still read after it.

   What this cannot claim: that the sentence actually reaches the screen first. That needs a browser and lives in the
   timing guard. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundles = (index.match(/app-1\.[0-9a-f]{10}\.js/g) || []);
assert.ok(bundles.length >= 1, 'the page names its app bundle');
const src = bundles.map((b) => fs.readFileSync(path.join(root, b), 'utf8')).join('\n');

const SENTENCE = 'T("Went back {n} seconds after the break.")';
const sites = [];
let at = src.indexOf(SENTENCE);
while (at >= 0) {
  sites.push(src.slice(at, at + 220));
  at = src.indexOf(SENTENCE, at + 1);
}
assert.equal(sites.length, 2, 'the sentence is raised in exactly two places, the player resume and the local file play (' + sites.length + ')');
for (const site of sites) {
  const call = site.slice(0, site.indexOf(';') + 1);
  assert.match(call, /,\s*4000,\s*\{\s*now:\s*true\s*\}/,
    'every raise of the rewind sentence takes the line at once (' + call.replace(/\s+/g, ' ').slice(0, 160) + ')');
}

console.log('PASS both raises of the rewind sentence take the toast line at once');
