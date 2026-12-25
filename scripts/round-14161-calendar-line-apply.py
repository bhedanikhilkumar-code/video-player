#!/usr/bin/env python3
"""Round 14161 (w9-notes): the calendar plan line says there is nothing to schedule, in the Save button's own words.

With the queue empty the calendar card read "0 videos - Blocks out 1 hr 0 min - length not known, one hour is used": it
counted a list with nothing in it and promised an hour's block, and the Save button then refused with "Nothing in that
list to schedule." The line and the refusal now say the same sentence, which already carries its Hindi and Gujarati rows.
"""
import hashlib
import io
import os
import re

N = '14161'
GUARD = 'tests/round14161-the-calendar-line-says-there-is-nothing-to-schedule.browser.cjs'

A = ('      var p = plan(), h = Math.floor(p.mins / 60), m = p.mins % 60;\n'
     '      info.textContent = (p.list.length === 1')
B = ('      var p = plan(), h = Math.floor(p.mins / 60), m = p.mins % 60;\n'
     '      // Round 14161 (w9-notes): an empty list promised "0 videos - Blocks out 1 hr 0 min" and the Save button then\n'
     '      // refused with "Nothing in that list to schedule." The line says what the button does, in the same words.\n'
     '      if (!p.list.length) { info.textContent = T("Nothing in that list to schedule."); return; }\n'
     '      info.textContent = (p.list.length === 1')

LANE = """
## Round 14161 (w9): the calendar plan line says there is nothing to schedule

The calendar card's plan line counted the list it would save: with the queue empty it read
`0 videos - Blocks out 1 hr 0 min - length not known, one hour is used`. Nothing was scheduled - the Save button refuses an
empty list with "Nothing in that list to schedule." - so the line promised an hour's block for a list it had already
decided not to save, and "0 videos" is not how this app says zero anywhere else ("No videos in this list", "Nothing in
Watch later yet").

The line now says the button's own sentence, which already carries its Hindi and Gujarati rows, on both sources (Queue and
Watch later). Guard: `tests/round14161-the-calendar-line-says-there-is-nothing-to-schedule.browser.cjs` drives the line on
an empty queue, the line on an empty Watch later, and the button's refusal on its own page, and asserts all three are the
same words.
"""

COVERAGE = """
## Round 14161 (w9): the calendar plan line says there is nothing to schedule

`#calInfo` counted an empty list (`0 videos - Blocks out 1 hr 0 min - ...`) while the Save button refused the same list
with "Nothing in that list to schedule." The line now shows that sentence on both sources, and the guard asserts the line
and the refusal are the same words.
"""


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundles():
    final = {}
    for f in sorted([p for p in os.listdir('.') if re.match(r'app-\d+\.[0-9a-f]+\.js$', p)]):
        s = open(f, 'rb').read().decode('utf-8')
        if s.count(A) != 1:
            continue
        s = s.replace(A, B)
        nb = s.encode('utf-8')
        name = f.split('.')[0] + '.' + hashlib.sha1(nb).hexdigest()[:10] + '.js'
        open(name, 'wb').write(nb)
        if name != f:
            os.remove(f)
        final[f] = name
        break
    else:
        raise SystemExit('round %s: no bundle carries the calendar plan anchor' % N)
    html = read('index.html')
    for old, new in final.items():
        if old in html:
            if html.count('src="%s"' % old) != 1:
                raise SystemExit('round %s: index.html names %s %d times' % (N, old, html.count('src="%s"' % old)))
            html = html.replace('src="%s"' % old, 'src="%s"' % new)
    write('index.html', html)
    out = []
    for line in read('scripts/bundles.manifest').splitlines():
        if not line.strip():
            continue
        parts = line.split()
        if parts and not os.path.exists(parts[0]):
            prefix = parts[0].split('.')[0]
            here = [p for p in os.listdir('.') if re.match(re.escape(prefix) + r'\.[0-9a-f]+\.js$', p)]
            if len(here) == 1:
                n = here[0]
                out.append('%s %s' % (n, n.split('.')[1]))
                continue
        out.append(line)
    write('scripts/bundles.manifest', '\n'.join(out) + '\n')
    return final


if __name__ == '__main__':
    final = patch_bundles()
    lane = read('docs/lane-notes/moments-notes-lyrics.md')
    if '## Round %s (w9)' % N not in lane:
        write('docs/lane-notes/moments-notes-lyrics.md', lane + ('' if lane.endswith('\n') else '\n') + LANE)
    cov = read('docs/lane-notes/coverage.md')
    if '## Round %s (w9)' % N not in cov:
        write('docs/lane-notes/coverage.md', cov + ('' if cov.endswith('\n') else '\n') + COVERAGE)
    idx = read('docs/lane-notes.md')
    for name in ('coverage.md', 'moments-notes-lyrics.md'):
        n = len(re.findall(r'^## ', read('docs/lane-notes/%s' % name), re.M))
        pat = r'(\| \[%s\]\(lane-notes/%s\) \| )\d+( \|)' % (re.escape(name), re.escape(name))
        if not re.search(pat, idx):
            raise SystemExit('round %s: no index row for %s' % (N, name))
        idx = re.sub(pat, lambda m: m.group(1) + str(n) + m.group(2), idx, count=1)
    total = sum(int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', idx, re.M))
    idx = re.sub(r'The rows above sum to \d+ sections', 'The rows above sum to %d sections' % total, idx, count=1)
    write('docs/lane-notes.md', idx)
    nums = read('rounds/NUMBERS.md')
    row = '| %s | w9-notes | 2026-12-25 | Round %s (w9): the calendar plan line says there is nothing to schedule |' % (N, N)
    if '| %s |' % N not in nums:
        write('rounds/NUMBERS.md', nums + ('' if nums.endswith('\n') else '\n') + row + '\n')
    print('applied round %s: %s, index total %d' % (N, ', '.join('%s -> %s' % (o, n) for o, n in final.items()), total))
