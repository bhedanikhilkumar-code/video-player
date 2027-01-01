// Round 9963 (worker 17): the inventory of the "label and a name written into one string" shape.
//
// Round 9923 fixed two of these - the download queue row and the Recent downloads chip - by splitting the name into its
// own isolated element. Rule 19 asks how many copies of the shape the tree holds, so this test holds the answer: every
// site that composes a translated label, a name and a separator into one string is listed here with its class and a
// reason, and a site that is not listed fails the test. That is the same three-part shape as the field guard, for the
// same reason: a note cannot fail, and a new copy of the shape would join the unfixed set silently.
//
//   ROW      - the element's whole text is the name and a label, a count or a measurement. The fix is round 9923's: the
//              name gets its own isolated element so it lays out right to left while the rest of the row does not move.
//   SENTENCE - the name sits inside prose. The fix is the name's edges, not the sentence: an isolate (U+2068 FSI before
//              it, U+2069 PDI after, or a <bdi> in markup) so a Hebrew name cannot drag the trailing separator, bracket or
//              count to the wrong side, and the sentence keeps its own direction.
//   FIXED    - closed already; kept here so the shape cannot come back without someone noticing. Closed means the name
//              got its own element, or - where the element cannot hold one, as an <option> cannot - its own edges.
//   EXEMPT   - the scan matched, but nothing here is a name: the text is generated, or the "separator" is not one. Each
//              entry says which, and an exempt site carries no dir and no isolate - decorating it would be a fix without a
//              defect, which is how a false positive turns into noise in the tree.
//
// This is a source test: it reads the tree, so it needs no page and no browser.
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const ROW = [
];

const SENTENCE = [
  ['app-*', '$("resumeText").textContent = T("Continue where you left off")', 'a sentence: the name inside prose - measured in round 10132: the saved point stays right of the name because the left-to-right word between them holds the run, and with that word removed the time is pulled to the left of the name'],
  ['app-*', '$("laterNudgeText").textContent = "\\ud83d\\udd52 " + T("Waiting in Watch later: ")', 'a sentence: the name inside prose'],
  ['app-*', 'li.textContent=T(r.ok?\'Matched\':\'Missing or ambiguous\')+\': \'+r.name', 'a label and a name, prose framing - measured in round 10803: the verdict reads before the file name and the name ends the row, so there is nothing after it to drag, while a bare number after the same name is pulled to its left'],
  ['app-*', '$(\'offlineRepairTitle437\').textContent=T(\'Repair saved session\')', 'a sentence: the name inside prose'],
  ['app-*', 'label.textContent=T(\'Original file\')+\': \'+f.name', 'a label and a name, prose framing - measured in round 10804 in the offline repair dialog: the words read before the file name and the name ends the row, while a bare number after a name with no Latin tail is pulled to its left'],
  ['app-*', 'p.textContent=T(\'Replacement file\')+\': \'+(r?r.name', 'a label and a name, prose framing - measured in round 10806 in the offline repair dialog with a shelf copy chosen: the words read before the copy name and the name ends the row, while a bare number after a name with no Latin tail is pulled to its left; the same row in Hindi, where the label reads "नई फ़ाइल" and the name still ends it, keeps that order too (round 10807)'],
  ['app-*', '$(\'fiCompareStatus551\').textContent=other?T(', 'a translated sentence with a {name} placeholder - measured in round 10802: the sentence carries on to the right of the file name because the name ends in an ASCII extension and the rest of the sentence is left-to-right text, while a bare number after a name with no Latin tail is pulled to its left'],
  ['app-*', '$(\'fiStatus551\').textContent=T(', 'a translated sentence with a {name} placeholder - measured in round 10138: the size stays right of the file name because the name ends in an ASCII extension and the tail carries the word "bytes", while a name with no Latin tail and a bare number in brackets pulls that number to its left']
];

