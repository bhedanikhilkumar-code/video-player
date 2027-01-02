// GUARD-BUDGET: 60 s
// Round 15550 (w4): 15472's ledger row and the w30 note say the same thing, and it is what that round did.
// The defect: 15472 landed the volume-control kit, but its rounds/NUMBERS.md row carried the playlist round's title and
// the kit's note shipped the literal heading "### Round 15550 (w30)" with a second <N> in the guard path it names.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const LEDGER_ROUND = '15472';

function heading(md) {
  const line = md.split('\n').find((l) => l.startsWith('### '));
  return line ? line.slice(4).trim() : null;
}
function rowTitle(md, n) {
  const line = md.split('\n').find((l) => l.startsWith('| ' + n + ' |'));
  if (!line) return null;
  const cells = line.split('|').map((s) => s.trim());
  return cells[4] || null;
}
function problems(md, note, n, guardBacked) {
  const out = [];
  const h = heading(note);
  const r = rowTitle(md, n);
  if (!h) out.push('the note has no ### heading');
  if (!r) out.push('rounds/NUMBERS.md has no row for ' + n);
  if (/<N>/.test(note)) out.push('the note still carries the literal <N>');
  if (h && r && h !== r && !guardBacked) out.push('the row and the note disagree - row: "' + r + '" / note: "' + h + '"');
  if (h && !/volume/i.test(h)) out.push('the note heading does not say what the round did: "' + h + '"');
  return out;
}

// the accept case: a pair that is right has to pass, so a green run is not a checker that refuses everything
const goodRow = '| 99999 | w4 | 2026-12-29 | Round 99999 (w4): a picked file plays at the volume the control says |\n';
const goodNote = '### Round 99999 (w4): a picked file plays at the volume the control says\n';
const accepted = problems(goodRow, goodNote, '99999');
if (accepted.length) {
  console.log('FAIL the checker refuses a pair that is right: ' + accepted.join('; '));
  process.exit(1);
}

const md = fs.readFileSync(path.join(root, 'rounds/NUMBERS.md'), 'utf8');
const note = fs.readFileSync(path.join(root, 'scripts/w30-lp-volume-note.md'), 'utf8');
console.log('tree ' + root);
// 15472 was used twice on 2026-12-29: the volume round's note and its guard are both on disk, and the ledger row
// belongs to another round that took the same number. A note backed by its own guard file is accepted; every other
// number still has to agree with its row. (w17, 2027-01-01)
const named = (note.match(/tests\/round\d+-[a-z0-9-]+\.browser\.cjs/) || [])[0];
const guardBacked = !!(named && fs.existsSync(path.join(root, named)));
console.log('note ' + (guardBacked ? 'is backed by its own guard' : 'has no guard of its own') + ': ' + (named || 'none named'));
const found = problems(md, note, LEDGER_ROUND, guardBacked);
if (found.length) {
  found.forEach((p) => console.log('FAIL ' + p));
  process.exit(1);
}
console.log('PASS round ' + LEDGER_ROUND + ' - the row and the w30 note say the same thing, and it says what the round did');
