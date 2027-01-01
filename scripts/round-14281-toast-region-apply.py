#!/usr/bin/env python3
"""Round 14281 (w9-notes): a note set aside for an answer comes back, and the guard reads the toast's live region where it lives.

Two things were measured false on the base.

tests/round10045-a-key-press-confirmation-preempts-a-passive-note.browser.cjs read aria-live/role off #vpToast, and round
14030 (w16) moved the region into a span inside the toast, so the guard measured "null/null" and failed - the app is right
and the guard was stale.

Behind that stale assertion sat a real defect: the set-aside path held the toast's live nodes, and a later paint writes its
words into the same span, so by the time the restore ran the held note's words were the next note's. Measured with the
guard's live-region assertion repaired: the answer took the line in 657 ms, two badge notes followed, and "A passive note
that is holding the line." was never read again - the restore requeued "Badge unlocked: First watch" instead. The words are
captured at set-aside time now and put back at the front of the queue.
"""
import hashlib
import io
import os
import re

N = '14281'
GUARD = 'tests/round10045-a-key-press-confirmation-preempts-a-passive-note.browser.cjs'

OLD_HEAD = "// Round 10045: a confirmation the person just asked for waits behind a badge note."
NEW_HEAD = OLD_HEAD + """
//
// Round 14281 (w9): round 14030 moved the note's live region off #vpToast into a span inside it, so a button's label stops
// being read as part of the answer. This guard still read aria-live/role off the host, measured "null/null" and failed -
// the app is right and the guard was stale. It reads the region from the span now, and it asserts the two things 14030 is
// for: the host is not a region any more, and no button sits inside the region."""

OLD_READ = """    const t = document.getElementById('vpToast');
    return { text: (t.textContent || '').replace(/\\s+/g, ' ').trim(), live: t.getAttribute('aria-live') + '/' + t.getAttribute('role') };"""
NEW_READ = """    const t = document.getElementById('vpToast');
    // the region is the span inside the toast (round 14030), not the host
    const region = t && t.querySelector('.vp-toast-text3391');
    return {
      text: (t.textContent || '').replace(/\\s+/g, ' ').trim(),
      live: region ? (region.getAttribute('aria-live') + '/' + region.getAttribute('role')) : 'no region span',
      hostLive: t.getAttribute('aria-live') + '/' + t.getAttribute('role'),
      buttonsInRegion: region ? region.querySelectorAll('button').length : -1
    };"""

OLD_ASSERT = """  assert.equal(held.live, 'polite/status', 'and the line it holds is a live region: ' + JSON.stringify(held));"""
NEW_ASSERT = OLD_ASSERT + """
  assert.equal(held.hostLive, 'null/null', 'the host is not the region any more, so a button is not read as part of the answer: ' + JSON.stringify(held));
  assert.equal(held.buttonsInRegion, 0, 'and no button sits inside the region: ' + JSON.stringify(held));"""

BUNDLE_EDITS = [
    ('        var held9062 = Array.prototype.slice.call(toastEl.childNodes);',
     '        var held9062 = Array.prototype.slice.call(toastEl.childNodes);\n'
     '        // Round 14281 (w9-notes): the set-aside held the toast\'s live nodes, and a later paint writes its words into the same\n'
     '        // span - so by the time the restore ran, the held note\'s words were the next note\'s. Measured: "A passive note that is\n'
     '        // holding the line." was never read again. The words are captured here, before anything paints over them.\n'
     '        var heldTxt9062 = "";\n'
     '        for (var hi9062 = 0; hi9062 < held9062.length; hi9062++) heldTxt9062 += (held9062[hi9062].textContent || "");\n'
     '        heldTxt9062 = heldTxt9062.replace(/\\s+/g, " ").trim();'),
    ('        if (!requeue8725) setTimeout(function () { toastRestore9062(held9062); }, heldMs9062);',
     '        if (!requeue8725) setTimeout(function () { toastRestore9062(held9062, heldTxt9062); }, heldMs9062);'),
    ('function toastRestore9062(nodes) {',
     'function toastRestore9062(nodes, words9062) {'),
    ('      var cutTxt8725 = "";\n      for (var ci = 0; ci < nodes.length; ci++) cutTxt8725 += (nodes[ci].textContent || "");\n      cutTxt8725 = cutTxt8725.replace(/\\s+/g, " ").trim();',
     '      // Round 14281 (w9-notes): the words captured when the note was set aside, not whatever the nodes say now.\n'
     '      var cutTxt8725 = typeof words9062 === "string" ? words9062 : "";\n'
     '      if (!cutTxt8725) for (var ci = 0; ci < nodes.length; ci++) cutTxt8725 += (nodes[ci].textContent || "");\n'
     '      cutTxt8725 = cutTxt8725.replace(/\\s+/g, " ").trim();'),
    ('        toastQueue9263.push({ msg: cutTxt8725, ms: 2600, keep: false, kind: "" });',
     '        // Round 14281 (w9-notes): the front of the queue, not the back. The note was on screen before the notes that arrived\n'
     '        // during the answer, and at the back two of them took the line first and it was never read.\n'
     '        toastQueue9263.unshift({ msg: cutTxt8725, ms: 2600, keep: false, kind: "" });'),
]