const FIXED = [
  ['app-*', 'var qNm8878 = document.createElement("bdi");', 'round 9923: the download queue row'],
  ['app-*', 'var hNm8878 = document.createElement("bdi");', 'round 9923: the Recent downloads chip'],
  ['app-*', 'var tNm9964 = document.createElement("bdi");', 'round 9964: the bin chip that names the list the video came from'],
  ['index.html', "opt.textContent='\\u2068'", "round 9965: the saved-frame option isolates the name's edges, because an option cannot hold an element"],
  ['app-*', 'var wNm9966=document.createElement(\'bdi\')', 'round 9966: the unavailable-video row, the name split from the lists it is in'],
  ['app-*', "var fNm9968=document.createElement('bdi')", 'round 9968: the import preview row, the name split from the size'],
  ['app-*', "var nNm9969=document.createElement('bdi')", 'round 9969: the mix preview row, the name split from its ordinal and length'],
  ['app-*', "var cNm10081 = document.createElement('bdi')", 'round 10081: the YouTube cue row, the name split from its time and action'],
  ['app-*', "t.textContent=T('Today')+': '+'\\u2068'", 'round 10084: the weekly plan line, the name edges isolated so the count after it stays put'],
  ['app-*', "s.textContent='\\u2068'+g.title", 'round 10085: the repeat-titles row, the title edges isolated so the count after it stays put'],
  ['app-*', "s.textContent='\"'+'\\u2068'+p.small.name", 'round 10086: the overlapping-playlists row, both name edges isolated so the names keep their order and the count stays after them'],
  ['app-*', "laterOldLine.textContent = T(\"Oldest parked\") + \": \" + '\\u2068'", 'round 10088: the oldest-parked line, the name edges isolated so the separator and the age stay after it'],
  ['app-*', "btn.textContent = \"\\u{1F570} \" + T(\"Longest unwatched\") + \": \" + '\\u2068'", 'round 10131: the longest-unwatched chip, the name edges isolated so the separator and the age stay after it'],
  ['app-*', "mm11106.textContent = T(to < from ? \"Moved up\" : \"Moved down\") + \": \" + '\\u2068'", 'round 11224: the queue move note, the name edges isolated so the " - Video 3 of 12" after it stays put for a title with no Latin tail']
];

// Round 10080: the scan reads a " : " as a separator, and a ternary has one. This line is the tuner's reading - the note
// name comes from a fixed table of pitch classes plus an octave ("A4", "G#3") and the number is the cents it is off by, so
// neither half is text a person typed and no direction can be wrong. Recorded rather than removed, so the next sweep does
// not "find" it again and count it as a row nobody fixed.
const EXEMPT = [
  ['app-*', 'noteEl.textContent = d.name + " " + (d.cents > 0 ? "+" : "")', 'the tuner reading: d.name is a generated note name from a fixed pitch-class table, never user text, and the " : " the scan matched is a ternary, not a separator']
];

