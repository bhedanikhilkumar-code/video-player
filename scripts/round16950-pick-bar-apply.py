#!/usr/bin/env python3
"""Round 16938 (w30): emptying the queue takes the pick bar with it.

The queue's Remove repaints the queue and refreshes the progress bar (round 13239), but the pick bar is written only from
the renderLib wrapper - so emptying the queue left #qPickBar visible with its role=status line reading "Tap videos to pick
them." over nothing to tap. Measured: pick mode on, pick the only row ("1 picked"), remove it, and the bar stays up.
renderQPick's own rule already hides it when the queue is empty; the empty case is settled here, where the queue changes.
"""
import hashlib, re, sys, pathlib

ANCHOR = '''      if (typeof window.__vpQProgStale === "function" ? window.__vpQProgStale() : true) {
        if (typeof window.__vpQProgTick === "function") window.__vpQProgTick();
        else if (typeof updateQProg === "function") updateQProg();
      }
'''
ADD = '''      /* Round 16938 (w30): the same hole one component over. This removal repaints the queue and refreshes the progress
         bar above, but the pick bar is written only from the renderLib wrapper - so emptying the queue left #qPickBar
         visible with its role=status line reading "Tap videos to pick them." over nothing left to tap. Measured: pick
         mode on, pick the only row ("1 picked"), remove it, and the bar stays up for as long as it is watched.
         renderQPick's own rule hides the bar when the queue is empty, so the empty case is settled here, where the queue
         changes, and the undo's renderLib brings it back with the row. */
      var qPickBarE16938 = $("qPickBar");
      if (qPickBarE16938 && !lib.queue.length) qPickBarE16938.hidden = true;
'''

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.')
html = (root / 'index.html').read_text(encoding='utf-8')
uniq = sorted(set(re.findall(r'app-1\.[a-z0-9]{10}\.js', html)))
if len(uniq) != 1:
    sys.exit('round 16938: index.html names %d bundles (%s)' % (len(uniq), ', '.join(uniq)))
old_name = uniq[0]
bundle = (root / old_name).read_text(encoding='utf-8')
if bundle.count(ANCHOR) != 1:
    sys.exit('round 16938: the progress-bar refresh occurs %d times in %s' % (bundle.count(ANCHOR), old_name))
patched = bundle.replace(ANCHOR, ANCHOR + ADD, 1)
new_name = 'app-1.' + hashlib.sha1(patched.encode('utf-8')).hexdigest()[:10] + '.js'
(root / new_name).write_text(patched, encoding='utf-8')
html2 = html.replace(old_name, new_name)
if html2 == html:
    sys.exit('round 16938: index.html did not name %s' % old_name)
(root / 'index.html').write_text(html2, encoding='utf-8')
man = root / 'scripts/bundles.manifest'
if man.exists():
    text = man.read_text(encoding='utf-8')
    line = [l for l in text.splitlines() if l.startswith(old_name + ' ')]
    if not line:
        sys.exit('round 16938: scripts/bundles.manifest does not list %s' % old_name)
    man.write_text(text.replace(line[0], '%s %s' % (new_name, new_name.split('.')[1])), encoding='utf-8')
if new_name != old_name:
    (root / old_name).unlink()
print('files index.html %s scripts/bundles.manifest' % new_name)
if new_name != old_name:
    print('delete %s' % old_name)