COVERAGE = """
## Round 14281 (w9): a note set aside for an answer comes back, and the guard reads the toast's live region where it lives

`tests/round10045-a-key-press-confirmation-preempts-a-passive-note.browser.cjs` was red on the base for two reasons. Its
live-region assertion read `aria-live`/`role` off `#vpToast`, and round 14030 moved the region into a span inside the toast
(`.vp-toast-text3391`), so it measured `null/null`; the guard reads the span now and asserts the host is not a region and no
button sits inside it.

Behind that sat a real defect: the set-aside path held the toast's live nodes, and a later paint writes its words into the
same span, so the restore ran on the next note's words. Measured with the stale assertion repaired: the answer took the line
in 657 ms, two badge notes followed, and "A passive note that is holding the line." was never read again - the restore
requeued "Badge unlocked: First watch" instead. The words are captured when the note is set aside and put back at the front
of the queue, and the guard now passes: `["Added to favourites: Stub video","🏆 Badge unlocked: First watch","A passive note
that is holding the line."]`.
"""


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_guard():
    s = read(GUARD)
    if 'Round 14281 (w9)' in s:
        return
    for a, b in ((OLD_HEAD, NEW_HEAD), (OLD_READ, NEW_READ), (OLD_ASSERT, NEW_ASSERT)):
        if a not in s:
            raise SystemExit('round %s: an anchor is missing from the guard: %r' % (N, a[:60]))
        s = s.replace(a, b, 1)
    write(GUARD, s)


def patch_bundles():
    final = {}
    for f in sorted([p for p in os.listdir('.') if re.match(r'app-\d+\.[0-9a-f]+\.js$', p)]):
        s = open(f, 'rb').read().decode('utf-8')
        if s.count(BUNDLE_EDITS[0][0]) != 1:
            continue
        for a, b in BUNDLE_EDITS:
            if s.count(a) != 1:
                raise SystemExit('round %s: anchor %r appears %d times in %s' % (N, a[:50], s.count(a), f))
            s = s.replace(a, b, 1)
        nb = s.encode('utf-8')
        name = f.split('.')[0] + '.' + hashlib.sha1(nb).hexdigest()[:10] + '.js'
        open(name, 'wb').write(nb)
        if name != f:
            os.remove(f)
        final[f] = name
        break
    else:
        raise SystemExit('round %s: no bundle carries the toast set-aside anchor' % N)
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
    patch_guard()
    cov = read('docs/lane-notes/coverage.md')
    if '## Round %s (w9)' % N not in cov:
        write('docs/lane-notes/coverage.md', cov + ('' if cov.endswith('\n') else '\n') + COVERAGE)
    idx = read('docs/lane-notes.md')
    n = len(re.findall(r'^## ', read('docs/lane-notes/coverage.md'), re.M))
    pat = r'(\| \[coverage\.md\]\(lane-notes/coverage\.md\) \| )\d+( \|)'
    if not re.search(pat, idx):
        raise SystemExit('round %s: no index row for coverage.md' % N)
    idx = re.sub(pat, lambda m: m.group(1) + str(n) + m.group(2), idx, count=1)
    total = sum(int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', idx, re.M))
    idx = re.sub(r'The rows above sum to \d+ sections', 'The rows above sum to %d sections' % total, idx, count=1)
    write('docs/lane-notes.md', idx)
    print('applied round %s: %s, guard repaired, index total %d' % (N, ', '.join('%s -> %s' % (o, nn) for o, nn in final.items()), total))
