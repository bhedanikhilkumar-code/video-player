/* Round 13963 (w11): the share-added sentence puts the count inside the sentence.
   Old form, measured: T("Added") + " " + n + " " + T("videos") + " " + T("from the shared link.") assembles
   "जोड़ा गया 3 वीडियो शेयर लिंक से." - every piece translates, but the count and the verb are in English order, so the
   Hindi reads backwards. A prefix row would be correct (the value follows the separator); these rows are separate words
   inside one clause, so the sentence has to become one key with the count in a placeholder. */
const assert = require('node:assert/strict');

const src = require('./page-source.cjs')();

const KEYS = [
  { key: 'Added one video from the shared link.', ph: null, hi: 'शेयर लिंक से एक वीडियो जोड़ा गया.', gu: 'શેર લિંકથી એક વીડિયો ઉમેરાયો.' },
  { key: 'Added {n} videos from the shared link.', ph: '{n}', hi: 'शेयर लिंक से {n} वीडियो जोड़े गए.', gu: 'શેર લિંકથી {n} વીડિયો ઉમેરાયા.' },
];

for (const k of KEYS) {
  const i = src.indexOf(JSON.stringify(k.key) + ': [');
  assert.ok(i >= 0, 'the new key is in the table: ' + k.key);
  const seg = src.slice(i, i + 400);
  assert.ok(seg.includes(k.hi), 'the Hindi row carries the count inside the sentence: ' + k.key + ' -> ' + k.hi);
  assert.ok(seg.includes(k.gu), 'the Gujarati row carries the count inside the sentence: ' + k.key + ' -> ' + k.gu);
  if (k.ph) assert.ok(seg.slice(0, seg.indexOf(']')).includes(k.ph), 'the row keeps the placeholder: ' + k.key);
}

const OLD = 'T("Added") + " " + n + " " + (n === 1 ? T("video") : T("videos")) + " " + T("from the shared link.")';
assert.equal(src.indexOf(OLD), -1, 'the old composition is gone');
assert.ok(src.includes('T("Added {n} videos from the shared link.").replace("{n}", n)'), 'the call site builds its sentence from the placeholder key');
assert.ok(src.includes('T("Added one video from the shared link.")'), 'the singular line has its own whole sentence');

console.log('round13963: the share-added sentence carries its count inside the translated key');
