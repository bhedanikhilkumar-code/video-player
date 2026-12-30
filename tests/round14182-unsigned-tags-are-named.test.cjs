#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 14182 (w4), tooling: the release trail names the tags that were cut unsigned, with the reason, and the rule for the next one.
//
// main's find: v83.1 (14138) and v83.9 (14172) are annotated tags that are unsigned, because the box they were cut on has no signing
// key. Nothing in the tree said so, so the release trail read as if every tag had been signed. This guard reads the section that
// says it and checks it against the tags that are actually on origin: every version the section lists is a real version tag, and
// the section states the reason and the rule that the next version is cut signed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const DOC = path.join(ROOT, 'docs', 'lane-notes', 'launching.md');
const text = fs.readFileSync(DOC, 'utf8');

// A. The section exists and names the two tags with the reason, in the reason's own words.
const section = (text.split(/^#+ /m).find((s) => /cut unsigned/i.test(s) && /v83\./.test(s)) || '');
assert.ok(section, 'docs/lane-notes/launching.md names no unsigned tag with its reason');
for (const tag of ['v83.1', 'v83.9']) {
  assert.match(section, new RegExp(tag.replace('.', '\\.')), 'the section does not name ' + tag);
}
assert.match(section, /no signing key/i, 'the section does not say why the tags are unsigned');
// B. The rule for the next version, so the list is a record and not a permission.
assert.match(section, /signed/i, 'the section does not say that the next version is cut signed');
// C. Every version the section lists is a real tag on origin - a list of tags that do not exist is a story, not a record.
const listed = Array.from(new Set((section.match(/v\d+\.\d+/g) || [])));
assert.ok(listed.length >= 2, 'the section lists fewer than two versions: ' + JSON.stringify(listed));
let tags = new Set();
try {
  const out = execSync('git ls-remote --tags origin', { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
  tags = new Set(out.split('\n').map((l) => (l.split('refs/tags/')[1] || '').replace('^{}', '').trim()).filter(Boolean));
} catch (e) {
  console.error('the guard could not read the tags on origin: ' + String(e.message || e).slice(0, 200));
  process.exit(1);
}
const absent = listed.filter((t) => !tags.has(t));
assert.deepEqual(absent, [], 'the section names versions that are not tags on origin: ' + JSON.stringify(absent));

// D. The flag's help names a file, not a JSON string: the metavar said JSON and a lane read it as "pass the JSON itself".
const help = execSync('python3 scripts/land.py --help', { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
assert.match(help, /--commits PLAN_FILE/, 'the help still labels --commits as JSON, which reads as "pass the JSON text": ' +
  (help.split('\n').filter((l) => l.includes('--commits')).join(' | ') || 'no line names --commits'));

console.log('PASS the release trail names v83.1 and v83.9 as cut unsigned, and says why');
console.log('PASS --commits names a plan FILE in its help, so a lane cannot read it as JSON text');
console.log('PASS the section states that the next version is cut signed');
console.log('PASS every version the section lists is a tag that exists on origin (' + listed.join(', ') + ')');
