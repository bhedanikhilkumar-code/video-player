/* Round 14021 (w11): "frame" is one word in Hindi, and the app spells it two ways.
   फ़्रेम (with the nukta) appears 293 times and फ्रेम (without it) 27 times, so a person sees the same word spelled two
   ways on rows that sit next to each other: "At B, frame {n}" reads फ्रेम while "One step is this file's own frame" reads
   फ़्रेम. The app's own majority and the project's word list both say फ़्रेम.
   This guard reads every Hindi row in the assembled page and requires the nukta spelling, with a fixture that proves the
   check can fail. It is a source check on purpose: the rows are what the card renders, and a row that is not on screen yet
   is still a row a person will read. */
const assert = require('node:assert/strict');
const path = require('node:path');

process.chdir(path.join(__dirname, '..'));

const BARE = 'फ्रेम';
const NUKTA = 'फ़्रेम';

function rowsWithBareFrame(src) {
  // every occurrence of the bare spelling is a Hindi row: फ़्रेम carries the nukta between फ and ्, so the bare form cannot
  // sit inside it. Counting the whole page also catches rows written as TR_MSG["key"] = [...], which an object-literal
  // parse misses - the mistake that produced a false "10 missing" on the What's new card.
  const bad = [];
  let at = src.indexOf(BARE);
  while (at >= 0) {
    bad.push(JSON.stringify(src.slice(Math.max(0, at - 40), at + 40)));
    at = src.indexOf(BARE, at + 1);
  }
  return bad;
}

// fixture: a row with the bare spelling must be reported, and the nukta spelling must not be
const FIXTURE = 'Object.assign(TR_MSG, {"At B, frame {n}": ["B पर, फ्रेम {n}", "B પર, ફ્રેમ {n}"]});';
assert.equal(rowsWithBareFrame(FIXTURE).length, 1, 'a row with फ्रेम is reported: ' + JSON.stringify(rowsWithBareFrame(FIXTURE)));
const FIXED = 'Object.assign(TR_MSG, {"At B, frame {n}": ["B पर, फ़्रेम {n}", "B પર, ફ્રેમ {n}"]});';
assert.deepEqual(rowsWithBareFrame(FIXED), [], 'the same row with फ़्रेम passes');

const src = require('./page-source.cjs')();
const bad = rowsWithBareFrame(src);
assert.deepEqual(bad, [], 'a Hindi row spells frame without the nukta - use फ़्रेम, as the other 293 rows do');
const nukta = (src.match(new RegExp(NUKTA, 'g')) || []).length;
assert.ok(nukta > 200, 'the app spells frame with the nukta everywhere: found ' + nukta);
console.log('round14021: every Hindi row spells frame as फ़्रेम - ' + nukta + ' rows, 0 with फ्रेम');
