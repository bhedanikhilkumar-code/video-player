// Round 13879 (w3-storage): the folder import reads its save, and the playlist cap is one number in its sentences.
//
// The bookmarks-folder import wrote the playlists and then said "Playlists made: N" over a save nobody read - the same claim
// 13853 and 13860 closed on the queue and playlist chips. Four sentences beside the cap comparison typed the cap as 30 while
// the comparison read PL_MAX, so raising or lowering the cap would have left them lying.
//
// Mutation check: put the bare save back and this goes red; type 30 back into any of the four sentences and it goes red.
const assert = require('node:assert/strict');

const html = require('./page-source.cjs')();

const FAIL = "Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.";

// 1. The folder import reads its write before it says what it made.
assert.equal(html.includes('savePlaylists(); renderPlaylists();\n        msg.textContent = T("Playlists made:'),
  false, 'the folder import does not claim over an unread save');
assert.ok(html.includes('var okFolders13879 = savePlaylists();'),
  'the folder import reads the save it writes');
const at = html.indexOf('var okFolders13879 = savePlaylists();');
const claim = html.slice(at, at + 400);
assert.ok(claim.includes('=== false ? T("Could not save - the browser would not store it.'),
  'and a refusal says the app failure line instead of a count');
assert.ok(claim.includes('T("Playlists made: {n}")'), 'the count is what a stored save earns');

// 2. No playlist sentence types the cap.
// The translated rows keep the number inside the key on purpose, so this looks for the code form only.
for (const typed of ['T("1 folder did not fit - you can keep 30 playlists.")',
                     'T("{n} folders did not fit - you can keep 30 playlists.")',
                     'T("Could not restore it: the playlist list is full at 30.")',
                     "T('Playlist list is full (30). Delete one first.')"]) {
  assert.equal(html.includes(typed), false, 'no playlist sentence types the cap: ' + typed);
}

// 3. Each of them composes it from PL_MAX, and PL_MAX is declared once at the shipped number.
// The page carries two declarations of this cap: the app bundle's and the playlist share script's own copy inline in
// index.html. Asserting "declared once" on the assembled page would be a lie, so this sees both and pins that they agree.
// Merging them into one number is the next round; until then a second declaration that drifts is the thing to catch.
const decl = html.match(/PL_MAX = (\d+);/g) || [];
assert.ok(decl.length >= 1,
  'the playlist cap is declared where this round can read it: ' + decl.join(', '));
// The playlist share script inline in index.html carries its own copy of this cap today. This round does not remove it (that is
// its own round), so a second declaration is allowed here and pinned to the same number; what must never pass is two that
// disagree. A bare "declared once" over the assembled page would be a lie while that copy exists.
const CAP = Number(decl[0].match(/(\d+)/)[1]);
for (const d of decl) {
  assert.equal(Number(d.match(/(\d+)/)[1]), CAP,
    'every declaration of the playlist cap agrees, so a share cannot refuse at a different count than the app: '
    + decl.join(' / '));
}
assert.equal(CAP, 30, 'and it is the shipped thirty: ' + decl[0]);

const SENTENCES = [
  ['1 folder did not fit - you can keep ', ' playlists.', 'T("1 folder did not fit - you can keep " + PL_MAX + " playlists.")'],
  ['{n} folders did not fit - you can keep ', ' playlists.', 'T("{n} folders did not fit - you can keep " + PL_MAX + " playlists.")'],
  ['Could not restore it: the playlist list is full at ', '.', 'T("Could not restore it: the playlist list is full at " + PL_MAX + ".")'],
  ['Playlist list is full (', '). Delete one first.', "T('Playlist list is full (' + PL_MAX + '). Delete one first.')"]
];
for (const [head, tail, site] of SENTENCES) {
  assert.ok(html.includes(site), 'the sentence reads the cap: ' + site);
  // At the shipped cap the composed string is byte for byte the key the translated row carries, so no row moves.
  const key = head + CAP + tail;
  assert.ok(html.includes('"' + key + '": ['), 'the composed string is still the translated key: ' + key);
}

console.log('PASS the folder import reads its save and says the failure line on a refusal, and every playlist sentence that names the cap composes it from PL_MAX');
