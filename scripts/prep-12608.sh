#!/bin/sh
# Round 12608 (w21) prep: write the lane note and its guard, then regenerate the patch module against the tree this runs
# on - which is the tree round 12607 left, so the module declares the base hash of every file the pair touches and the
# gate can authorise the lines the fix removes.
set -eu
cat > docs/lane-notes/w21.md <<'NOTEEOF'
# w21: the landing tool's own rounds

## A stack's clean check refused work no commit can carry (round 12607)

`--stack` was unusable for every lane that could pass the gate. The clean-tree check read `git status --porcelain` and
called every line dirt, so a tree carrying an untracked `node_modules/` was refused:

    ABORT: a stack must start from the base and this tree is not clean: ?? node_modules/

The refusal was circular and fleet-wide: the gate reads `acorn` out of `node_modules`, so any tree able to pass the gate
has one, and the stack refused exactly those trees. A lane in a linked worktree could not work around it either, because
a worktree's `.git` is a file and `.git/info/exclude` is not writable from inside it.

What changed: `stack_dirt()` counts a line as dirt only when a commit could carry it. An untracked path git itself
ignores is left to the ignore rules (`git check-ignore`, asked of the tree rather than re-derived), and `node_modules`
is named in `UNTRACKED_NEVER_A_ROUND`. Everything else still refuses the stack:

| tree | before | after |
| --- | --- | --- |
| clean except `?? node_modules/` | refused | accepted |
| ` M scripts/land.py` | refused | refused |
| `?? probe.txt`, no rule covers it | refused | refused |
| `?? dist/bundle.js`, `.gitignore` has `dist/` | refused | accepted |

Measured on a fresh clone of main at 6697838f with `node_modules` installed and nothing else changed: the stack attempt
printed the refusal above; with the fixed `land.py` in the same tree the same command no longer named `node_modules`,
and refused only for the tracked edit that was in that tree by then. The guard is
`tests/round12607-a-stack-ignores-an-untracked-node-modules.test.cjs`, which runs the rule against a real
`git check-ignore` on a throwaway repository, both ways: node_modules and an ignored path are not dirt, a tracked change
and an untracked file no rule covers still are.

What a lane should do: a stack still starts from the base, so commit nothing and reset to the tip before landing one, and
let each round's `--prep` apply its own change. `node_modules` no longer has to be moved out of the way first.

NOTEEOF
cat > tests/round12608-the-stack-rule-is-written-where-a-lane-reads-it.test.cjs <<'TESTBEOF'
// Round 12608 (w21), tooling: the stack rule is written where a lane reads it, and the note and the code agree.
//
// Round 12607 changed what a stack's clean check counts as dirt. A rule that lives only inside a function is a rule the
// next lane learns by being refused at 3am, so the note is docs/lane-notes/w21.md - and a note that still promises an
// exemption the code has dropped is worse than no note, because it is believed. This keeps the two saying one thing:
// every directory the code refuses to call dirt is named in the note, and the refusal a lane actually reads names it
// too, so the sentence at the refusal and the page a lane opens agree.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const note = fs.readFileSync(path.join(root, 'docs', 'lane-notes', 'w21.md'), 'utf8');
const land = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

let bad = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { bad++; console.log('FAIL ' + name + ' :: ' + e.message); } };

const constant = land.match(/^UNTRACKED_NEVER_A_ROUND\s*=\s*\(([^)]*)\)/m);
const named = constant ? (constant[1].match(/'([^']+)'/g) || []).map((s) => s.slice(1, -1)) : [];
const at = land.indexOf('a stack must start from the base and this tree is not clean');
const refusal = at < 0 ? '' : land.slice(at, at + 900);

check('the code names the directories it will not call dirt, and names node_modules', () => {
  assert.ok(constant, 'scripts/land.py has no UNTRACKED_NEVER_A_ROUND');
  assert.ok(named.includes('node_modules'), 'the constant does not name node_modules: ' + JSON.stringify(named));
});

check('the note names every directory the code exempts', () => {
  for (const dir of named) assert.ok(note.includes(dir), 'the note does not name ' + dir + ', which the code exempts');
});

check('the note names the rule the code applies, by its own name', () => {
  assert.match(note, /UNTRACKED_NEVER_A_ROUND/, 'the note does not name the constant a lane can grep for');
  assert.match(note, /git check-ignore/, 'the note does not say how the ignore rules are read');
  assert.match(note, /## .*12607/, 'the note has no section for the round that made the rule');
});

check('the refusal a lane reads names what is not counted, so the sentence stands on its own', () => {
  assert.ok(refusal.length > 200, 'the stack refusal was not found in scripts/land.py');
  assert.match(refusal, /node_modules/, 'the refusal does not name node_modules: ' + refusal.slice(0, 120));
  assert.match(refusal, /git itself ignores/, 'the refusal does not say that ignored paths are left to the ignore rules');
});

check('the note is a lane note, not a second copy of the code', () => {
  assert.ok(note.split('\n').length < 60, 'the note has grown into a page nobody reads: ' + note.split('\n').length + ' lines');
});

if (bad) { console.log(bad + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');


TESTBEOF
cp "$0" scripts/prep-12608.sh
UNION="scripts/land.py tests/round12607-a-stack-ignores-an-untracked-node-modules.test.cjs scripts/prep-12607.sh docs/lane-notes/w21.md tests/round12608-the-stack-rule-is-written-where-a-lane-reads-it.test.cjs scripts/prep-12608.sh rounds/NUMBERS.md"
python3 scripts/mkpatch.py scripts/patch-12608.py "$(git rev-parse HEAD)" $UNION > /dev/null
printf 'base %s\n' "$(git rev-parse HEAD)"
printf 'files %s\n' "$UNION scripts/patch-12608.py"
printf 'delete\n'
printf 'patch %s\n' scripts/patch-12608.py
