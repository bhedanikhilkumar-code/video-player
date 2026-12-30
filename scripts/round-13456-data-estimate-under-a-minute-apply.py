#!/usr/bin/env python3
# Round 13456 (w11): the Data estimate card counts the watching it has, and my 13386 guard stops pinning a wording.
import glob, hashlib, os, subprocess, sys
ROUND = '13456'

OLD_EST = """      main.textContent = T("This month: about") + " " + fmtData(gb) + " (" + fmtWatch(secs) + " " + T("watched") + ")";
"""
NEW_EST = """      // Round 13456 (w11): this card summed the month's raw seconds and then printed the time with the app's floor, so a month
      // holding 0.4 s read "This month: about 1 MB (0 sec watched)" - the "0 sec" round 9606 called false, beside a panel that
      // says "Today: under a minute". Rounds 13425, 13427 and 13434 gave the rule to the week card, the month card and the
      // Month report; this is the card that names the month's watching and was left behind. The estimate itself keeps its own
      // 1 MB floor - that is a data guess, not a time - and only the time follows the rule.
      main.textContent = T("This month: about") + " " + fmtData(gb) + " (" + (secs >= 1 ? fmtWatch(secs) : T("under a minute")) + " " + T("watched") + ")";
"""

OLD_13386 = """assert.ok(refused && /placeholder, not a path/.test(refused),
"""
NEW_13386 = """// Round 13456 (w11): this assertion pinned the refusal's exact wording ("placeholder, not a path") and went red when a later
// land.py round made the sentence clearer - "a dash is a placeholder for an empty list, not a path". The rule is that the
// refusal says both things, not that it says them in this order, so the two ideas are asserted separately and the sentence
// can keep improving.
assert.ok(refused && /placeholder/.test(refused) && /not a path/.test(refused),
"""


def main():
    app1 = sys.argv[1] if len(sys.argv) > 1 else (glob.glob('app-1.*.js') or [''])[0]
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 3
    s = open(app1, encoding='utf8').read()
    g = open('tests/round13386-the-tag-comes-before-the-bookkeeping.test.cjs', encoding='utf8').read()
    if 'secs >= 1 ? fmtWatch(secs)' in s and '/placeholder/.test(refused)' in g:
        print('apply: already applied')
        return 0
    if s.count(OLD_EST) != 1:
        print('apply: the estimate anchor appears %d times, expected 1' % s.count(OLD_EST))
        return 2
    if g.count(OLD_13386) != 1:
        print('apply: the 13386 guard anchor appears %d times, expected 1' % g.count(OLD_13386))
        return 2
    open(app1, 'w', encoding='utf8').write(s.replace(OLD_EST, NEW_EST))
    open('tests/round13386-the-tag-comes-before-the-bookkeeping.test.cjs', 'w', encoding='utf8').write(g.replace(OLD_13386, NEW_13386))
    print('apply: the data estimate counts the watching it has, and the 13386 guard asserts the rule not the wording')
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
