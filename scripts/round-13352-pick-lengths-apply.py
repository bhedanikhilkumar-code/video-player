#!/usr/bin/env python3
# Round 13352 (w11): "Pick for me" reads lengths from one store while the rest of the app reads them from three, so it
# refuses with "Lengths are not learned yet" for videos whose lengths the app already knows.
import glob, hashlib, os, subprocess, sys
ROUND = os.environ.get('VP_ROUND') or 'NNNNN'

KNOWN_OLD = '''    var known = pool.filter(function (it) { var d = infoCache[it.id] && infoCache[it.id].dur; return typeof d === "number" && d > 0; });'''
KNOWN_NEW = '''    // Round ROUNDNUM (w11): this picker read the length from infoCache only, which a play in THIS session fills - so a video
    // whose length the app already knows, from its own row or from the history row it was played in, counted as unknown and
    // the picker answered "Lengths are not learned yet - play a saved video once". The rest of the app asks queueRowDur,
    // which reads all three sources; the picker asks it too now, so its sentence can no longer tell a person to do what they
    // have already done. (Round 13349 closed the same hole in "Line up my evening".)
    var known = pool.filter(function (it) { return queueRowDur(it.id) > 0; });'''

DUR_OLD = '''    var dur = function (it) { return infoCache[it.id].dur; };'''
DUR_NEW = '''    var dur = function (it) { return queueRowDur(it.id); };'''


def patch(path, old, new, label):
    s = open(path, encoding='utf8').read()
    if new.replace('ROUNDNUM', ROUND) in s:
        print('apply: %s already applied' % label)
        return 0
    if s.count(old) != 1:
        print('apply: %s has %d anchors, expected 1' % (label, s.count(old)))
        return 2
    open(path, 'w', encoding='utf8').write(s.replace(old, new.replace('ROUNDNUM', ROUND)))
    print('apply: %s done' % label)
    return 0


if __name__ == '__main__':
    app1 = sys.argv[1] if len(sys.argv) > 1 else (glob.glob('app-1.*.js') or [''])[0]
    if not app1:
        print('apply: no app-1 bundle in the tree')
        sys.exit(3)
    for old, new, label in ((KNOWN_OLD, KNOWN_NEW, 'the length source the picker asks'),
                            (DUR_OLD, DUR_NEW, 'the length it measures its pick with')):
        rc = patch(app1, old, new, label)
        if rc:
            sys.exit(rc)
    data = open(app1, 'rb').read()
    newname = 'app-1.%s.js' % hashlib.sha1(data).hexdigest()[:10]
    if newname != app1:
        os.rename(app1, newname)
        html = open('index.html', encoding='utf8').read()
        if app1 not in html:
            print('apply: index.html does not name %s' % app1)
            sys.exit(4)
        open('index.html', 'w', encoding='utf8').write(html.replace(app1, newname))
        r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: manifest rewrite failed: ' + (r.stderr or r.stdout).strip())
            sys.exit(5)
        r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: bundles do not check out: ' + (r.stdout + r.stderr).strip())
            sys.exit(6)
        print('apply: relinked %s -> %s' % (app1, newname))
    open('/tmp/round-%s-bundle.txt' % ROUND, 'w').write(app1 + '\n' + newname + '\n')
