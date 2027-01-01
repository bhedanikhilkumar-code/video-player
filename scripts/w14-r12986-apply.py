#!/usr/bin/env python3
"""Round NUM (w14): round 12986's guard holds the readiness line round 14963 lengthened.

Round 14963 (w19, 2026-12-27) gave the readiness answer a second sentence - "Missing from the copy: <name>." - so the
count sentence no longer ends #offlineCheckMsg. This guard's assertion was anchored to the end of the element's text
(`... use Repair offline app\\.$`), so it has read as red on main since that round, in 15 s, with:

    a missing bundle must read as an incomplete copy: Offline copy incomplete: 10 of 11 app files saved - use Repair
    offline app. Missing from the copy: app-1.08f8b3e5d5.js.

The sentence is true and it is an improvement, so the guard is what moves. It still requires the count sentence this
round is about, and it now also requires the appended sentence to name the bundle this case dropped - which pins what
14963 added instead of loosening the check.
"""
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
TEST = 'tests/round12986-the-repair-control-is-where-the-sentence-names-it.browser.cjs'

A = "    assert.ok(/^Offline copy incomplete: \\d+ of \\d+ app files saved - use Repair offline app\\.$/.test(broken.text), 'a missing bundle must read as an incomplete copy: ' + broken.text);"
N = """    // Round %s (w14): round 14963 (w19) gave this line a second sentence - "Missing from the copy: <name>." - so the
    // count sentence no longer ends the element's text and this anchored assertion read as red on main. The count
    // sentence and the control it names are still required; the appended sentence is required too, and it has to name
    // the bundle this case dropped, so 14963's work is pinned rather than the check loosened.
    const brokenCount = /^Offline copy incomplete: \\d+ of \\d+ app files saved - use Repair offline app\\./.exec(broken.text);
    assert.ok(brokenCount, 'a missing bundle must read as an incomplete copy: ' + broken.text);
    const brokenTail = broken.text.slice(brokenCount ? brokenCount[0].length : 0).trim();
    assert.ok(new RegExp('^Missing from the copy: ' + running.split('/').pop().replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&') + '\\\\.$').test(brokenTail),
      'and the sentence it adds must name the file the copy is missing: ' + JSON.stringify({ text: broken.text, tail: brokenTail, running: running }));""" % NUM


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


if __name__ == '__main__':
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    s = read(TEST)
    if s.count(A) != 1:
        raise SystemExit('round %s: the anchored assertion appears %d times' % (NUM, s.count(A)))
    write(TEST, s.replace(A, N, 1))
    print('round %s: the round 12986 assertion holds the appended sentence' % NUM)
