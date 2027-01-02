#!/usr/bin/env python3
# Round ROUNDNUM (w11): the channel breakdown's column did not add up to the whole its note names.
import glob, hashlib, os, subprocess, sys
ROUND = os.environ.get('VP_ROUND') or 'NNNNN'
NOTE_KEY = '"of time on videos with a known channel": ['
ROWS = '''    "Other channels": ["\u0905\u0928\u094d\u092f \u091a\u0948\u0928\u0932", "\u0a85\u0aa8\u0acd\u0aaf \u0a9a\u0ac7\u0aa8\u0ab2"],'''
LOOP_OLD = '''    all.slice(0, 10).forEach(function (r, ri) {
      var row = document.createElement("div"); row.className = "hint"; row.setAttribute("role", "listitem");
      row.textContent = r.c + " \\u00b7 " + fmtWatch(Math.floor(r.s)) + " \\u00b7 " + shareTxt8501(chCol8501, ri);
      chanList3448.appendChild(row);
    });'''
LOOP_NEW = '''    all.slice(0, 10).forEach(function (r, ri) {
      var row = document.createElement("div"); row.className = "hint"; row.setAttribute("role", "listitem");
      row.textContent = r.c + " \\u00b7 " + fmtWatch(Math.floor(r.s)) + " \\u00b7 " + shareTxt8501(chCol8501, ri);
      chanList3448.appendChild(row);
    });
    // Round ROUNDNUM (w11): the note under this column says it divides the time on videos whose channel is known, and the
    // column did not add up to it. The list draws the channels with a minute or more, ten at most, so one channel under a
    // minute - or one past the tenth - left the rows at 97% under a note that named the whole, and the person reading it
    // had to guess where the other 3% went. Round 10060 named the count past ten; the time those rows do not hold had no
    // line at all. It has one now, in the same shape, so the column adds up to the whole the note divides.
    var chanPrinted8501 = 0, chanListedSecs8501 = 0;
    all.slice(0, 10).forEach(function (r, ri) { chanPrinted8501 += chCol8501.pct[ri]; chanListedSecs8501 += r.s; });
    var chanRestSecs8501 = Math.max(0, sum - chanListedSecs8501);
    if (chanRestSecs8501 > 0) {
      var restRow8501 = document.createElement("div"); restRow8501.className = "hint"; restRow8501.setAttribute("role", "listitem");
      // The remainder is the rest of 100 after the rows already printed, never a second apportionment of its own: a
      // recomputed share can drift a point from the column and then this row and the rows above it disagree on screen.
      var restPct8501 = Math.max(0, 100 - chanPrinted8501);
      restRow8501.textContent = T("Other channels") + " \\u00b7 " + fmtWatch(Math.floor(chanRestSecs8501)) + " \\u00b7 " + (restPct8501 < 1 ? T("<1%") : restPct8501 + "%");
      chanList3448.appendChild(restRow8501);
    }'''

def patch(path, old, new, label):
    s = open(path, encoding='utf8').read()
    if new.replace('ROUNDNUM', ROUND) in s:
        print('apply: %s already applied' % label); return 0
    if s.count(old) != 1:
        print('apply: %s has %d anchors, expected 1' % (label, s.count(old))); return 2
    open(path, 'w', encoding='utf8').write(s.replace(old, new.replace('ROUNDNUM', ROUND)))
    print('apply: %s done' % label); return 0

if __name__ == '__main__':
    app1 = sys.argv[1] if len(sys.argv) > 1 else (glob.glob('app-1.*.js') or [''])[0]
    if not app1:
        print('apply: no app-1 bundle in the tree'); sys.exit(3)
    lines = open(app1, encoding='utf8').read().split('\n')
    hits = [i for i, l in enumerate(lines) if NOTE_KEY in l]
    if len(hits) != 1:
        print('apply: the note row has %d lines, expected 1' % len(hits)); sys.exit(4)
    if any('"Other channels": [' in l for l in lines):
        print('apply: the Other channels row is already in the tree')
    else:
        lines.insert(hits[0], ROWS.rstrip('\n'))
        open(app1, 'w', encoding='utf8').write('\n'.join(lines))
        print('apply: the Other channels row done')
    rc = patch(app1, LOOP_OLD, LOOP_NEW, 'the rest-of-the-time row')
    if rc: sys.exit(rc)
    data = open(app1, 'rb').read()
    newname = 'app-1.%s.js' % hashlib.sha1(data).hexdigest()[:10]
    if newname != app1:
        os.rename(app1, newname)
        html = open('index.html', encoding='utf8').read()
        if app1 not in html:
            print('apply: index.html does not name %s' % app1); sys.exit(5)
        open('index.html', 'w', encoding='utf8').write(html.replace(app1, newname))
        r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: manifest rewrite failed: ' + (r.stderr or r.stdout).strip()); sys.exit(6)
        r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: bundles do not check out: ' + (r.stdout + r.stderr).strip()); sys.exit(7)
        print('apply: relinked %s -> %s' % (app1, newname))
    open('/tmp/round-%s-bundle.txt' % ROUND, 'w').write(app1 + '\n' + newname + '\n')
