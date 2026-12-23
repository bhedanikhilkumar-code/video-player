#!/usr/bin/env python3
# Round 13768 (w11): one refused action says the same warning three times.
import glob, hashlib, os, subprocess, sys

OLD = """          if (cut8725) {
            toastQueue9263.push({ msg: cut8725, ms: 2600, keep: false, kind: "" });
            while (toastQueue9263.length > TOAST_CAP9263) toastDropOldest9263();
            requeue8725 = true;
          }"""

NEW = """          /* Round 13768 (w11): the failing path's own line and the app-wide storage warning 900 ms behind it are the
             same sentence, and this put the line it displaced back on the queue - so one refused action said the
             identical warning three times: the line's own, the warning, and the requeued copy six seconds after that.
             Measured on the base with every write refused, one press of "+ Add to queue": paints at 4.3 s, 5.2 s and
             11.3 s, one distinct sentence. A displaced note that says something else still comes back, which is what
             round 8725 asked for; a note that says the same words says nothing a person has not just read. The words
             are compared with the invisible character round 11202 appends to a repeated sentence ignored, because the
             copy taken off the line carries it. Skipping the queue push alone was not enough: with nothing queued the
             same block then handed the displaced words back onto the line when the warning's six seconds ran out, so
             the identical sentence still came round a third time at 11.6 s. A line that said the same words as the
             warning has nothing to hand back. */
          var same13768 = String(cut8725).replace(/[\\u200b-\\u200f\\u2060\\ufeff]/g, "").replace(/\\s+/g, " ").trim()
            === String(msg).replace(/[\\u200b-\\u200f\\u2060\\ufeff]/g, "").replace(/\\s+/g, " ").trim();
          if (cut8725 && !same13768) {
            toastQueue9263.push({ msg: cut8725, ms: 2600, keep: false, kind: "" });
            while (toastQueue9263.length > TOAST_CAP9263) toastDropOldest9263();
            requeue8725 = true;
          }"""


OLD2 = """        if (!requeue8725) setTimeout(function () { toastRestore9062(held9062); }, heldMs9062);"""

NEW2 = """        if (!requeue8725 && !same13768) setTimeout(function () { toastRestore9062(held9062); }, heldMs9062);"""


def main():
    named = ''
    try:
        html = open('index.html', encoding='utf8').read()
        for cand in sorted(glob.glob('app-1.*.js')):
            if cand in html:
                named = cand
                break
    except OSError:
        named = ''
    app1 = named or (sorted(glob.glob('app-1.*.js')) or [''])[0]
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 3
    s = open(app1, encoding='utf8').read()
    if 'same13768' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD2) != 1:
        print('apply: the restore anchor appears %d times, expected 1' % s.count(OLD2))
        return 2
    if s.count(OLD) != 1:
        print('apply: the requeue anchor appears %d times, expected 1' % s.count(OLD))
        return 2
    s = s.replace(OLD, NEW).replace(OLD2, NEW2)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the identical refusal is not put back on the queue')
    data = open(app1, 'rb').read()
    newname = 'app-1.%s.js' % hashlib.sha1(data).hexdigest()[:10]
    if newname != app1:
        os.rename(app1, newname)
        html = open('index.html', encoding='utf8').read()
        if app1 not in html:
            print('apply: index.html does not name %s' % app1)
            return 4
        open('index.html', 'w', encoding='utf8').write(html.replace(app1, newname))
        r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: manifest rewrite failed: ' + (r.stderr or r.stdout).strip())
            return 5
        r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: bundles do not check out: ' + (r.stdout + r.stderr).strip())
            return 6
        print('apply: relinked %s -> %s' % (app1, newname))
    return 0


if __name__ == '__main__':
    sys.exit(main())
