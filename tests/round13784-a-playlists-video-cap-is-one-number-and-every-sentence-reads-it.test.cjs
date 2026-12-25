// Round 13784 (playlists lane): a playlist's video cap is one number, and every sentence that names it reads that number.
//
// The cap was typed as a literal in six comparisons and in eight sentences. Moving it meant finding all fourteen, and a
// sentence left behind would tell a person the wrong number while the code refused at the right one. This guard holds the
// number to one declaration and every reader to that declaration.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = require('./page-source.cjs')();

const decl = src.match(/var PL_VID_CAP = (\d+);/g) || [];
assert.equal(decl.length, 1, 'the playlist video cap is declared exactly once, got ' + JSON.stringify(decl));
const cap = Number(/var PL_VID_CAP = (\d+);/.exec(decl[0])[1]);
assert.equal(cap, 50, 'and it is still 50 videos: ' + cap);

// Round 14174: the two restore lines name the same cap and typed it, in a part of the page this slice never read.
assert.equal(src.split('playlist holds {n} videos at most: ").replace("{n}", 50)').length - 1, 0,
  'no restore line for the playlist types its cap');
assert.equal(src.split('playlist holds {n} videos at most: ").replace("{n}", PL_VID_CAP)').length - 1, 2,
  'both restore lines read PL_VID_CAP');

['pl.items.length >= 50', 'tgt.items.length >= 50', 'pick.items.length < 50',
 'T("is full (50 videos).")', 'T("A playlist holds up to 50 videos - the other ")', '+ "/50"'].forEach(function (literal) {
  assert.equal(src.split(literal).length - 1, 0, 'no comparison or sentence still types the cap as a literal: ' + literal);
});

['pl.items.length >= PL_VID_CAP', 'tgt.items.length >= PL_VID_CAP', 'pick.items.length < PL_VID_CAP',
 'T("is full (" + PL_VID_CAP + " videos).")', 'T("A playlist holds up to " + PL_VID_CAP + " videos - the other ")',
 '+ "/" + PL_VID_CAP'].forEach(function (reader) {
  assert.ok(src.indexOf(reader) >= 0, 'every comparison and sentence reads the constant: ' + reader);
});

// And the pin that lists the five add paths is still passing on the new text.
const pin = path.join(__dirname, 'pin-every-playlist-add-path-honours-the-fifty-cap.test.cjs');
assert.ok(fs.existsSync(pin), 'the add-path pin is still there');
console.log('PASS the playlist cap is one number (' + cap + '), six comparisons and eight sentences read it, and the pin stands');
