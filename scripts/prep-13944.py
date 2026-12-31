import base64, hashlib, os, subprocess, sys
GUARD = r'''// Round ROUND (w22): every button in the page says what it is.
//
// The page carries 736 <button> elements and 20 of them declared no type. Outside a form that costs nothing today, which is
// why nothing caught it; the cost is the day one of them is wrapped in a form, when a control that was a plain button
// becomes a submit button and the page reloads under the person using it. The fix is the declaration, not a behaviour change.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

test('every <button> in index.html declares its type', () => {
  const missing = [];
  const re = /<button\b[^>]*>/g;
  let m;
  while ((m = re.exec(SRC))) {
    if (!/\stype\s*=/.test(m[0])) missing.push(m[0].slice(0, 80));
  }
  assert.deepEqual(missing, [], 'buttons with no type (a future form makes these submit): ' + missing.join(' | '));
});

test('the page still carries the buttons it had', () => {
  const buttons = (SRC.match(/<button\b/g) || []).length;
  assert.ok(buttons > 700, 'the page has its buttons: ' + buttons);
});
'''
NOTE = r'''
## Every button says what it is

Round ROUND (w22), the same round that proves the module format at app scale. The page carried 736 `<button>` elements and
20 of them declared no `type`. Outside a form that costs nothing, which is why no sweep had found it; the cost arrives the
day one is wrapped in a form, when a control that was a plain button becomes a submit button and the page reloads under the
person using it. The fix is one attribute each and no behaviour change, and the guard counts the attribute rather than the
buttons: `tests/roundROUND-every-button-says-what-it-is.test.cjs` fails on the base with the 20 tags it names and passes on
the tree.

The round is also the module format's own proof: `scripts/mkpatch.py` writes a file of 4 KB or more as its diff rather than
as a copy of itself, and this round's module carries `index.html` that way - a 1.2 MB page as a hunk of a few hundred bytes.
The gate reads the same declarations it always read, so nothing about the landing path changed to make it work.

A lane that lands here needs playwright: `scripts/land.py` runs the round's `--test` files, and it stops with "playwright is
not loadable" without one. It is not in the repo. `/tmp/pw/node_modules` is where this box put it (`npm i playwright acorn`,
about 25 seconds) and `/tmp` does not survive a restart, so a new box installs it again and passes
`VP_NODE_PATH=/tmp/pw/node_modules NODE_PATH=/tmp/pw/node_modules` on the landing.
'''
N = os.environ.get('VP_NUM') or '13944'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
PATCH = 'scripts/patch-%s.py' % N
GUARD_PATH = 'tests/round%s-every-button-says-what-it-is.test.cjs' % N
PREP = 'scripts/prep-%s.py' % N
LAND = 'scripts/land-%s.sh' % N

def sh(*a):
    return subprocess.run(a, capture_output=True, text=True)

# The tree moves to the tip the landing is actually on. land.py writes this round's ledger row before the prep and rewrites
# it after a reset (docs/landing-recipe.md, "5. Two calls, not one"), so the reset is unconditional here: a prep that keeps
# its own base cannot be re-applied onto a moved one, which is what a conflicting pull request needs.
sh('git', 'fetch', '-q', 'origin', 'main')
sh('git', 'reset', '--hard', '-q', 'origin/main')
for stale in (GUARD_PATH, PATCH):
    if os.path.exists(stale):
        os.remove(stale)

src = open('index.html', encoding='utf-8').read()
fixed, n = __import__('re').subn(r'<button(?![^>]*\stype\s*=)([^>]*)>', r'<button type="button"\1>', src)
if n == 0 and 'HUNK' not in ' '.join(sys.argv):
    if ('type="button"' in src):
        print('prep: index.html already carries the declaration')
open('index.html', 'w', encoding='utf-8', newline='\n').write(fixed)
print('prep: declared the type on %d button(s)' % n)

open(GUARD_PATH, 'w', encoding='utf-8', newline='\n').write(GUARD.replace('ROUND', N))
note = open('docs/lane-notes/w22.md', encoding='utf-8').read()
if 'Every button says what it is' not in note:
    open('docs/lane-notes/w22.md', 'w', encoding='utf-8', newline='\n').write(note.rstrip('\n') + '\n' + NOTE.replace('ROUND', N))
index = open('docs/lane-notes.md', encoding='utf-8').read()
if 'w22.md) | 1 |' in index:
    index = index.replace('w22.md) | 1 |', 'w22.md) | 2 |')
    m = __import__('re').search(r'sum to (\d+) sections', index)
    index = index[:m.start(1)] + str(int(m.group(1)) + 1) + index[m.end(1):]
    open('docs/lane-notes.md', 'w', encoding='utf-8', newline='\n').write(index)
    print('prep: index row to 2 sections, total +1')

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = ['index.html', GUARD_PATH, 'docs/lane-notes/w22.md', 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr); sys.exit(1)
led = sh('git', 'show', 'HEAD:rounds/NUMBERS.md').stdout
open(PATCH, 'a', encoding='utf-8').write('BASEFILE_%d = "rounds/NUMBERS.md %s"\n' % (len(files), hashlib.sha256(led.encode()).hexdigest()))
print('base ' + base)
print('patch ' + PATCH)
print('files ' + ' '.join(files + ['rounds/NUMBERS.md', PATCH]))
