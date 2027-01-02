#!/usr/bin/env python3
"""Round 14172 (w29): the WhatsApp chip says the tab was blocked, and copies the message.

window.open answers null when a popup blocker refuses the tab. The chip ignored the answer and wrote "Opening WhatsApp
with this video at 0:00. Nothing is sent until you tap send there." over a tab that never opened - the one sentence the
person gets described something that did not happen. The blocked answer now says so and puts the same message on the
clipboard, because the message is what the chip was for; an opened tab keeps the sentence it always had.

This script carries the app change and the index row only. The guard and the lane note travel as ordinary untracked files
in the tree, which a `git reset --hard` leaves alone, so there is nothing to write them back from.
"""
import hashlib
import io
import os
import re

N = '14172'
NOTE = 'docs/lane-notes/w29.md'
INDEX = 'docs/lane-notes.md'
ROW = '| [w29.md](lane-notes/w29.md) | %d | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |\n'

OLD = '''  var waBtn = $("waBtn");
  if (waBtn) waBtn.addEventListener("click", function () {
    if (!curId) { shareMsg.textContent = T("Load a video first, then share it at the current time."); return; }
    var link = shareLink(), at = fmt(Math.floor(curTime));
    var text = (infoTitle.textContent || "Video") + "\\n" + T("Watch from ") + at + ": " + link;
    window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
    shareMsg.textContent = T("Opening WhatsApp with this video at ") + at + ". " + T("Nothing is sent until you tap send there.");
  });'''

NEW = '''  // Round 14172 (w29): window.open answers null when a popup blocker refuses the tab, and the chip went on saying
  // "Opening WhatsApp..." over a tab that never opened - the one sentence the person gets described something that did
  // not happen. The blocked answer says so and puts the message on the clipboard, because the message is what the chip
  // was for; an opened tab keeps the sentence it always had.
  Object.assign(TR_MSG, {
    "The browser blocked the WhatsApp tab. The message is copied - paste it into WhatsApp.": ["\\u092c\\u094d\\u0930\\u093e\\u0909\\u091c\\u093c\\u0930 \\u0928\\u0947 WhatsApp \\u091f\\u0948\\u092c \\u0930\\u094b\\u0915 \\u0926\\u093f\\u092f\\u093e. \\u0938\\u0902\\u0926\\u0947\\u0936 \\u0915\\u0949\\u092a\\u0940 \\u0939\\u094b \\u0917\\u092f\\u093e - \\u0909\\u0938\\u0947 WhatsApp \\u092e\\u0947\\u0902 \\u092a\\u0947\\u0938\\u094d\\u091f \\u0915\\u0930\\u0947\\u0902.", "\\u0aac\\u0acd\\u0ab0\\u0abe\\u0a89\\u0a9d\\u0ab0\\u0ac7 WhatsApp \\u0a9f\\u0ac8\\u0aac \\u0ab0\\u0acb\\u0a95\\u0ac0 \\u0aa6\\u0ac0\\u0aa7\\u0ac0. \\u0ab8\\u0a82\\u0aa6\\u0ac7\\u0ab6 \\u0a95\\u0ac9\\u0aaa\\u0ac0 \\u0aa5\\u0a88 \\u0a97\\u0aaf\\u0acb - \\u0aa4\\u0ac7\\u0aa8\\u0ac7 WhatsApp \\u0aae\\u0abe\\u0a82 \\u0aaa\\u0ac7\\u0ab8\\u0acd\\u0a9f \\u0a95\\u0ab0\\u0acb."],
    "The browser blocked the WhatsApp tab. Copy this text into WhatsApp yourself: ": ["\\u092c\\u094d\\u0930\\u093e\\u0909\\u091c\\u093c\\u0930 \\u0928\\u0947 WhatsApp \\u091f\\u0948\\u092c \\u0930\\u094b\\u0915 \\u0926\\u093f\\u092f\\u093e. \\u092f\\u0939 \\u091f\\u0947\\u0915\\u094d\\u0938\\u094d\\u091f \\u0916\\u0941\\u0926 WhatsApp \\u092e\\u0947\\u0902 \\u0915\\u0949\\u092a\\u0940 \\u0915\\u0930\\u0947\\u0902: ", "\\u0aac\\u0acd\\u0ab0\\u0abe\\u0a89\\u0a9d\\u0ab0\\u0ac7 WhatsApp \\u0a9f\\u0ac8\\u0aac \\u0ab0\\u0acb\\u0a95\\u0ac0 \\u0aa6\\u0ac0\\u0aa7\\u0ac0. \\u0a86 \\u0a9f\\u0ac7\\u0a95\\u0acd\\u0ab8\\u0acd\\u0a9f \\u0a9c\\u0abe\\u0aa4\\u0ac7 WhatsApp \\u0aae\\u0abe\\u0a82 \\u0a95\\u0ac9\\u0aaa\\u0ac0 \\u0a95\\u0ab0\\u0acb: "]
  });
  var waBtn = $("waBtn");
  if (waBtn) waBtn.addEventListener("click", function () {
    if (!curId) { shareMsg.textContent = T("Load a video first, then share it at the current time."); return; }
    var link = shareLink(), at = fmt(Math.floor(curTime));
    var text = (infoTitle.textContent || "Video") + "\\n" + T("Watch from ") + at + ": " + link;
    var opened = window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
    if (!opened) {
      vpCopySafe(text, function (ok) {
        shareMsg.textContent = ok
          ? T("The browser blocked the WhatsApp tab. The message is copied - paste it into WhatsApp.")
          : T("The browser blocked the WhatsApp tab. Copy this text into WhatsApp yourself: ") + text;
      });
      return;
    }
    shareMsg.textContent = T("Opening WhatsApp with this video at ") + at + ". " + T("Nothing is sent until you tap send there.");
  });'''

