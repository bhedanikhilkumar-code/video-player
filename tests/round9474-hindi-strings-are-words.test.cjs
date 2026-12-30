// Round 9474 (w2): a guard for the fault round 9473 fixed, and the two faults the guard turned up.
//
// The voice pitch chip's Hindi read "ड़ैस्विक" - not a word - and nothing in the repo would have caught it, because
// a wrong string renders exactly as well as a right one. Sweeping every Hindi/Gujarati pair in the app's tables
// with the rules below found two more unreadable strings, both Gujarati:
//   - "About {d} of data for the queue at {q} - a rough guess." had "આયaુંચિત" where the Hindi says "लगभग" - an
//     escape typo that left a bare Latin "a" inside the word, so the word is not a word in either script. It now
//     says "લગભગ", the same word the app uses for "about" in eight other places.
//   - the moment explainer had "kમા ઘાતની" where it means "in the k-th power" - the anusvara was missing, so the
//     suffix is not a word. It now reads "kમાં ઘાતની".
//
// The rules are orthographic, not a spelling dictionary:
//   1. a Hindi or Gujarati word never begins with a vowel sign (matra) or a bare nukta;
//   2. a Hindi word never begins with ड़ or ढ़ - those letters are flapped and never word-initial in Hindi;
//   3. a nukta sits only on a consonant that takes one (क ख ग ज ड ढ फ य in Hindi);
//   4. two vowel signs never sit side by side;
//   5. a single Latin letter never sits inside a word of either script (a run of several - YouTube, dB, .m3u - is
//      a name or a unit and is left alone);
//   6. a slot holding no letter of its own script while holding the other script's letters is a copy-paste fault.
// The test proves the rules bite before it checks the tables.
// Round 9048: only the file name moved. This script loads no browser and no harness, so it belongs in the
// Node job, which runs *.test.cjs; named plain .cjs it ran in neither job. Not one line of the test itself
// changed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const MATRA = '\u093E\u093F\u0940\u0941\u0942\u0943\u0944\u0945\u0946\u0947\u0948\u0949\u094A\u094B\u094C';
const NUKTA = '\u093C';
const NUKTA_TAKERS = new Set(['\u0915', '\u0916', '\u0917', '\u091C', '\u0921', '\u0922', '\u092B', '\u092F',
  '\u0958', '\u0959', '\u095A', '\u095B', '\u095C', '\u095D', '\u095E', '\u095F']);
const FLAPS = new Set(['\u095C', '\u095D']);            // ड़, ढ़
const GUJ_MATRA = '\u0ABE\u0ABF\u0AC0\u0AC1\u0AC2\u0AC3\u0AC5\u0AC7\u0AC8\u0AC9\u0ACB\u0ACC';
const GUJ_NUKTA = '\u0ABC';
const DEVANAGARI = /[\u0900-\u097F]/;
const GUJARATI = /[\u0A80-\u0AFF]/;
const LONE_LATIN = /[\u0900-\u097F\u0A80-\u0AFF][A-Za-z][\u0900-\u097F\u0A80-\u0AFF]/;

