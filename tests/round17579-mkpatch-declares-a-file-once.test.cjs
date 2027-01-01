// Round 17579 (lane w11): a file is declared once, so the commit does not carry it twice.
//
// scripts/mkpatch.py wrote TWO declarations for a file that both removes a line and is carried as its diff: the pair
// branch wrote WHOLEFILE_n, and the hunk branch below wrote HUNKS_n for the same path. The lander turns each declaration
// into an addition, so the commit carried such a file twice - a 1.4 MB index.html went out as 3.7 MB of base64 in a
// 4.9 MB body, and createCommitOnBranch dropped the whole commit without an error line.
//
// This holds the shape: for a tree with one changed big file, every path gets exactly one declaration, the module stays
// small, and the hunk is still the carrier (so the removed lines are still in the module for the audit).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');

const root = __dirname.replace(/\/tests$/, '');
const out = '/tmp/mkpatch-single-declaration-' + process.pid + '.py';
const index = root + '/index.html';
const original = fs.readFileSync(index);

try {
  // A file that both removes and adds a line is the case that broke: the pair branch wrote a whole-file declaration and
  // the hunk branch wrote the diff for the same path.
  const text = original.toString('utf8');
  const marker = '<!-- probe: mkpatch declares a file once -->';
  const lines = text.split('\n');
  // Drop the document's last line and add the marker: the diff removes a line AND adds one, which is the case that broke.
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  lines.pop();
  lines.push(marker, '');
  fs.writeFileSync(index, lines.join('\n'));
  execFileSync('python3', ['scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md', out, 'HEAD',
    'index.html', 'docs/lane-notes.md'], { cwd: root, stdio: 'pipe' });
  const module = fs.readFileSync(out, 'utf8');
  const declared = [...module.matchAll(/^(?:WHOLEFILE|HUNKS|BASEFILE)_\d+ = "([^ ]+) /gm)].map((m) => m[1]);
  const counts = {};
  for (const p of declared) counts[p] = (counts[p] || 0) + 1;
  const whole = [...module.matchAll(/^WHOLEFILE_\d+ = "([^ ]+) /gm)].map((m) => m[1]);
  assert.equal(whole.filter((p) => p === 'index.html').length, 0,
    'the changed big file carries no whole-file body: ' + JSON.stringify(whole));
  assert.equal(counts['index.html'], 2, 'it declares its base hash and its diff, and nothing else (' + JSON.stringify(counts) + ')');
  assert.match(module, /^BASEFILE_\d+ = "index\.html /m, 'the base hash it was cut from is declared');
  const bodies = [...module.matchAll(/^HUNKS_\d+ = "([^ ]+) /gm)].map((m) => m[1]);
  assert.equal(bodies.filter((p) => p === 'index.html').length, 1, 'one diff for it, not two (' + JSON.stringify(bodies) + ')');
  assert.match(module, /^HUNK_\d+ = /m, 'the big file is still carried as its diff');
  assert.match(module, /^HUNKS_\d+ = "index\.html /m, 'and says so in its declaration');
  assert.ok(fs.statSync(out).size < 200 * 1024, 'the module stays small: ' + fs.statSync(out).size + ' bytes');
  console.log('PASS a changed big file is declared once, carried as its diff, and the module stays ' +
    Math.round(fs.statSync(out).size / 1024) + ' KB');
} finally {
  fs.writeFileSync(index, original);
  try { fs.unlinkSync(out); } catch (e) {}
}