EDITS = [[OLD, NEW]]

# The note is a tracked file now (round 14138 landed it), so a prep's reset takes an appended section away with the
# tree. The section is written here, and only when the note does not already carry it, so the prep can run twice.
SECTION = '''
## Round 14172 (w29): the WhatsApp chip said it was opening a tab the browser had blocked

Measured on the base (14138) at 390x780 with `window.open` stubbed to answer `null`, which is what a popup blocker
answers: pressing `#waBtn` wrote "Opening WhatsApp with this video at 0:00. Nothing is sent until you tap send there." over
a tab that never opened, and left the clipboard alone. `window.open`'s return value is the only evidence a page has of
whether the tab opened, and the chip ignored it.

The blocked answer now says the tab was blocked and puts the message on the clipboard, because the message is what the
chip was for; an opened tab keeps the sentence it always had, so the guard cannot pass by always saying blocked. The two
sentences are new and carry Hindi and Gujarati rows beside them.

The guard compares the clipboard with the `text` parameter of the address the app asked for, so "copied the message" is
measured against the message the tab would have carried, not against a copy of the sentence in the test.

Guard: `tests/round14172-whatsapp-blocked-tab-says-so.browser.cjs` - a blocked tab (the status line says blocked, the
clipboard holds the message the address carries) and an opened tab (the old sentence, and the same address). Red on the
base at the first phase; red again with the blocked branch taken out.
'''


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
            raise SystemExit('round 14172: no bundle carries the anchor %r' % (a[:70],))
    html = read('index.html')
    for old, new in final.items():
        if old in html:
            if html.count('src="%s"' % old) != 1:
                raise SystemExit('round 14172: index.html names %s %d times' % (old, html.count('src="%s"' % old)))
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
    # The prep runs twice - once for the lane and once inside the landing lock - and a reset does not remove an
    # untracked note, so the section is written when it is missing rather than appended on every run. The row's count is
    # the note's own "## " headings, counted from the file on disk, so the two numbers cannot disagree.
    note = read(NOTE) if os.path.exists(NOTE) else ''
    heading = [l for l in SECTION.splitlines() if l.startswith('## ')][0]
    if heading not in note:
        note = note + SECTION
        write(NOTE, note)
    sections = len(re.findall(r'(?m)^## ', note))
    if not sections:
        raise SystemExit('round 14172: %s is missing or carries no section, so the index row would state a count of 0' % NOTE)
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
    print('round 14172: patched %s; the note carries %d section(s) and the row states %d' % (', '.join(sorted(final.values())), sections, sections))