// Round 9964: the same statements, found in one pass instead of by a regex whose bounded prefix made the engine retry
// at every character - 5.6 s of CPU over an 11 MB bundle, which put this test over the landing gate's five-second budget
// and got it skipped by name exactly when it should have run. The rule the regex expressed is kept exactly: a prefix of
// up to 400 characters with no ; or brace in it, the property, whitespace, =, then up to 400 characters with no ; and
// the ; that ends the statement. A probe compared the two scans over the whole tree - 5073 statements across six files -
// and found them identical, so this is a faster reading of the same rule, not a looser one.
// Round 10805 (worker 17): the scan reads the bundles index.html names, not every app-*.js in the tree. A bundle left
// behind by a rename is not part of the page, and counting its statements reported a tree the app never loads - 31 sites
// where the page has 16. The list below is the page's own, and the assertion under it fails if that ever drifts.
const pageSource = require('./page-source.cjs');
function namedBundles(root) {
  // Round 8998: the names come from page-source, so this test does not read index.html itself (round 9351).
  return pageSource.namedScripts().filter((f) => /^app-[0-9]\.[0-9a-f]+\.js$/.test(f));
}
function sites() {
  const files = ['index.html', ...namedBundles(ROOT)];
  // Round 10805: the scan reads the bundles the page names, not the directory. This reads the source because the rule it
  // guards is where the file list comes from; a leftover bundle in the tree then cannot inflate what this test reports.
  assert.ok(!/readdirSync\(ROOT\)\.filter\(\(f\) => \/\^app-/.test(fs.readFileSync(__filename, 'utf8')),
    'the scan reads the bundles the page names, not the directory');

  const found = [];
  for (const f of files) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const file = f.replace(/^app-[0-9]\.[0-9a-f]+\.js$/, 'app-*');
    let from = 0;
    for (;;) {
      const tc = s.indexOf('textContent', from), ih = s.indexOf('innerHTML', from);
      const at = tc < 0 ? ih : ih < 0 ? tc : Math.min(tc, ih);
      if (at < 0) break;
      const prop = at === tc ? 11 : 9;
      let eq = at + prop;
      while (eq < s.length && /\s/.test(s[eq])) eq++;
      if (s[eq] !== '=') { from = at + prop; continue; }
      let semi = -1;
      for (let k = eq + 1; k <= eq + 400 && k < s.length; k++) if (s[k] === ';') { semi = k; break; }
      if (semi < 0) { from = at + prop; continue; }
      let start = Math.max(0, at - 400);
      for (let k = at - 1; k >= start; k--) { const c = s[k]; if (c === ';' || c === '{' || c === '}') { start = k + 1; break; } }
      const st = s.slice(start, semi + 1).replace(/\s+/g, ' ').trim();
      from = semi + 1;
      const sep = /['"]\s*[-·]\s*['"]|['"]\s*:\s*['"]/.test(st);
      const name = /\.title\b|\.name\b|titleOf\(|hostOf\(|customName|\bnm\d{3,}\b/.test(st);
      const label = /\bT\(|TR\[/.test(st);
      if (!(sep && name && label)) continue;
      found.push({ file, st });
    }
  }
  return found;
}

const found = sites();
const inventory = [...ROW.map((e) => ({ cls: 'ROW', e })), ...SENTENCE.map((e) => ({ cls: 'SENTENCE', e }))];
// Round 9965: FIXED entries list a site too. An element split takes the statement out of the scan; an option cannot hold
// an element, so its statement is still one string and is still found - closed by the name's edges, not by a split.
const listed = [...inventory, ...FIXED.map((e) => ({ cls: 'FIXED', e })), ...EXEMPT.map((e) => ({ cls: 'EXEMPT', e }))];

// 1. Every site in the tree is in the inventory, and every inventory entry is a site in the tree.
const unlisted = [];
for (const f of found) {
  const hit = listed.find(({ e }) => e[0] === f.file && f.st.startsWith(e[1]));
  if (!hit) unlisted.push(f);
}
assert.deepEqual(unlisted.map((u) => u.file + ' :: ' + u.st.slice(0, 90)), [],
  'every label-separator-name site is in the inventory: ' + unlisted.length + ' unlisted');

const missing = [];
for (const { e } of inventory) {
  const hit = found.find((f) => f.file === e[0] && f.st.startsWith(e[1]));
  if (!hit) missing.push(e[0] + ' :: ' + e[1]);
}
assert.deepEqual(missing, [], 'every inventory entry is still a site in the tree: ' + missing.length + ' stale');

// 2. Every entry carries a reason, and the FIXED entries are present (the split has not been undone).
for (const [cls, list] of [['ROW', ROW], ['SENTENCE', SENTENCE], ['FIXED', FIXED], ['EXEMPT', EXEMPT]]) {
  for (const e of list) assert.ok(e[2] && e[2].length > 10, cls + ' entry carries a reason: ' + e[1]);
}
const tree = ['index.html', ...namedBundles(ROOT)]
  .map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
for (const [, marker, why] of FIXED) assert.ok(tree.includes(marker), 'still split: ' + why);

// 3. An exempt site is still a site: the class records that the scan matched and nothing needs doing, so an entry whose
//    statement has gone fails here rather than sitting in the list as a stale claim.
for (const [file, marker, why] of EXEMPT) {
  assert.ok(found.some((f) => f.file === file && f.st.startsWith(marker)), 'the exempt site is still in the tree: ' + why);
}

// 4. No site is in two classes.
for (const r of ROW) assert.ok(!SENTENCE.some((s) => s[0] === r[0] && s[1] === r[1]), 'not in two classes: ' + r[1]);

console.log('PASS row-shape inventory: ' + ROW.length + ' ROW, ' + SENTENCE.length + ' SENTENCE, ' + FIXED.length +
  ' FIXED, ' + EXEMPT.length + ' EXEMPT, ' + found.length + ' site(s) in the tree');
