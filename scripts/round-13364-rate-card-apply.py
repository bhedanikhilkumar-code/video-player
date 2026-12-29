#!/usr/bin/env python3
# Round 13364 (w11): the after-finishing rating card is destroyed by the app's own autoplay ~0.4 s after it appears.
import glob, hashlib, os, subprocess, sys
ROUND = os.environ.get('VP_ROUND') or 'NNNNN'

STATE_OLD = '''      if (st === 1) { hide(); return; }'''
STATE_NEW = '''      // Round ROUNDNUM (w11): autoplay starts the next video the instant this one ends, and that start removed the card about
      // 0.4 s after it appeared - measured on the base with autoplay on, which is the default: the card is on screen for
      // 390 ms and nobody can reach a star. The card keeps its own life now (Not now, or the 20 s timer) when the app
      // itself moves on, so the promise "a few seconds" holds for the person who left autoplay on. It still goes the
      // moment the video it is rating starts playing again, and it names that video, so a tap can never be read as a
      // rating for whatever is playing now.
      if (st === 1) { if (!cardId || curId === cardId) hide(); return; }'''

NAME_OLD = '''      var t = document.createElement("span"); t.className = "rate-after-t"; t.textContent = T("Enjoyed it? Tap a star");
      card.appendChild(t);'''
NAME_NEW = '''      var t = document.createElement("span"); t.className = "rate-after-t"; t.textContent = T("Enjoyed it? Tap a star");
      card.appendChild(t);
      // Round ROUNDNUM (w11): the card can now outlive the video that finished, so it says which video it rates.
      var nm = document.createElement("span"); nm.className = "rate-after-v";
      nm.textContent = (typeof titleFor === "function" && titleFor(id)) || id;
      card.appendChild(nm);'''

CSS_OLD = '''      + "html.high-contrast .rate-after281{background:#000;border-color:#fff}";'''
CSS_NEW = '''      + ".rate-after281 .rate-after-v{font-size:0.75rem;opacity:.75;max-width:46vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"
      + "html.high-contrast .rate-after281{background:#000;border-color:#fff}";'''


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
    for old, new, label in ((STATE_OLD, STATE_NEW, 'the card keeps its life through an autoplay advance'),
                            (NAME_OLD, NAME_NEW, 'the card names the video it rates'),
                            (CSS_OLD, CSS_NEW, 'the name line has a style')):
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
