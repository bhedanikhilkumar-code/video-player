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
//   FIXED    - split already; kept here so the shape cannot come back without someone noticing.
//
// This is a source test: it reads the tree, so it needs no page and no browser.
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const ROW = [
  ['index.html', 'opt.textContent=(row.name||T(\'Saved frame {n}\').replace(\'{n}\',index+1))+\' · \'', 'a saved-frame option: the name, then its size'],
  ['app-*', 't.textContent = (customName480(b.item.id) || b.item.title || b.item.id) + " - "', 'a chip: the name, then which list it is in'],
  ['app-*', 'p.textContent=(v.title||v.id)+\' - \'+v.where.map', 'a where-card row: the name, then where it was found'],
  ['app-*', 'p.textContent=(i+1)+\'. \'+(c.title||c.id)+\' - \'+mins(c.dur)', 'a numbered row: ordinal, name, length'],
  ['app-*', 'noteEl.textContent = d.name + " " + (d.cents > 0 ? "+" : "")', 'a cost note: the name, then the amount'],
  ['app-*', 'li.textContent=(r.name||T(\'Saved frame {n}\').replace(\'{n}\',i+1))+\' · \'', 'a saved-frame row: the name, then its size'],
  ['app-*', 'li.textContent = (row.c.name || T(\'Cue name\') + \' \' + (n + 1)) + \' · \'', 'a cue row: the name, then time and action']
];

const SENTENCE = [
  ['app-*', 'laterOldLine.textContent = T("Oldest parked") + ": "', 'a sentence: the name inside prose'],
  ['app-*', '$("resumeText").textContent = T("Continue where you left off")', 'a sentence: the name inside prose'],
  ['app-*', '$("laterNudgeText").textContent = "\\ud83d\\udd52 " + T("Waiting in Watch later: ")', 'a sentence: the name inside prose'],
  ['app-*', 'btn.textContent = "\\u{1F570} " + T("Longest unwatched")', 'a sentence: the name inside prose'],
  ['app-*', 's.textContent=\'"\'+p.small.name+\'" + "\'+p.big.name+\'": \'', 'a sentence: two playlist names and a share count'],
  ['app-*', 's.textContent=g.title+\' - \'+g.order.length', 'a heading that continues with a list of names'],
  ['app-*', 't.textContent=T(\'Today\')+\': \'+pl.name+\' - \'+its.length', 'a sentence: a playlist, its count and a length'],
  ['app-*', 'li.textContent=T(r.ok?\'Matched\':\'Missing or ambiguous\')+\': \'+r.name', 'a label and a name, prose framing'],
  ['app-*', '$(\'offlineRepairTitle437\').textContent=T(\'Repair saved session\')', 'a sentence: the name inside prose'],
  ['app-*', 'label.textContent=T(\'Original file\')+\': \'+f.name', 'a label and a name, prose framing'],
  ['app-*', 'p.textContent=T(\'Replacement file\')+\': \'+(r?r.name', 'a label and a name, prose framing'],
  ['app-*', '$(\'fiCompareStatus551\').textContent=other?T(', 'a translated sentence with a {name} placeholder'],
  ['app-*', '$(\'fiStatus551\').textContent=T(', 'a translated sentence with a {name} placeholder']
];

const FIXED = [
  ['app-*', 'var qNm8878 = document.createElement("bdi");', 'round 9923: the download queue row'],
  ['app-*', 'var hNm8878 = document.createElement("bdi");', 'round 9923: the Recent downloads chip']
];

function sites() {
  const files = ['index.html', ...fs.readdirSync(ROOT).filter((f) => /^app-[0-9]\.[0-9a-f]+\.js$/.test(f))];
  const found = [];
  for (const f of files) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const re = /[^;{}]{0,400}(?:textContent|innerHTML)\s*=[^;]{0,400};/g;
    let m;
    while ((m = re.exec(s))) {
      const st = m[0].replace(/\s+/g, ' ').trim();
      const sep = /['"]\s*[-·]\s*['"]|['"]\s*:\s*['"]/.test(st);
      const name = /\.title\b|\.name\b|titleOf\(|hostOf\(|customName/.test(st);
      const label = /\bT\(|TR\[/.test(st);
      if (!(sep && name && label)) continue;
      found.push({ file: f.replace(/^app-[0-9]\.[0-9a-f]+\.js$/, 'app-*'), st });
    }
  }
  return found;
}

const found = sites();
const inventory = [...ROW.map((e) => ({ cls: 'ROW', e })), ...SENTENCE.map((e) => ({ cls: 'SENTENCE', e }))];

// 1. Every site in the tree is in the inventory, and every inventory entry is a site in the tree.
const unlisted = [];
for (const f of found) {
  const hit = inventory.find(({ e }) => e[0] === f.file && f.st.startsWith(e[1]));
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
for (const [cls, list] of [['ROW', ROW], ['SENTENCE', SENTENCE], ['FIXED', FIXED]]) {
  for (const e of list) assert.ok(e[2] && e[2].length > 10, cls + ' entry carries a reason: ' + e[1]);
}
const tree = ['index.html', ...fs.readdirSync(ROOT).filter((f) => /^app-[0-9]\.[0-9a-f]+\.js$/.test(f))]
  .map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
for (const [, marker, why] of FIXED) assert.ok(tree.includes(marker), 'still split: ' + why);

// 3. No site is in two classes.
for (const r of ROW) assert.ok(!SENTENCE.some((s) => s[0] === r[0] && s[1] === r[1]), 'not in two classes: ' + r[1]);

console.log('PASS row-shape inventory: ' + ROW.length + ' ROW, ' + SENTENCE.length + ' SENTENCE, ' + FIXED.length +
  ' FIXED, ' + found.length + ' site(s) in the tree');
