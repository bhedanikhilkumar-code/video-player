/* Round 9706 (w2): one Gujarati label still called the volume control a sound control.

   docs/term-consistency.md records the decision that volume is वॉल्यूम / વોલ્યુમ and sound is आवाज़ / અવાજ, so the two
   controls stop sharing a word. The round that applied it swept the table and the labels, and missed one Gujarati
   string: #lpCopyVolBtn still said "અવાજનું સ્તર કૉપિ કરો" while its Hindi row said "वॉल्यूम का स्तर कॉपी करें". The
   guard for that button pinned the old word and was green because the app agreed with it - which is the pair this
   round moves together, the label first and the guard with it.

   This is the guard for the decision itself, on the controls it governs: every label the page carries for a volume
   control - the Gujarati label table and the Hindi label triples, both keyed by the control's id - has to use the
   decided word and must not use the sound word. Rows inside sentences are out of scope on purpose: the same note keeps
   आवाज़ for volume inside a longer sentence, where it describes the sound rather than the control, and a scan that
   demanded वॉल्यूम everywhere would be wrong about those.

   What it can see: label tables keyed by an id that starts with lpVol, plus #lpCopyVolBtn. A volume label written
   anywhere else - a sentence, a chip built at runtime, an aria-label in the HTML - is outside it. */
const page = require('./page-source.cjs')();
const unescape = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
const plain = unescape(page);

const gu = new Map();
for (const m of plain.matchAll(/"#(lpVol[A-Za-z0-9_]*|lpCopyVolBtn)":\s*"([^"]+)"/g)) gu.set(m[1], m[2]);
const hi = new Map();
for (const m of plain.matchAll(/\["#(lpVol[A-Za-z0-9_]*|lpCopyVolBtn)",\s*"[^"]*",\s*"([^"]+)"\]/g)) hi.set(m[1], m[2]);

let bad = 0;
const check = (id, label, lang) => {
  const volumeWord = lang === 'hi' ? 'वॉल्यूम' : 'વોલ્યુમ';
  const soundWord = lang === 'hi' ? 'आवाज़' : 'અવાજ';
  if (!label.includes(volumeWord)) { console.error('round 9706: ' + lang + ' label for #' + id + ' is "' + label + '" - a volume control names volume with ' + volumeWord); bad++; }
  if (label.includes(soundWord)) { console.error('round 9706: ' + lang + ' label for #' + id + ' is "' + label + '" - it calls the volume control by the sound word ' + soundWord); bad++; }
};
for (const [id, label] of gu) check(id, label, 'gu');
for (const [id, label] of hi) check(id, label, 'hi');
if (gu.size < 10 || hi.size < 10) { console.error('round 9706: only ' + gu.size + ' Gujarati and ' + hi.size + ' Hindi volume labels found - this scan is reading a page without them'); bad++; }
if (bad) process.exit(1);
console.log('round 9706: ' + (gu.size + hi.size) + ' volume-control labels use the volume word in both languages');
