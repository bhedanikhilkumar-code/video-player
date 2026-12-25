#!/usr/bin/env python3
# Round ROUNDNUM (w11): the Rate backlog card's counter counted favourites only while the list under it draws favourites and
# history, so the card could say the backlog was clear directly above the backlog.
import glob, hashlib, os, subprocess, sys
ROUND = os.environ.get('VP_ROUND') or 'NNNNN'

OLD = '''      $("rbCount").textContent = favN ? favR + "/" + favN + " " + T(favN === 1 ? "of your favourite is rated" : "of your favourites are rated") : "";'''
NEW = '''      // Round ROUNDNUM (w11): this counter counted favourites only, while the list under it draws favourites AND history -
      // so a card with one rated favourite and three unrated history videos read "1/1 of your favourite is rated" over three
      // videos asking for stars. That is a sentence saying the backlog is clear, printed above the backlog. It names the pile
      // the list draws first, and keeps the favourites figure beside it in its own words.
      var rbBack = todo.length ? (todo.length === 1 ? T("1 video has no rating yet") : T("{n} videos have no rating yet").replace("{n}", todo.length)) : "";
      var rbFav = favN ? favR + "/" + favN + " " + T(favN === 1 ? "of your favourite is rated" : "of your favourites are rated") : "";
      $("rbCount").textContent = rbBack ? (rbFav ? rbBack + " \\u00b7 " + rbFav : rbBack) : rbFav;'''

ROWS_OLD = '''    "Rate backlog": ["\u092c\u093f\u0928\u093e \u0930\u0947\u091f\u093f\u0902\u0917 \u0935\u093e\u0932\u0947 \u0935\u0940\u0921\u093f\u092f\u094b", "\u0ab0\u0ac7\u0a9f\u0abf\u0a82\u0a97 \u0ab5\u0a97\u0ab0\u0aa8\u0abe \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb"],'''
ROWS_NEW = ROWS_OLD + '''
    "1 video has no rating yet": ["1 \u0935\u0940\u0921\u093f\u092f\u094b \u092c\u093f\u0928\u093e \u0930\u0947\u091f\u093f\u0902\u0917 \u0915\u0947 \u0939\u0948", "1 \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb \u0ab0\u0ac7\u0a9f\u0abf\u0a82\u0a97 \u0ab5\u0a97\u0ab0\u0aa8\u0acb \u0a9b\u0ac7"],
    "{n} videos have no rating yet": ["{n} \u0935\u0940\u0921\u093f\u092f\u094b \u092c\u093f\u0928\u093e \u0930\u0947\u091f\u093f\u0902\u0917 \u0915\u0947 \u0939\u0948\u0902", "{n} \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb \u0ab0\u0ac7\u0a9f\u0abf\u0a82\u0a97 \u0ab5\u0a97\u0ab0\u0aa8\u0abe \u0a9b\u0ac7"],'''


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
    for old, new, label in ((ROWS_OLD, ROWS_NEW, 'the two counter sentences'),
                            (OLD, NEW, 'the counter that names the pile the list draws')):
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
