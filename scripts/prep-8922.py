#!/usr/bin/env python3
"""Re-apply round 8922's section-body ring rule onto whatever base the lock holds.

A replay, not a copy: one substitution inserted after the global `:focus-visible` rule, idempotent - a second run on the
same base prints the same plan and changes nothing. It prints the prep contract (base, files, delete) so a landing that
re-applies this round knows which files to commit.

Why the rule exists: measured with the census sampler, #dlUrl showed one of four ring edges while its computed style was
`focused: true, outline: solid 3px rgb(58,138,119) off 1px` - the section body's `overflow: hidden` is as wide as the
control, so a ring drawn outside the box is cut off. Inside a section body the ring is drawn inside the control's edge.
"""
import subprocess
import sys

ANCHOR = "  :focus-visible { outline: 3px solid var(--teal); outline-offset: 2px; }\n"
BLOCK = """  /* Round 8922 (worker 4): measured with the census sampler, #dlUrl showed one of four ring edges - top 0.00, left 0.00,
     right 0.00, bottom 0.25 - with a computed `outline: solid 3px ... off 1px`. The ring was painted and then clipped by
     the section body (`.sec-body-in { overflow: hidden }`), which is exactly as wide as these controls (324 px), so a ring
     drawn outside the box is cut off on every side that reaches the body's edge. Inside a section body the ring is drawn
     INSIDE the control's own edge, the same rule round 8349 applied to the finder flash, where no ancestor clip can reach. */
  html .sec-body-in :focus-visible { outline-offset: -4px; }
  /* Round 8922: measured, a .btn inside .actions in a section body still lost its left edge at -4px, because that control
     sits flush against the body's clipped edge. Two pixels further in puts the whole ring inside its own box. */
  html .sec-body-in .actions .btn:focus-visible { outline-offset: -6px; }
"""


def main():
    path = 'index.html'
    with open(path, encoding='utf8') as fh:
        text = fh.read()
    if 'html .sec-body-in :focus-visible { outline-offset: -4px; }' in text:
        print('prep8922: the section-body ring rule is already applied, nothing to change')
    else:
        if ANCHOR not in text:
            print('prep8922: the global :focus-visible rule this inserts after is not in index.html, so the base has '
                  'moved under it. Nothing was written.', file=sys.stderr)
            return 2
        text = text.replace(ANCHOR, ANCHOR + BLOCK, 1)
        with open(path, 'w', encoding='utf8') as fh:
            fh.write(text)
        print('prep8922: inserted the section-body ring rule after the global :focus-visible rule')
    head = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    # Round 8922: the patch module declares each touched file's base hash, so a re-applied round needs it regenerated
    # against the base it was just applied to - otherwise the gate reads a module written for the old tree and refuses.
    files = ['index.html', 'scripts/prep-8922.py',
             'tests/round8922-a-ring-inside-a-clipped-section-body-paints-inside-the-control.browser.cjs',
             'tests/round8922-the-section-body-ring-rule-is-in-the-page.test.cjs']
    module = '/tmp/pRing.py'
    regen = subprocess.run(['python3', 'scripts/mkpatch.py', module, head] + files, capture_output=True, text=True)
    if regen.returncode != 0:
        print('prep8922: could not regenerate the patch module: %s' % (regen.stderr or regen.stdout).strip()[:300],
              file=sys.stderr)
        return 2
    print('base %s' % head)
    print('files %s' % ' '.join(files))
    print('delete')
    print('patch %s' % module)
    return 0


if __name__ == '__main__':
    sys.exit(main())
