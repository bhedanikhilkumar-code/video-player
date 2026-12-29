#!/usr/bin/env python3
"""Round 12765 (w3-storage): two guards that pinned a shape and a slice now ask the property.

Both were red on main, and neither was a lost guard - each was a guard that could only be right once:

  round7428   counted `if (ok !== false) toast(T("Moment saved")` and wanted exactly three. The player chip's moment
              writer was rewritten to the early-return shape a later round preferred (pop the row, then return), which
              guards the sentence more strongly than the count ever did - and the count went to two. So the test said a
              guard had been lost when the guard had got better, and the next real loss would have hidden behind it.
  round9839   evals a slice of the page to drive the real channel store. A later round put the kept-row check in a
              helper (chKept11005) that lives outside that slice, so the slice threw ReferenceError before asserting
              anything - the guard had been dead since then, not red.

Each now asks the question it was really asking: every "Moment saved" toast sits behind its write's verdict (either
inline or behind an early return), and the channel-captions slice loads the real kept-row helper instead of missing it.

Measured on a clean tree at origin/main before this round: round7428 red on the count (2 where it wanted 3) and round9839
red with ReferenceError: chKept11005 is not defined. round12438 read red in this worktree too and is NOT part of this
round: a stray app-1 bundle left by an earlier landing made every bundle-scanning count read double, and with the stray
removed that guard passes on main untouched.

Idempotent: every edit checks for the fact it adds.
"""
import sys

EDITS = 0


def read(p):
    with open(p, encoding='utf-8') as fh:
        return fh.read()


def write(p, t):
    with open(p, 'w', encoding='utf-8') as fh:
        fh.write(t)


def replace_once(path, old, new, what):
    global EDITS
    text = read(path)
    if new in text:
        print('apply: %s already applied in %s' % (what, path))
        return
    if text.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d) in %s' % (what, text.count(old), path))
    write(path, text.replace(old, new, 1))
    EDITS += 1
    print('apply: %s in %s' % (what, path))


# 1. round7428: the property, not the count.
replace_once(
    'tests/round7428-loop-to-moment-refused-save.test.cjs',
    '''// the three moment writers round 7427 fixed stay guarded
const guarded = html.match(/if \\(\\w+ !== false\\) toast\\(T\\("Moment saved"\\)/g) || [];
assert.equal(guarded.length, 3, 'the player chip, Auto-save moments and the mini bookmark chip stay guarded, saw ' + guarded.length);
assert.match(html, /if \\(\\w+ !== false\\) toast\\(T\\("Moment saved"\\) \\+ " \\\\u00b7 " \\+ fmt\\(t\\)\\)/, 'the mini bookmark chip stays guarded');''',
    '''// Round 12765 (w3-storage): the three writers round 7427 fixed stay guarded - asked as a property, not a count.
// A count of one shape went red when the player chip's writer moved to the early-return form, which guards the
// sentence more strongly than the shape it replaced (it drops the row it pushed and returns before the toast). So
// every site that says "Moment saved" is checked for a verdict on the write, in either of the two shapes:
//   if (ok !== false) toast(...)          - inline, on the same statement
//   if (ok === false) { ...; return; }    - an early return above the toast, in the same handler
const savedSites = [...html.matchAll(/toast\\(T\\("Moment saved"\\)/g)].map((m) => m.index);
assert.ok(savedSites.length >= 3, 'the moment writers are still on the page, saw ' + savedSites.length);
savedSites.forEach((at) => {
  const before = html.slice(Math.max(0, at - 500), at);
  const inline = /if \\(\\w+ !== false\\)\\s*$/.test(before.slice(-40));
  const early = /if \\(\\w+ === false\\) \\{[\\s\\S]{0,400}?return;\\s*\\}\\s*[\\s\\S]{0,200}$/.test(before);
  assert.ok(inline || early, 'every "Moment saved" toast waits for its write, and this one does not: ' +
    html.slice(Math.max(0, at - 120), at + 60).replace(/\\s+/g, ' '));
});
assert.match(html, /if \\(\\w+ !== false\\) toast\\(T\\("Moment saved"\\) \\+ " \\\\u00b7 " \\+ fmt\\(t\\)\\)/, 'the mini bookmark chip stays guarded');''',
    'round7428 asks the property instead of counting one shape',
)

# 2. round9839: load the real kept-row helper into the slice's context.
replace_once(
    'tests/round9839-a-full-channel-store-names-what-it-dropped.test.cjs',
    '''vm.runInContext(mergeSrc, ctx);
assert.equal(typeof ctx.vpMergeSave467, 'function', 'the real merge helper is in the context');''',
    '''vm.runInContext(mergeSrc, ctx);
assert.equal(typeof ctx.vpMergeSave467, 'function', 'the real merge helper is in the context');
// Round 12765 (w3-storage): round 11005 moved the kept-row check into a helper that lives outside the slice this test
// evals, so the slice threw ReferenceError before it asserted anything - the guard had been dead since then, which
// reads exactly like a red and is worse. The real helper is loaded into the context, brace matched, the same way the
// merge helper above is: a stub would pass whatever the app did.
const ks = html.indexOf('function chKept11005(');
assert.ok(ks > 0, 'the kept-row guard helper is where this test expects it');
let kd = 0, k = html.indexOf('{', ks);
for (; k < html.length; k++) { if (html[k] === '{') kd++; else if (html[k] === '}') { kd--; if (!kd) break; } }
vm.runInContext(html.slice(ks, k + 1), ctx);
assert.equal(typeof ctx.chKept11005, 'function', 'the real kept-row helper is in the context');''',
    'round9839 loads the real kept-row helper into its context',
)

print('apply: %d edit(s) made' % EDITS)
