#!/usr/bin/env python3
# Round 13810 (w11): the rewind chip says the setting it could not save.
import glob, hashlib, os, subprocess, sys

OLD = """      b.addEventListener("click", function () {
        cur = n;
        try { localStorage.setItem(KEY, String(n)); } catch (e) {}
        toast(T("Rewind on resume: ") + n + "s"); paint();
      });"""

NEW = """      b.addEventListener("click", function () {
        /* Round 13810 (w11): the chip set cur, wrote the store inside a try/catch with an empty catch, and then said
           "Rewind on resume: 30s" and painted itself active whatever happened. With the store refusing, the person was
           told a setting that a reload took away - measured: the store kept nothing, the chip read 30s, and the only
           note was the claim. The write decides now, the way rounds 8267, 11806 and 295 made it decide elsewhere: on a
           refused write the app says its own storage sentence and the chip stays on the value the store still holds. */
        var prev13810 = cur;
        try { localStorage.setItem(KEY, String(n)); } catch (e) {
          if (typeof storageWarn === "function") storageWarn();
          cur = prev13810; paint(); return;
        }
        cur = n;
        toast(T("Rewind on resume: ") + n + "s"); paint();
      });"""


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
    if 'prev13810' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD) != 1:
        print('apply: the chip anchor appears %d times, expected 1' % s.count(OLD))
        return 2
    s = s.replace(OLD, NEW)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the rewind chip no longer claims a setting the store refused')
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
