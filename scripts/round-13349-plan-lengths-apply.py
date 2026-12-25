#!/usr/bin/env python3
# Round ROUNDNUM (w11): Line up my evening reads lengths from one source while the rest of the app reads them from three, so
# it refuses with "Lengths are not learned yet" for videos whose lengths the app already knows.
import glob, hashlib, os, subprocess, sys
ROUND = os.environ.get('VP_ROUND') or 'NNNNN'

KNOWN_OLD = '''    var known = pool.filter(function (it) { var d = infoCache[it.id] && infoCache[it.id].dur; return typeof d === "number" && d > 0; });'''
KNOWN_NEW = '''    // Round ROUNDNUM (w11): this plan read the length from infoCache only, which is filled by a play in THIS session - so a
    // video whose length the app already knows, from its own row or from the history row it was played in, counted as
    // unknown and the plan refused with "Lengths are not learned yet - play a saved video once". The rest of the app asks
    // queueRowDur, which reads all three sources; the plan asks it too now, so the sentence can no longer tell a person to
    // do what they have already done.
    var known = pool.filter(function (it) { return queueRowDur(it.id) > 0; });'''

PICK_OLD = '''      var d = infoCache[it.id].dur;
      if (d <= rem) { picks.push(it); taken[it.id] = 1; rem -= d; total += d; }'''
PICK_NEW = '''      var d = queueRowDur(it.id);
      if (d <= rem) { picks.push(it); taken[it.id] = 1; rem -= d; total += d; }'''

REST_OLD = '''      rest.sort(function (a, b) { return infoCache[a.id].dur - infoCache[b.id].dur; });
      msg.textContent = T("Nothing fits in") + " " + budget + " " + T("min") + " - " + T("shortest here is about") + " " + Math.max(1, Math.round(infoCache[rest[0].id].dur / 60)) +'''
REST_NEW = '''      rest.sort(function (a, b) { return queueRowDur(a.id) - queueRowDur(b.id); });
      msg.textContent = T("Nothing fits in") + " " + budget + " " + T("min") + " - " + T("shortest here is about") + " " + Math.max(1, Math.round(queueRowDur(rest[0].id) / 60)) +'''

PAINT_OLD = '''        var d = infoCache[id] && infoCache[id].dur;'''
PAINT_NEW = '''        var d = queueRowDur(id);'''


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
    # The same one-source filter exists in another feature above this one; the plan's is the first one AFTER laterPlanBuild.
    src = open(app1, encoding='utf8').read()
    at = src.index('function laterPlanBuild(')
    k = src.index(KNOWN_OLD, at)
    if src.count(KNOWN_OLD) < 2:
        print('apply: the plan filter was not found where expected')
        sys.exit(7)
    src = src[:k] + KNOWN_NEW.replace('ROUNDNUM', ROUND) + src[k + len(KNOWN_OLD):]
    open(app1, 'w', encoding='utf8').write(src)
    print('apply: the length source the plan asks done')
    for old, new, label in (
                            (PICK_OLD, PICK_NEW, 'the length it fits against the budget'),
                            (REST_OLD, REST_NEW, 'the shortest-here sentence'),
                            (PAINT_OLD, PAINT_NEW, 'the row lengths the plan lists')):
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
