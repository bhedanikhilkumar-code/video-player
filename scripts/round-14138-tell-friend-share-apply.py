#!/usr/bin/env python3
"""Round 14138 (w29): a refused share sheet falls back to the copy path, and a cancel stays quiet.

The chip at the foot of the "Good to know" card asked the phone's share sheet and swallowed the answer with an empty
catch, so a sheet that refused left the chip doing nothing at all - no note, no copy, nothing on screen. The copy path the
same chip uses when the device has no sheet already said the honest thing; a refusal goes there now, and a cancel - the
person's own choice - stays quiet and copies nothing.

This script carries the app change and the index row only. The guard and the lane note travel as ordinary untracked files
in the tree, which a `git reset --hard` leaves alone, so there is nothing to write them back from.
"""
import hashlib
import io
import os
import re

N = '14138'
NOTE = 'docs/lane-notes/w29.md'
INDEX = 'docs/lane-notes.md'
ROW = '| [w29.md](lane-notes/w29.md) | %d | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |\n'

OLD = '''      if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
      function done(ok) { toast(ok ? T("App link copied - send it to a friend") : T("Could not copy - the browser would not let this page use the clipboard. Select the text and copy it by hand.")); }
      function fallback() {
        try { var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0;top:0;left:0"; document.body.appendChild(ta); ta.select(); var ok2 = document.execCommand("copy"); ta.remove(); done(!!ok2); } catch (e) { done(false); }
      }
      var settled = false, done0 = done;
      done = function (ok) { if (settled) return; settled = true; done0(ok); };
      setTimeout(function () { if (!settled) fallback(); }, 1500);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback); else fallback();'''

NEW = '''      // Round 14138 (w29): the chip asked the phone's share sheet and swallowed the answer with an empty catch, so a
      // sheet that refused left the chip doing nothing at all - no note, no copy - and the person met a control that
      // neither worked nor said it had not. A cancel is the person's own choice and stays quiet; a refusal falls back
      // to the chip's own copy path, whose sentence is earned by the copy and not by the attempt.
      function copyIt() {
        function done(ok) { toast(ok ? T("App link copied - send it to a friend") : T("Could not copy - the browser would not let this page use the clipboard. Select the text and copy it by hand.")); }
        function fallback() {
          try { var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0;top:0;left:0"; document.body.appendChild(ta); ta.select(); var ok2 = document.execCommand("copy"); ta.remove(); done(!!ok2); } catch (e) { done(false); }
        }
        var settled = false, done0 = done;
        done = function (ok) { if (settled) return; settled = true; done0(ok); };
        setTimeout(function () { if (!settled) fallback(); }, 1500);
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback); else fallback();
      }
      if (navigator.share) {
        navigator.share({ text: text }).then(function () {}, function (err) {
          if (err && err.name === "AbortError") return;
          copyIt();
        });
        return;
      }
      copyIt();'''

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
            raise SystemExit('round 14138: no bundle carries the anchor %r' % (a[:70],))
    html = read('index.html')
    for old, new in final.items():
        if old in html:
            if html.count('src="%s"' % old) != 1:
                raise SystemExit('round 14138: index.html names %s %d times' % (old, html.count('src="%s"' % old)))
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
    sections = len(re.findall(r'(?m)^## ', note))
    if not sections:
        raise SystemExit('round 14138: %s is missing or carries no section, so the index row would state a count of 0' % NOTE)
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
    print('round 14138: patched %s; the note carries %d section(s) and the row states %d' % (', '.join(sorted(final.values())), sections, sections))
