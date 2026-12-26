#!/usr/bin/env python3
# Round 13921 (w11): the queue length filter said it was updated when the store refused it.
import glob, hashlib, os, subprocess, sys

OLD = """        c.addEventListener("click", function () { prefs[d[2]] = o[0]; savePrefs(); paintAll(); toast(T("Length filter updated.")); });"""

NEW = """        c.addEventListener("click", function () {
          /* Round 13921 (w11): the length-filter chip wrote the value, called savePrefs() without reading what it returned,
             repainted and said "Length filter updated." savePrefs() puts prefs back to what the store holds when it refuses,
             so the chip repainted the OLD choice and the sentence claimed an update that did not happen - measured: the store
             kept 0, the Off chip stayed pressed, and the sentence arrived 7.3 s later, behind the refusal note itself. The
             write decides now, as rounds 13810, 13824, 13847, 13856, 13871, 13883, 13895 and 13903 made it decide. */
          var lenPrev13921 = prefs[d[2]];
          prefs[d[2]] = o[0];
          if (savePrefs() === false) {
            prefs[d[2]] = lenPrev13921; paintAll();
            if (typeof storageWarn === "function") storageWarn();
            return;
          }
          paintAll();
          toast(T("Length filter updated."));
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
    if 'Round 13921' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD) != 1:
        print('apply: the length-filter anchor appears %d times, expected 1' % s.count(OLD))
        return 2
    s = s.replace(OLD, NEW)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the length filter no longer says it was updated when the store refused it')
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
