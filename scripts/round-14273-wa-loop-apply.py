#!/usr/bin/env python3
"""Round 14273 (w29): the WhatsApp message and status line take their time from the link, and name the loop.

Measured on the base (14223) at 390x780 with the YouTube stub and window.open stubbed to answer a window: with an A-B loop
set (#abLabel "Repeating 0:02 to 0:05") the chip wrote "Opening WhatsApp with this video at 0:03." and the message it
handed over read "Watch from 0:03: ...&from=2&to=5". A friend who opens it lands at 0:02 and is looped to 0:05, which
neither line mentions. This is the same lie round 14185 fixed on the share card, in the path it did not touch.

No new sentence: the loop line is the one 14185 added, with its Hindi and Gujarati rows.
"""
import hashlib
import io
import os
import re

N = '14273'
NOTE = 'docs/lane-notes/w29.md'
INDEX = 'docs/lane-notes.md'
ROW = '| [w29.md](lane-notes/w29.md) | %d | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |\n'

SECTION = '''
## Round 14273 (w29): the WhatsApp message said the clock's moment over a link that carries the loop

Round 14185 fixed the share card's sentence and left the WhatsApp path beside it. Measured on the base (14223) at 390x780
with the YouTube stub, loop set to "Repeating 0:02 to 0:05": the chip wrote "Opening WhatsApp with this video at 0:03." and
the message it handed over read "Watch from 0:03: ...&from=2&to=5" - a friend who opens it lands at 0:02 and is looped to
0:05, which neither line mentions. The same lie in the second path, which is why the round that fixes one sentence reads
the other paths that build the same claim before it lands.

Both lines take their time from the link's own start now, and the message names the loop with the sentence 14185 added, so
no new string and no new translation row. With no loop the message is what it always was, and the guard pins that too.

Guard: `tests/round14273-the-whatsapp-message-names-the-loop.browser.cjs` - a loop set (the status line and the message
name the link's start, and the message names the range) and the loop cleared (no loop line, no `to=`, same start). The
message is read from the decoded `text` of the address the app asked for, never from the encoded URL: `%26from%3D2` does
not match a `from=` pattern, and a guard that reads the encoded form fails on its own premise instead of on the app.
'''

OLD = '''    var link = shareLink(), at = fmt(Math.floor(curTime));
    var text = (infoTitle.textContent || "Video") + "\\n" + T("Watch from ") + at + ": " + link;
    var opened = window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");'''

NEW = '''    var link = shareLink();
    // Round 14273 (w29): the lie round 14185 fixed on the share card lived here too - with an A-B loop set the link
    // carries the loop while this message named the clock's moment, so a friend landed somewhere the message did not
    // describe. Both lines take the link's own start now, and the message names the loop.
    var loopA = null, loopB = null;
    if (abA != null && abB != null) { loopA = Math.floor(abA); loopB = Math.ceil(abB); }
    var at = fmt(loopA != null ? loopA : Math.floor(curTime));
    var loopSay = loopA != null ? " " + T("It loops {a} to {b}.").replace("{a}", fmt(loopA)).replace("{b}", fmt(loopB)) : "";
    var text = (infoTitle.textContent || "Video") + "\\n" + T("Watch from ") + at + ": " + link + loopSay;
    var opened = window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");'''

EDITS = [[OLD, NEW]]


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
            raise SystemExit('round 14273: no bundle carries the anchor %r' % (a[:70],))
    html = read('index.html')
    for old, new in final.items():
        if old in html:
            if html.count('src="%s"' % old) != 1:
                raise SystemExit('round 14273: index.html names %s %d times' % (old, html.count('src="%s"' % old)))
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
        raise SystemExit('round 14273: %s is missing or carries no section' % NOTE)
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
    print('round 14273: patched %s; the note carries %d section(s) and the row states %d' % (', '.join(sorted(final.values())), sections, sections))
