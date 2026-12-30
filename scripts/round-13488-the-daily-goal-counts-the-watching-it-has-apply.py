#!/usr/bin/env python3
# Round 13488 (w11): the daily goal counts the watching it has.
import glob, hashlib, os, subprocess, sys
ROUND = '13488'

OLD_DAY = """    var today = Math.floor(stats.days[dayKey(new Date())] || 0), need = g * 60;
"""
NEW_DAY = """    // Round 13488 (w11): this line floored today's seconds before it asked whether the day held anything, so a day holding
    // 0.4 s of watching read "Today's goal: No watching / 15 min (0%)" while the Today line right above it read "Today: under
    // a minute" about the same watching. Round 9606's rule reached the panel, its chart, the calendar and the saved files, and
    // rounds 13425, 13427, 13434, 13456 and 13481 gave it to the week card, the month card, the Month report, the Data
    // estimate and the weekly goal line; this is the daily goal line, the last surface of the pair. The day is read in raw
    // seconds and floored once for the figure, so a part-second day says "under a minute" and a day of whole seconds still
    // prints its time. The percentage and the reached test keep using the floored figure, the same rule rounds 7518 and 8528
    // set on this line.
    var todayRaw = stats.days[dayKey(new Date())] || 0, today = Math.floor(todayRaw), need = g * 60;
"""

OLD_LINE = """    status.textContent = T("Today's goal") + ": " + (today > 0 ? fmtWatchFloor8528(today) : T("No watching")) + " / " + fmtWatch(need) + " (" + pct + "%)" + (today >= need ? " \\u00b7 " + T("Goal reached!") : "")"""
NEW_LINE = """    status.textContent = T("Today's goal") + ": " + (today > 0 ? fmtWatchFloor8528(today) : (todayRaw > 0 ? T("under a minute") : T("No watching"))) + " / " + fmtWatch(need) + " (" + pct + "%)" + (today >= need ? " \\u00b7 " + T("Goal reached!") : "")"""


def main():
    # Round 13488 (w11): the bundle this round edits is the one index.html names, not the first app-1.*.js the directory
    # happens to list - a stale untracked bundle from an earlier prep sorted first and the apply edited it instead, so the
    # page kept loading the old file and the guard failed on a tree that already carried the fix.
    named = ''
    try:
        html = open('index.html', encoding='utf8').read()
        for cand in sorted(glob.glob('app-1.*.js')):
            if cand in html:
                named = cand
                break
    except OSError:
        named = ''
    app1 = sys.argv[1] if len(sys.argv) > 1 else (named or (sorted(glob.glob('app-1.*.js')) or [''])[0])
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 3
    s = open(app1, encoding='utf8').read()
    if 'var todayRaw = stats.days' in s and 'todayRaw > 0 ? T("under a minute")' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD_DAY) != 1:
        print('apply: the day anchor appears %d times, expected 1' % s.count(OLD_DAY))
        return 2
    if s.count(OLD_LINE) != 1:
        print('apply: the goal-line anchor appears %d times, expected 1' % s.count(OLD_LINE))
        return 2
    s = s.replace(OLD_DAY, NEW_DAY).replace(OLD_LINE, NEW_LINE)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the daily goal counts the watching it has')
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
