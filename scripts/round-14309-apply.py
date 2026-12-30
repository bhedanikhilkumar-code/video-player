#!/usr/bin/env python3
# 14309 (w11): the guard-discipline doc names the three traps a multi-commit round hits, with the measurements behind them.
# Everything here was paid for today: round 14192 (three commits, plan and bundle) and round 14230 (subjects), plus the
# package.json trap that cost five attempts. The doc carries the working shape, and the guard pins it to land.py's real flags.
import os, sys

NUM = os.path.basename(__file__).split('-')[1]
GUARD = 'tests/round' + NUM + '-commit-plan-doc.test.cjs'
DOC = 'docs/guard-discipline.md'

ANCHOR = '''**When a guard goes red on main, first ask whether the app got better.**'''
SECTION = '''

## 77. A round that lands as several commits: the plan comes from the landing's own prep run

`--commits <plan file>` builds one commit per entry under one gate, one sample and one merge, and it is only safe when the
plan names exactly what the landing commits. Three traps, each measured on 2026-12-25:

**The plan must be built from the same prep run whose tree is committed.** The landing runs its own prep after it has read the
plan, and a prep that relinks a bundle gives the file a new content hash. Round 14192's first plan named `app-1.1e7f31acd6.js`
while the landing's own prep had just written `app-1.e140...`; the landing refused it - "commit 1 of the plan names
app-1.<hash>.js, which is not in this landing's file list, so the gate never saw it" - and the same round lost four attempts
to that shape before it landed with one prep run by hand, a plan built from that run's output, and `--no-prep`.

**package.json does not belong in the patch of a round that waits on a moving main.** A whole-file copy is a claim that nobody
else changed the file, and on a main where other lanes bump the version every few minutes that claim is false within the same
minute: the landing aborted with "the copy it carries drops a line no patch script accounts for: '  "version": "84.5.0",'" at
84.5.0, then again at 84.6.0 and 84.7.0. The lander declares package.json itself when it writes the version, and the gate then
authorises it; leave the file out of the patch and out of `--files`.

**`--no-prep` skips the version write, so the merge carries its base version and nothing is tagged.** The lander says so
("this landing does not declare package.json, so the merge carries its base version ... a real round should write the
version"). A round that must tag therefore needs the version in the patch with base == prep base and no re-apply; a round that
only has to be right lands without a tag, and the report says which it was.

**The commit subjects are the record.** A plan builder that carries the previous round's sentences puts the wrong history on
a green merge: round 14230 shipped three commits whose subjects describe round 14192's change. Read the subjects back from
`commits/<sha>` before reporting, and take them from a file per round rather than from a template.

**When it conflicts, start over.** With `--no-prep` there is no re-apply, so a main that moved after the gate is a fresh prep
and a fresh plan, not a retry inside the landing. Two landings from one lane stay at least ten minutes apart, and every
landing holds its claim ref from the moment the number is printed.
'''
GUARD_SRC = '''// Round %s (w11): the multi-commit rules in docs/guard-discipline.md are the ones this repo's lander actually has.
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

const section = doc.slice(at, doc.indexOf('\\n## ', at + 5) > 0 ? doc.indexOf('\\n## ', at + 5) : doc.length);
const rules = [
  ['the plan comes from the landing\\'s own prep run', /same prep run whose tree is committed/],
  ['package.json stays out of the patch', /package\\.json does not belong in the patch/],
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

console.log('PASS the multi-commit rules are in the doc and the flags they name are the lander\\'s');
''' % NUM


def main():
    open(GUARD, 'w', encoding='utf8').write(GUARD_SRC)
    print('apply: wrote ' + GUARD)
    src = open(DOC, encoding='utf8').read()
    if '## 77. A round that lands as several commits' in src:
        print('apply: the doc already carries section 77')
        return 0
    if src.count(ANCHOR) != 1:
        print('apply: REFUSED - the doc does not carry the anchor exactly once')
        return 3
    if '\n## 77.' in src:
        print('apply: REFUSED - section 77 is taken by something else')
        return 3
    open(DOC, 'w', encoding='utf8').write(src.rstrip('\n') + '\n' + SECTION)
    print('apply: docs/guard-discipline.md gained section 77')
    return 0


if __name__ == '__main__':
    sys.exit(main())
