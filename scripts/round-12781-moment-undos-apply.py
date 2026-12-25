#!/usr/bin/env python3
"""Round 12781 (w3-storage): the three moment undos ask the write before they claim a restore.

marksSave() has answered true or false since round 7424, and the undo helper withholds its done message only when
libWriteRefused8851 says the write was refused. Three moment undos called marksSave() and threw the answer away:

  T("Moment restored")        the X on a moment
  T("Moments restored")       the moments card's own restore
  T("Moments back in place")  the undo of a timestamp shift

On a full device the moment went back in memory, the device kept the old collection, and the undo said the moment
was restored - the next open showed it where it was. Round7429 found the third site (it was the only one with a
toast in the same statement) and stopped at "no result kept"; the other two never showed up because their sentence
is the undo helper's done message rather than a toast( call.

Round9487 also names vp-eyewatch.v1: the eye-rest reminder's watching counter, the same shape as vp-breakwatch.v1
({sec, at} with a ten-minute window) and device-only for the same reason - it counts a sitting on this device.

Idempotent: every edit checks for the fact it adds.
"""
import glob
import sys

EDITS = 0


def read(p):
    with open(p, encoding='utf-8') as fh:
        return fh.read()


def write(p, t):
    with open(p, 'w', encoding='utf-8') as fh:
        fh.write(t)


def replace_once(path, old, new, what):
    global EDITS
    text = read(path)
    if new in text:
        print('apply: %s already applied in %s' % (what, path))
        return
    if text.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d) in %s' % (what, text.count(old), path))
    write(path, text.replace(old, new, 1))
    EDITS += 1
    print('apply: %s in %s' % (what, path))


bundles = sorted(glob.glob('app-1.*.js'))
if len(bundles) != 1:
    sys.exit('apply: expected one app-1 bundle, found %r' % (bundles,))
b = bundles[0]

# 1. The X on a moment.
replace_once(
    b,
    '          marksSave(); if (curId === vid) renderMarks();\n        }, T("Moment restored"));',
    '          var okX12781 = marksSave(); if (curId === vid) renderMarks();\n'
    '          // Round 12781 (w3-storage): a refused write withholds the undo\'s "Moment restored".\n'
    '          if (okX12781 === false) window.libWriteRefused8851 = true;\n'
    '        }, T("Moment restored"));',
    'the X-on-a-moment undo asks the write',
)

# 2. The moments card's own restore.
replace_once(
    b,
    '        marks[vid] = kept1020.slice(0, 30); marksSave(); if (curId === vid) renderMarks();\n      }, T("Moments restored"));',
    '        marks[vid] = kept1020.slice(0, 30); var okR12781 = marksSave(); if (curId === vid) renderMarks();\n'
    '        // Round 12781 (w3-storage): the same rule one line up - a refused write withholds the sentence.\n'
    '        if (okR12781 === false) window.libWriteRefused8851 = true;\n'
    '      }, T("Moments restored"));',
    'the moments-restore undo asks the write',
)

# 3. The undo of a timestamp shift.
replace_once(
    b,
    '        marksSave(); if (curId === vid) renderMarks();\n'
    '        if (done1019 < snap.length) { window.libWriteRefused8851 = true; toast(T("These moments changed in another tab. Try again.")); return; }',
    '        var ok1019 = marksSave(); if (curId === vid) renderMarks();\n'
    '        // Round 12781 (w3-storage): "Moments back in place" waits for the write, like the partial restore below it.\n'
    '        if (ok1019 === false) { window.libWriteRefused8851 = true; return; }\n'
    '        if (done1019 < snap.length) { window.libWriteRefused8851 = true; toast(T("These moments changed in another tab. Try again.")); return; }',
    'the shift undo asks the write',
)

# 4. round7429: accept the early-return shape, and require the refusal to return.
replace_once(
    'tests/round7429-moment-writers-guarded.test.cjs',
    '''  const keep = line.match(/var (\\w+) = marksSave\\(\\)/);
  if (!keep) { bad.push((i + 1) + ': no result kept'); return; }
  if (window.indexOf('if (' + keep[1] + ' !== false) toast(') < 0) bad.push((i + 1) + ': toast not guarded by ' + keep[1]);''',
    '''  const keep = line.match(/var (\\w+) = marksSave\\(\\)/);
  if (!keep) { bad.push((i + 1) + ': no result kept'); return; }
  // Round 12781 (w3-storage): two shapes guard a sentence, and the second is the stronger one - an early return
  // on the refusal, which also stops the handler before it can paint a state the device refused. Requiring only
  // the inline form made this guard fail on a site that had been fixed in the better of the two ways.
  const inline = window.indexOf('if (' + keep[1] + ' !== false) toast(') >= 0;
  const early = window.indexOf('if (' + keep[1] + ' === false)') >= 0 && window.indexOf('return;') >= 0;
  if (!inline && !early) bad.push((i + 1) + ': toast not guarded by ' + keep[1]);''',
    'round7429 accepts the early-return shape',
)

# 5. round9487: the eye-rest watching counter is this-device-only, like the break reminder's.
replace_once(
    'tests/round9487-stores-classified.test.cjs',
    "  'vp-break301.v1': 'the end time of a break running right now, measured against this device\\'s clock'\n};",
    "  'vp-break301.v1': 'the end time of a break running right now, measured against this device\\'s clock',\n"
    "  // Round 12781 (w3-storage): the eye-rest reminder's counter is the break reminder's shape exactly - a sitting on\n"
    "  // this device, dropped after ten minutes away, meaning nothing on another one.\n"
    "  'vp-eyewatch.v1': 'the watching counted since the last eye-rest prompt in this sitting - dropped after ten minutes away, and it means nothing on another device'\n};",
    'the eye-rest watching counter classified as device-only',
)

print('apply: %d edit(s) made' % EDITS)
