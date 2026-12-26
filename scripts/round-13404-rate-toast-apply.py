#!/usr/bin/env python3
# Round 13404 (w11): the after-finishing card's confirmation names the video it rated.
import glob, hashlib, os, subprocess, sys
ROUND = '13404'

OLD = """          toast(T("Rating saved: ") + n + "/5"); hide();"""
NEW = """          // Round 13404 (w11): the card names the video it rates, and then it closes - so the confirmation that replaces it has
          // to name that video too. Since 13364 the card can outlive its video by up to 20 s (autoplay advances, or the
          // person starts something else), and by the time this tap lands they are watching a different video: "Rating
          // saved: 4/5" alone does not say which video got the rating, and the card that did say it is already gone.
          var nmSaved = (typeof titleFor === "function" && titleFor(id)) || id;
          toast(T("Rating saved: ") + n + "/5 - " + nmSaved); hide();"""


def main():
    app1 = sys.argv[1] if len(sys.argv) > 1 else (glob.glob('app-1.*.js') or [''])[0]
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 3
    s = open(app1, encoding='utf8').read()
    if 'nmSaved' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD) != 1:
        print('apply: the toast anchor appears %d times, expected 1' % s.count(OLD))
        return 2
    open(app1, 'w', encoding='utf8').write(s.replace(OLD, NEW))
    print('apply: the confirmation names the video')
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
