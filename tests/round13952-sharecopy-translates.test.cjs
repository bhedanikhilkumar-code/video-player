/* Round 13952 (w11): the share-link sentences put the count and the name inside the sentence.
   Old form, measured: T("Share link copied for") + ' "' + name + '".' reads "के लिए शेयर लिंक कॉपी हुआ "My list"."
   in Hindi - the name lands after "के लिए", so the sentence reads backwards. The same shape put the count after the
   verb: T("Anyone who opens it can add these") + " " + n + " " + T("videos") + "." reads
   "जो भी इसे खोलेगा वह ये जोड़ सकता है 3 वीडियो." A row written as a PREFIX is fine (the value follows the separator);
   these rows are complete clauses, so the value has to go inside the key as a placeholder. */
const assert = require('node:assert/strict');

const src = require('./page-source.cjs')();

const KEYS = [
  { key: 'Share link copied for {name}.', ph: '{name}', hi: '{name} के लिए शेयर लिंक कॉपी हुआ.', gu: '{name} માટે શેર લિંક કોપી થઈ.' },
  { key: 'Added the shared playlist {name}.', ph: '{name}', hi: 'शेयर की गई प्लेलिस्ट {name} जुड़ गई.', gu: 'શેર કરેલી પ્લેલિસ્ટ {name} ઉમેરાઈ.' },
  { key: 'Anyone who opens it can add this one video.', ph: null, hi: 'जो भी इसे खोलेगा वह यह एक वीडियो जोड़ सकता है.', gu: 'જે પણ આ ખોલશે તે આ એક વીડિયો ઉમેરી શકશે.' },
  { key: 'Anyone who opens it can add these {n} videos.', ph: '{n}', hi: 'जो भी इसे खोलेगा वह ये {n} वीडियो जोड़ सकता है.', gu: 'જે પણ આ ખોલશે તે આ {n} વીડિયો ઉમેરી શકશે.' },
];

for (const k of KEYS) {
  const i = src.indexOf(JSON.stringify(k.key) + ': [');
  assert.ok(i >= 0, 'the new key is in the table: ' + k.key);
  const seg = src.slice(i, i + 600);
  assert.ok(seg.includes(k.hi), 'the Hindi row is the sentence with the value inside it: ' + k.key + ' -> ' + k.hi);
  assert.ok(seg.includes(k.gu), 'the Gujarati row is the sentence with the value inside it: ' + k.key + ' -> ' + k.gu);
  if (k.ph) assert.ok(seg.slice(0, seg.indexOf(']')).includes(k.ph), 'the row keeps the placeholder: ' + k.key);
}

// the old composition must not come back
const OLD = [
  'T("Share link copied for") +',
  'T("Added the shared playlist") +',
  'T("Anyone who opens it can add these") +',
];
for (const o of OLD) {
  assert.equal(src.indexOf(o), -1, 'the old composition is gone: ' + o);
}

// and the call sites use the new keys
assert.ok(src.includes('T("Share link copied for {name}.").replace("{name}"'), 'the share link line builds its sentence from the placeholder key');
assert.ok(src.includes('T("Added the shared playlist {name}.").replace("{name}"'), 'the added-playlist line builds its sentence from the placeholder key');
assert.ok(src.includes('T("Anyone who opens it can add these {n} videos.").replace("{n}"'), 'the count line builds its sentence from the placeholder key');
assert.ok(src.includes('T("Anyone who opens it can add this one video.")'), 'the singular line has its own whole sentence');

console.log('round13952: four sentences carry their value inside the translated key');
