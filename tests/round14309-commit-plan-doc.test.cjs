// Round 14309 (w11): the multi-commit rules in docs/guard-discipline.md are the ones this repo's lander actually has.
//
// The doc gained section 77 from the five attempts round 14192 lost to the plan/bundle and package.json traps, plus round
// 14230's subjects. A doc that drifts from the tool is worse than no doc, so this guard reads the section and checks that
// the two flags it names still exist in scripts/land.py's own help, and that each rule is still in the text.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const doc = fs.readFileSync(path.join(root, 'docs', 'guard-discipline.md'), 'utf8');
const at = doc.indexOf('## 77. A round that lands as several commits');
assert.ok(at > 0, 'the doc carries the multi-commit rule as its own numbered section');

const section = doc.slice(at, doc.indexOf('\n## ', at + 5) > 0 ? doc.indexOf('\n## ', at + 5) : doc.length);
const rules = [
  ['the plan comes from the landing\'s own prep run', /same prep run whose tree is committed/],
  ['package.json stays out of the patch', /package\.json does not belong in the patch/],
  ['--no-prep writes no version', /--no-prep.{0,40}skips the version write/],
  ['the subjects are the record', /commit subjects are the record/],
  ['a conflict starts over', /When it conflicts, start over/]
];
for (const [what, re] of rules) assert.match(section, re, 'the section still says ' + what);

// the flags the section names are the lander's own
const help = execFileSync('python3', ['scripts/land.py', '--help'], { cwd: root, encoding: 'utf8' });
assert.match(help, /--commits\s+\S+/, 'land.py still offers --commits');
assert.match(help, /--no-prep/, 'land.py still offers --no-prep');

// and the sentence that makes the trap a trap: the lander declares the file itself
assert.match(help, /--fix-version/, 'land.py still offers --fix-version, which is what writes the version the round cannot');

console.log('PASS the multi-commit rules are in the doc and the flags they name are the lander\'s');
