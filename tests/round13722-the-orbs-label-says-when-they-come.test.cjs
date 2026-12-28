// Round 13722 (w12): "Dream orbs (soft lights drift over a paused video)" was true about the layer and false about the wait.
// The orbs are drawn by a 45-second timer after the pause, so a person who turns the control on, pauses and looks sees
// nothing and concludes the setting is broken. The label now says when they come, in all three columns - English in the page
// and in the translation table, Hindi and Gujarati in the same row - because a label fixed only in English leaves the other
// two readers with the false promise.
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');

const src = pageSource();
const OLD = 'Dream orbs (soft lights drift over a paused video)';
const EN = 'Dream orbs (soft lights drift over a video paused for a while)';

assert.ok(src.includes(EN), 'the settings label says the video has been paused for a while: ' + EN);
assert.ok(!src.includes(OLD), 'and the wording that promised orbs on any pause is gone');

const row = src.match(/"Dream orbs \(soft lights drift over a video paused for a while\)": \["([^"]+)", "([^"]+)"\]/);
assert.ok(row, 'the translation table carries a row keyed by the label a person reads');
assert.ok(row[1].includes('कुछ देर'), 'the Hindi column says the video has been paused for a while: ' + row[1]);
assert.ok(row[2].includes('થોડી વાર'), 'the Gujarati column says the same: ' + row[2]);
const HI_OLD = 'ड्रीम ऑर्ब्स (रुके वीडियो पर नरम रोशनियाँ तैरती हैं)';
const GU_OLD = 'ડ્રીમ ઑર્બ્સ (થોભેલા વીડિયો પર નરમ રોશનીઓ તરે છે)';
assert.notEqual(row[1], HI_OLD, 'and the Hindi column is the new sentence, not the one that promised orbs on any pause');
assert.notEqual(row[2], GU_OLD, 'and the Gujarati column is the new sentence too');

// the label a person sees before any script runs is the same sentence, not a second one that drifts
const inPage = src.match(/<span id="orbsT">([^<]+)<\/span>/);
assert.ok(inPage, 'the settings card carries the label in the page itself');
assert.equal(inPage[1], EN, 'and it is the same sentence as the one the script renders');

console.log('PASS the dream orbs label says the lights come after a while, in English, Hindi and Gujarati');
