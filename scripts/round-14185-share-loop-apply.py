#!/usr/bin/env python3
"""Round 14185 (w29): the share sentence names the loop the link carries, in the link's own numbers.

With an A-B loop set, `shareLink()` carries from=A and to=B, and every sentence beside the share chip was built from the
clock: measured on the base at 390x780 with the YouTube stub, "Copied. The link opens this video at 0:03." over a link
that opens at 0:02 and loops to 0:05. The link was always right; the sentence described a different video. It now takes
its time from the link's own start, names the loop, and the link carries whole seconds so the two can be checked against
each other.

This script carries the app change and the index row only. The guard travels as an ordinary untracked file in the tree,
which a `git reset --hard` leaves alone.
"""
import hashlib
import io
import os
import re

N = '14185'
NOTE = 'docs/lane-notes/w29.md'
INDEX = 'docs/lane-notes.md'
ROW = '| [w29.md](lane-notes/w29.md) | %d | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |\n'

SECTION = '''
## Round 14185 (w29): the share sentence described a different moment than the link it copied

Measured on the base (14172) at 390x780 with the YouTube stub, an A-B loop set: `#abLabel` read "Repeating 0:02 to 0:05",
the copied link was `?v=...&from=2&to=5`, and the status line said "Copied. The link opens this video at 0:03." The link
was right - `shareLink()` carries the loop - and the sentence was built from the clock instead of from the link, so the
sharer read one moment and the friend received another, with a loop neither sentence mentioned.

The sentence now takes its time from the link's own start, names the loop, and the link carries whole seconds
(`Math.floor(A)`, `Math.ceil(B)`) so the numbers a person reads are the numbers in the URL. With no loop the sentence is
exactly what it always was, and the guard pins that too, so a fix cannot pass by always appending a loop line.

The new sentence "It loops {a} to {b}." carries Hindi and Gujarati rows beside it.

Guard: `tests/round14185-share-says-the-loop-it-carries.browser.cjs` - a loop set (the sentence names the link's own range
and its start is the link's `from`), and the loop cleared (the old sentence, and no `to=` in the link). Red on the base at
the first phase; red again with the loop clause emptied.
'''

EDITS = [
    ('''  function shareLink() {
    var from = abA != null ? abA : Math.floor(curTime), to = (abA != null && abB != null) ? abB : null;''',
     '''  function shareLink() {
    // Round 14185 (w29): the range went into the link as raw seconds, so a sentence printed from whole seconds could not
    // be checked against it. The link carries whole seconds now, and the sentence prints those same numbers.
    var from = abA != null ? Math.floor(abA) : Math.floor(curTime), to = (abA != null && abB != null) ? Math.ceil(abB) : null;'''),
    ('''    var link = shareLink(), at = fmt(Math.floor(curTime));
    function copyFallback() {
      function done(ok) { if (ok) toast(T("Link copied")); shareMsg.textContent = ok ? T("Copied. The link opens this video at ") + at + "." : T("Copy this link (opens at ") + at + "): " + link; }''',
     '''    var link = shareLink();
    // Round 14185 (w29): with an A-B loop set the link carries the loop, and every sentence was built from the clock -
    // measured: "Copied. The link opens this video at 0:03." over a link that opens at 0:02 and loops to 0:05. The time
    // the sentence prints is now the link's own start, and the loop is named, so what a person reads is what the friend
    // gets. A new sentence carries Hindi and Gujarati rows beside it.
    Object.assign(TR_MSG, { "It loops {a} to {b}.": ["\\u092f\\u0939 {a} \\u0938\\u0947 {b} \\u0924\\u0915 \\u0932\\u0942\\u092a \\u0915\\u0930\\u0924\\u093e \\u0939\\u0948.", "\\u0aa4\\u0ac7 {a} \\u0aa5\\u0ac0 {b} \\u0ab8\\u0ac1\\u0aa7\\u0ac0 \\u0ab2\\u0ac2\\u0aaa \\u0a95\\u0ab0\\u0ac7 \\u0a9b\\u0ac7."] });
    var loopA = null, loopB = null;
    if (abA != null && abB != null) { loopA = Math.floor(abA); loopB = Math.ceil(abB); }
    var at = fmt(loopA != null ? loopA : Math.floor(curTime));
    var loopSay = loopA != null ? " " + T("It loops {a} to {b}.").replace("{a}", fmt(loopA)).replace("{b}", fmt(loopB)) : "";
    function copyFallback() {
      function done(ok) { if (ok) toast(T("Link copied")); shareMsg.textContent = ok ? T("Copied. The link opens this video at ") + at + "." + loopSay : T("Copy this link (opens at ") + at + "): " + link + loopSay; }'''),
    ('''        shareMsg.textContent = T("Shared. The link opens this video at ") + at + ".";''',
     '''        shareMsg.textContent = T("Shared. The link opens this video at ") + at + "." + loopSay;'''),
]


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundles():
    """Each edit lands in whichever bundle carries its anchor; a bundle renamed twice keeps its final name."""
    final = {}
    for a, b in EDITS:
        for f in sorted([p for p in os.listdir('.') if re.match(r'app-\d+\.[0-9a-f]+\.js$', p)]):
            s = open(f, 'rb').read().decode('utf-8')
            if s.count(a) != 1:
                continue
            s = s.replace(a, b)
            nb = s.encode('utf-8')
            name = f.split('.')[0] + '.' + hashlib.sha1(nb).hexdigest()[:10] + '.js'
            open(name, 'wb').write(nb)
            if name != f:
                os.remove(f)
            final[f] = name
            break
        else:
            raise SystemExit('round 14185: no bundle carries the anchor %r' % (a[:70],))
    html = read('index.html')
    for old, new in final.items():
        if old in html:
            if html.count('src="%s"' % old) != 1:
                raise SystemExit('round 14185: index.html names %s %d times' % (old, html.count('src="%s"' % old)))
            html = html.replace('src="%s"' % old, 'src="%s"' % new)
    write('index.html', html)
    # a bundle can be renamed more than once in one run, so the manifest is rebuilt from the tree: a recorded name that
    # no longer exists takes the name that does, by its app-N prefix.
    man = [l for l in read('scripts/bundles.manifest').splitlines() if l.strip()]
    out = []
    for line in man:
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
    # The prep runs twice - once for the lane and once inside the landing lock - and a reset takes an appended section
    # away with the tree, so the section is written when the note does not already carry it. The row's count is the
    # note's own "## " headings, counted from the file on disk, so the two numbers cannot disagree.
    note = read(NOTE) if os.path.exists(NOTE) else ''
    heading = [l for l in SECTION.splitlines() if l.startswith('## ')][0]
    if heading not in note:
        note = note + SECTION
        write(NOTE, note)
    sections = len(re.findall(r'(?m)^## ', note))
    if not sections:
        raise SystemExit('round 14185: %s is missing or carries no section' % NOTE)
    row = ROW % sections
    index = read(INDEX)
    have = re.search(r'^\| \[w29\.md\]\(lane-notes/[^)]+\) \| (\d+) \|', index, re.M)
    if have is None:
        lines = index.splitlines(True)
        last = max(i for i, l in enumerate(lines) if l.startswith('| ['))
        lines.insert(last + 1, row)
        write(INDEX, ''.join(lines))
    elif int(have.group(1)) != sections:
        write(INDEX, index[:have.start(1)] + str(sections) + index[have.end(1):])
    print('round 14185: patched %s; the note carries %d section(s) and the row states %d' % (', '.join(sorted(final.values())), sections, sections))
