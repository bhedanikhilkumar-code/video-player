// Round 8720: this pinned the Gujarati with the candra-o (વૉ), and the row the app ships spells it with the plain o
// (વો) - the spelling the app uses in 97 places against 3 for the candra form. The label itself is present in both
// languages, so nothing user-visible went missing: the expectation was stale, not the app.
const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.match(src,/"Volume boost keys":\s*\["वॉल्यूम बूस्ट कुंजियाँ",\s*"વોલ્યુમ બૂસ્ટ કીઓ"\]/);
console.log('PASS Volume boost keys has Hindi and Gujarati names');
