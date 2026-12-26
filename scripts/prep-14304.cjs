// Round 14304 (queue lane): the shortcut sheet's find box answered a one-letter question with rows that only contain that
// letter inside another word - "m" showed "Home / End", "a" showed "Space or K". A one-letter query is a question about a
// key, so a cap now matches only when one of its key tokens IS that letter. Idempotent.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/sheetfind';
const root = path.resolve(process.argv[2] || '.');
const GUARD = 'tests/round14304-the-sheet-finds-the-key-you-asked-for.browser.cjs';

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-14304.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, GUARD));

// 1. the fix, applied to the two matchers the panel and the sheet share
{
  const p = path.join(root, 'index.html');
  let h = fs.readFileSync(p, 'utf8');
  const oldRow = `  window.__vpScHit9460 = function (row, q) {
    if (!q) return true;
    if (/^[\\x21-\\x7E]$/.test(q)) {
      return Array.prototype.some.call(row.querySelectorAll("b"), function (b) {
        return window.__vpFoldHi(b.textContent).indexOf(q) >= 0;
      });
    }`;
  const newRow = `  window.__vpScHit9460 = function (row, q) {
    if (!q) return true;
    if (/^[\\x21-\\x7E]$/.test(q)) {
      // Round 14304 (queue lane): "m" answered with "Home / End" because the cap "Home" contains an m. A one-letter
      // query is a question about a key, so a cap now matches only when one of its key tokens IS that letter -
      // tokens split on + and /, so "J / L" answers both j and l, and "Home" answers neither h nor m.
      return Array.prototype.some.call(row.querySelectorAll("b"), function (b) {
        return window.__vpFoldHi(b.textContent).split(/[+\\/]/).some(function (t) { return t.trim() === q; });
      });
    }`;
  const oldChip = `  window.__vpScChipHit9460 = function (chip, q) {
    if (!q) return true;
    if (/^[\\x21-\\x7E]$/.test(q)) {
      return window.__vpFoldHi(String(chip.textContent || "").split(" = ")[0].replace(/^Shift\\+/, "")).indexOf(q) >= 0;
    }`;
  const newChip = `  window.__vpScChipHit9460 = function (chip, q) {
    if (!q) return true;
    if (/^[\\x21-\\x7E]$/.test(q)) {
      // Round 14304: the same rule for the reader's own keys, so "a" answers a key that IS a, not "Shift" for its s.
      return window.__vpFoldHi(String(chip.textContent || "").split(" = ")[0]).split(/[+\\/]/).some(function (t) { return t.trim() === q; });
    }`;
  let changed = 0;
  if (h.indexOf(newRow) < 0) { if (h.indexOf(oldRow) < 0) throw new Error('the row matcher was not found'); h = h.replace(oldRow, newRow); changed++; }
  if (h.indexOf(newChip) < 0) { if (h.indexOf(oldChip) < 0) throw new Error('the chip matcher was not found'); h = h.replace(oldChip, newChip); changed++; }
  if (changed) { fs.writeFileSync(p, h); console.log('prep: fixed ' + changed + ' matcher(s) in index.html'); }
}

// 2. the version this landing publishes, written here so package.json is part of the round
{
  const want = process.env.VP_VERSION || '';
  const p = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (want && pkg.version !== want) { pkg.version = want; fs.writeFileSync(p, JSON.stringify(pkg, null, 2) + '\n'); console.log('prep: package.json now says ' + want); }
  else console.log('prep: package.json already says ' + pkg.version);
}

// 3. the lane note
const NOTE_TITLE = '## Round 14304 - a one-letter query in the sheet answers with the key it names';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'queue.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Measured on 2026-12-25 on merged main. The panel and the ? sheet share one matcher (`__vpScHit9460`), and for a\n' +
'one-character query it matched the folded cap text with `indexOf`, so any key whose NAME contains that letter matched:\n' +
'typing "m" answered "Showing 2 of 71 shortcuts." with "Home / End: jump to the start, or a second before the end" beside\n' +
'the M row, and "a" answered with "Space or K: play / pause" and "Page Up / Page Down". Twenty of the twenty-six letters\n' +
'showed at least one row that does not carry that key.\n\n' +
'The rule the panel already states in a comment is that a single character is a question about a key. A cap now matches\n' +
'only when one of its key tokens IS that letter, tokens split on + and /: "J / L" answers both j and l, "Home" answers\n' +
'neither h nor m, and "Shift + ." answers the full stop. The reader\'s own keys follow the same rule.\n\n' +
'A longer word still searches the sentence, so "home" still finds the Home / End row and "volume" still finds the rows\n' +
'that mention the volume.\n\n' +
'Guard: `tests/round14304-the-sheet-finds-the-key-you-asked-for.browser.cjs`. It was red first on the old matcher\n' +
'("every row shown for \\"m\\" carries that key" failed with the Home / End row), and it is green with the fix.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the finding to docs/lane-notes/queue.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[queue\.md\]\(lane-notes\/queue\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the queue row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) { t = t.replace(m[0], m[0].replace('| ' + m[1] + ' |', '| ' + sections + ' |')); fs.writeFileSync(idx, t); console.log('prep: the queue row now says ' + sections); }
  let t2 = fs.readFileSync(idx, 'utf8');
  const rows = t2.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
  const sum = rows.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
  const tm = t2.match(/The rows above sum to (\d+) sections/);
  if (!tm) throw new Error('the lane-notes index carries no total sentence');
  if (Number(tm[1]) !== sum) { t2 = t2.replace(tm[0], 'The rows above sum to ' + sum + ' sections'); fs.writeFileSync(idx, t2); console.log('prep: the index total now says ' + sum); }
}

const FILES = ['index.html', 'package.json', GUARD, 'docs/lane-notes.md', 'docs/lane-notes/queue.md', 'scripts/prep-14304.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-14304.py', head].concat(FILES), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('patch scripts/patch-14304.py');
