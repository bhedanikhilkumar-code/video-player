#!/usr/bin/env python3
"""Round 16788 (w30): emptying the queue clears the bar's status line.

#qProgSr is a role="status" aria-live="polite" region that carries the queue bar's count. Measured on the base: load a
video, add it to the queue ("1 / 1"), remove the only row - the bar hides, and the region still reads "1 / 1", a position in
a queue that no longer holds anything. Round 11201 already decided a change in the queue's length is bookkeeping the removal
note answers, so the clear is written with the region quiet.
"""
import hashlib, re, sys, pathlib

OLD = "    if (!n) { qProg.hidden = true; return; }"
NEW = """    // Round 16788 (w30): emptying the queue hid the bar and left its status line on the last count. Measured on the base:
    // add the loaded video to the queue ("1 / 1"), remove the only row, and #qProgSr still reads "1 / 1" - a queue position
    // that no longer exists, inside a role=status region. The removal note already answers the press (round 11201), so the
    // clear is written with the region quiet instead of announced as a change of progress.
    if (!n) { qProg.hidden = true; var qSrE16788 = $("qProgSr"); if (qSrE16788) { qSrE16788.setAttribute("aria-live", "off"); qSrE16788._cur11201 = ""; qSrE16788.textContent = ""; } return; }"""

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.')
html = (root / 'index.html').read_text(encoding='utf-8')
uniq = sorted(set(re.findall(r'app-1\.[a-z0-9]{10}\.js', html)))
if len(uniq) != 1:
    sys.exit('round 16788: index.html names %d bundles (%s)' % (len(uniq), ', '.join(uniq)))
old_name = uniq[0]
bundle = (root / old_name).read_text(encoding='utf-8')
if bundle.count(OLD) != 1:
    sys.exit('round 16788: the empty-queue line occurs %d times in %s' % (bundle.count(OLD), old_name))
patched = bundle.replace(OLD, NEW, 1)
new_name = 'app-1.' + hashlib.sha1(patched.encode('utf-8')).hexdigest()[:10] + '.js'
(root / new_name).write_text(patched, encoding='utf-8')
html2 = html.replace(old_name, new_name)
if html2 == html:
    sys.exit('round 16788: index.html did not name %s' % old_name)
(root / 'index.html').write_text(html2, encoding='utf-8')
man = root / 'scripts/bundles.manifest'
if man.exists():
    text = man.read_text(encoding='utf-8')
    line = [l for l in text.splitlines() if l.startswith(old_name + ' ')]
    if not line:
        sys.exit('round 16788: scripts/bundles.manifest does not list %s' % old_name)
    stamp = new_name.split('.')[1]
    man.write_text(text.replace(line[0], '%s %s' % (new_name, stamp)), encoding='utf-8')
if new_name != old_name:
    (root / old_name).unlink()
print('files index.html %s scripts/bundles.manifest' % new_name)
if new_name != old_name:
    print('delete %s' % old_name)
