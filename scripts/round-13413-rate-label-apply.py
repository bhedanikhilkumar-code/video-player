#!/usr/bin/env python3
# Round 13413 (w11): the rating card's accessible name carries the video it rates.
import glob, hashlib, os, subprocess, sys
ROUND = '13413'

OLD = '''      card = document.createElement("div"); card.className = "rate-after281"; card.setAttribute("role", "dialog"); card.setAttribute("aria-label", T("Rate this video"));'''
NEW = '''      // Round 13413 (w11): the card names the video it rates on screen (13364), but its accessible name said only "Rate this
      // video" - so a screen reader heard the same words for whatever was playing, which is exactly the ambiguity the visible
      // name was added to remove, and since the card can outlive its video that is not a small one. The dialog carries the
      // video's name now; the stars inherit it from the dialog.
      var nmRateLabel13413 = (typeof titleFor === "function" && titleFor(id)) || id;
      card = document.createElement("div"); card.className = "rate-after281"; card.setAttribute("role", "dialog"); card.setAttribute("aria-label", T("Rate this video") + " - " + nmRateLabel13413);'''


def main():
    app1 = sys.argv[1] if len(sys.argv) > 1 else (glob.glob('app-1.*.js') or [''])[0]
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 3
    s = open(app1, encoding='utf8').read()
    if 'nmRateLabel13413' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD) != 1:
        print('apply: the card anchor appears %d times, expected 1' % s.count(OLD))
        return 2
    open(app1, 'w', encoding='utf8').write(s.replace(OLD, NEW))
    print('apply: the dialog label carries the video name')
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
    open('/tmp/round-%s-bundle.txt' % ROUND, 'w').write(app1 + '\n' + newname + '\n')
    return 0


if __name__ == '__main__':
    sys.exit(main())