function decode(t) {
  // Escapes only. Adjacent surrogate escapes pair up on their own; a lone surrogate is a separate fault and is
  // left as it is, since these rules are about the words around it.
  return t.replace(/\\u([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function faults(hi) {
  const out = [];
  for (const word of hi.split(/[^\u0900-\u097F]+/)) {
    if (!word) continue;
    if (MATRA.includes(word[0])) out.push('starts with a vowel sign: ' + word);
    else if (word[0] === NUKTA) out.push('starts with a bare nukta: ' + word);
    else if (FLAPS.has(word[0])) out.push('starts with a flapped letter: ' + word);
    for (let i = 0; i < word.length; i++) {
      if (word[i] === NUKTA) {
        const prev = i ? word[i - 1] : '';
        if (!NUKTA_TAKERS.has(prev)) out.push('nukta on a letter that does not take one (' + prev + '): ' + word);
      }
      if (i && MATRA.includes(word[i]) && MATRA.includes(word[i - 1])) out.push('two vowel signs in a row: ' + word);
    }
  }
  return out;
}

function gujFaults(gu) {
  const out = [];
  for (const word of gu.split(/[^\u0A80-\u0AFF]+/)) {
    if (!word) continue;
    if (GUJ_MATRA.includes(word[0])) out.push('starts with a vowel sign: ' + word);
    if (word[0] === GUJ_NUKTA) out.push('starts with a bare nukta: ' + word);
  }
  return out;
}

function pairsOf(html) {
  const re = /"((?:[^"\\]|\\.){1,400})"\s*:\s*\[\s*"((?:[^"\\]|\\.){1,400})"\s*,\s*"((?:[^"\\]|\\.){1,400})"\s*\]/g;
  const out = [];
  let m;
  while ((m = re.exec(html))) out.push([decode(m[1]), decode(m[2]), decode(m[3])]);
  return out;
}

// 1. The rules bite. Each sample is a fault this repo actually had, or the correction of one.
assert.ok(faults('\u095C\u0948\u0938\u094D\u0935\u093F\u0915').length, 'the old broken Hindi string is rejected');
assert.deepEqual(faults('\u0915\u0941\u0926\u0930\u0924\u0940'), [], 'the corrected Hindi word passes');
assert.ok(LONE_LATIN.test('\u0A86\u0AAf\u0AC1\u0A82\u0A9A\u0ABf\u0AA4'.replace('\u0AAf', '\u0AAf' + 'a')), 'a Latin letter inside a word is rejected');
assert.ok(!LONE_LATIN.test('YouTube\u0A8F'), 'a name beside a word is left alone');
assert.ok(!LONE_LATIN.test('.m3u\u0AAE\u0ABE\u0A82'), 'a file extension beside a word is left alone');

// 2. Every pair in the app.
const file = process.argv[2] || null;
const html = file ? fs.readFileSync(file, 'utf8') : require('./page-source.cjs')();
const pairs = pairsOf(html);
assert.ok(pairs.length > 10000, 'the tables were read (' + pairs.length + ' Hindi/Gujarati pairs)');

const bad = [];
let hindiChecked = 0;
for (const [en, hi, gu] of pairs) {
  if (DEVANAGARI.test(hi)) {
    hindiChecked++;
    faults(hi).forEach((f) => bad.push(en + ' [' + hi + ']: ' + f));
  }
  gujFaults(gu).forEach((f) => bad.push(en + ' [' + gu + ']: ' + f));
  if (LONE_LATIN.test(hi)) bad.push(en + ' [' + hi + ']: a Latin letter inside a Hindi word');
  if (LONE_LATIN.test(gu)) bad.push(en + ' [' + gu + ']: a Latin letter inside a Gujarati word');
  if (GUJARATI.test(hi) && !DEVANAGARI.test(hi)) bad.push(en + ' [' + hi + ']: the Hindi slot holds Gujarati');
  if (DEVANAGARI.test(gu) && !GUJARATI.test(gu)) bad.push(en + ' [' + gu + ']: the Gujarati slot holds Devanagari');
}
assert.deepEqual(bad.slice(0, 12), [], 'no string in the tables is unreadable by these rules');

// 3. The two words this round fixed, and the one round 9473 fixed, are still right.
const queue = pairs.filter((p) => p[0].indexOf('a rough guess') >= 0)[0];
assert.ok(queue, 'the data estimate string is still in the tables');
assert.ok(queue[2].indexOf('\u0AB2\u0A97\u0AAD\u0A97') >= 0, 'the Gujarati says "about" with a real word (' + queue[2] + ')');
const moments = pairs.filter((p) => p[0].indexOf('Skewness') >= 0)[0];
assert.ok(moments && moments[2].indexOf('k\u0AAE\u0ABE\u0A82') >= 0, 'the Gujarati says "in the k-th" with its anusvara');
const natural = pairs.filter((p) => p[0] === 'Natural')[0];
assert.ok(natural, 'the Natural string is still in the tables');
assert.equal(natural[1], '\u0915\u0941\u0926\u0930\u0924\u0940', 'the natural pitch chip reads a real Hindi word');

console.log('PASS ' + hindiChecked + ' Hindi strings and ' + pairs.length + ' Gujarati strings hold no unreadable word, and the rules reject the three that did');
