#!/usr/bin/env python3
"""Round 14314 (w29): the QR caption names the loop the code carries, in the link's own numbers.

Measured on the base (14273) at 390x780 with the YouTube stub, loop set to "Repeating 0:03 to 0:05": the QR chip drew a code
for `?v=...&from=3&to=5` and captioned it "QR code for this video at 0:03." The share chip beside it, for the same link,
says "Copied. The link opens this video at 0:03. It loops 0:03 to 0:05." One link, two chips, one of them leaving out the
loop - the third path round 14185 (share card) and 14273 (WhatsApp) closed.

No new sentence: the loop line is round 14185's, with its Hindi and Gujarati rows.
"""
import hashlib
import io
import os
import re

N = '14314'
NOTE = 'docs/lane-notes/w29.md'
INDEX = 'docs/lane-notes.md'
ROW = '| [w29.md](lane-notes/w29.md) | %d | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |\n'

SECTION = '''
## Round 14314 (w29): the QR caption left out the loop its code carries

The third path that describes the share link, after the share card (14185) and the WhatsApp message (14273). Measured on the
base (14273) at 390x780 with the YouTube stub, loop "Repeating 0:03 to 0:05": the QR chip drew a code for
`?v=...&from=3&to=5` and captioned it "QR code for this video at 0:03.", while the share chip for the same link said
"Copied. The link opens this video at 0:03. It loops 0:03 to 0:05." Two chips, one link, and the caption named the clock
instead of the link's start and left the loop out.

The caption takes the link's own start now and names the loop with 14185's sentence, so no new string. With no loop the
caption is the one it always was, and the guard pins that.

The lesson this seam keeps paying for: a round that fixes one sentence has to read every other path that builds the same
claim. Three paths, three rounds - the share card, the WhatsApp message, the QR caption - because each was written where
its own sentence was easy, not where the claim is made once.

Guard: `tests/round14314-the-qr-caption-names-the-loop.browser.cjs` - a loop set (the caption names the link's own start and
range, and the share chip names the same range, so the two agree) and the loop cleared (the old caption, no loop line).
'''

OLD = '''      qrBox.hidden = false;
      shareMsg.textContent = T("QR code for this video at ") + fmt(Math.floor(curTime)) + ".";'''

NEW = '''      qrBox.hidden = false;
      // Round 14314 (w29): the code carries shareLink(), which carries the A-B loop, and the caption named the clock -
      // "QR code for this video at 0:03." over a code that opens at 0:02 and loops to 0:05. The caption takes the link's
      // own start now and names the loop, the same words the share chip and the WhatsApp message use.
      var qrLoopA = (abA != null && abB != null) ? Math.floor(abA) : null;
      var qrLoopB = (abA != null && abB != null) ? Math.ceil(abB) : null;
      var qrAt = fmt(qrLoopA != null ? qrLoopA : Math.floor(curTime));
      var qrLoopSay = qrLoopA != null ? " " + T("It loops {a} to {b}.").replace("{a}", fmt(qrLoopA)).replace("{b}", fmt(qrLoopB)) : "";
      shareMsg.textContent = T("QR code for this video at ") + qrAt + "." + qrLoopSay;'''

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
            raise SystemExit('round 14314: no bundle carries the anchor %r' % (a[:70],))
    html = read('index.html')
    for old, new in final.items():
        if old in html:
            if html.count('src="%s"' % old) != 1:
                raise SystemExit('round 14314: index.html names %s %d times' % (old, html.count('src="%s"' % old)))
            html = html.replace('src="%s"' % old, 'src="%s"' % new)
    write('index.html', html)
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
    note = read(NOTE) if os.path.exists(NOTE) else ''
    heading = [l for l in SECTION.splitlines() if l.startswith('## ')][0]
    if heading not in note:
        note = note + SECTION
        write(NOTE, note)
    sections = len(re.findall(r'(?m)^## ', note))
    if not sections:
        raise SystemExit('round 14314: %s is missing or carries no section' % NOTE)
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
    print('round 14314: patched %s; the note carries %d section(s) and the row states %d' % (', '.join(sorted(final.values())), sections, sections))
