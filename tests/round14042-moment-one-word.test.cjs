/* Round 14042 (w11): a saved moment is पल in Hindi, and four rows call it क्षण.
   The app says पल in 97 rows and क्षण in five: four are the feature itself ("Loop saved as a moment:", "A moment at this time
   already exists.", "This video already has 30 moments.", "Set A and B first, then save the loop as a moment.") and one is a
   statistics sentence where क्षण is the mathematical moment and is correct.
   The guard asks the meaning: a row whose English key says moment, and is not a statistics sentence, must not use क्षण in
   Hindi. Gujarati already says ક્ષણ in all of them, which is its word for the same thing. */
const assert = require('node:assert/strict');
const path = require('node:path');

process.chdir(path.join(__dirname, '..'));

const STATS = /sqrt|skew|histogram|deviation|variance|kurtosis/i;

function rowsSayingKshan(src) {
  const bad = [];
  for (const m of src.matchAll(/"((?:[^"\\]|\\.)*)":\s*\["((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"\]/g)) {
    const key = m[1], hi = String(m[2] || '');
    if (!/moment/i.test(key)) continue;
    if (STATS.test(key)) continue;
    if (hi.indexOf('क्षण') >= 0) bad.push(key.slice(0, 60) + ' -> ' + hi.slice(0, 60));
  }
  return bad;
}

// fixture: a feature row that says क्षण must be reported, the fixed row must not be, and the statistics row is left alone
const FIXTURE = '"Loop saved as a moment:": ["लूप क्षण में सेव हुआ:", "લૂપ ક્ષણમાં સચવાયો:"],';
assert.equal(rowsSayingKshan(FIXTURE).length, 1, 'a feature row that says क्षण is reported');
const FIXED = '"Loop saved as a moment:": ["लूप पल में सेव हुआ:", "લૂપ ક્ષણમાં સચવાયો:"],';
assert.deepEqual(rowsSayingKshan(FIXED), [], 'the same row with पल passes');
const STATS_ROW = '"Deviation is sqrt(m2). Skewness is m3 / m2^(3/2).": ["विचलन sqrt(m2) है. विषमता m3 / m2^(3/2) है. क्षण.", "વિચલન sqrt(m2) છે."],';
assert.deepEqual(rowsSayingKshan(STATS_ROW), [], 'the statistics sentence keeps its mathematical क्षण');

const src = require('./page-source.cjs')();
const bad = rowsSayingKshan(src);
assert.deepEqual(bad, [], 'a row about a saved moment says क्षण - the app calls it पल in 97 rows, so use पल');
console.log('round14042: every row about a saved moment says पल in Hindi - 0 rows say क्षण');
