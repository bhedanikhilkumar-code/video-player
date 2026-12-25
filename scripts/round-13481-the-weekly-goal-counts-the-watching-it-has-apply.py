#!/usr/bin/env python3
# Round 13481 (w11): the weekly goal counts the watching it has.
import glob, hashlib, os, subprocess, sys
ROUND = '13481'

OLD_WEEK = """    var wDow = (new Date().getDay() + 6) % 7, tw = 0;
    for (var wi = 0; wi <= wDow; wi++) tw += Math.floor(stats.days[dayKey(dayAgo(wi))] || 0);
"""
NEW_WEEK = """    // Round 13481 (w11): this line floored each day of the week before adding the days up, so a week holding 0.4 s of
    // watching summed to nothing and the goal line said "No watching" while the panel above it said "This week: under a
    // minute" about the same watching. Round 9606's rule reached the panel, its chart, the calendar and the saved files, and
    // rounds 13425, 13427, 13434 and 13456 gave it to the week card, the month card, the Month report and the Data estimate;
    // this is the last line that prints a week's watching. The week is summed in raw seconds now and floored once for the
    // figure, so a part-second week says "under a minute" and a week of whole seconds still prints its time.
    var wDow = (new Date().getDay() + 6) % 7, twRaw = 0;
    for (var wi = 0; wi <= wDow; wi++) twRaw += stats.days[dayKey(dayAgo(wi))] || 0;
    var tw = Math.floor(twRaw);
"""

OLD_LINE = """    status.textContent = T("This week") + ": " + (tw > 0 ? fmtWatchFloor8528(tw) : T("No watching")) + " / " + fmtWatch(need) + " (" + pct + "%)" + (tw >= need ? " \u00b7 " + T("Goal reached!") : "");
"""
NEW_LINE = """    status.textContent = T("This week") + ": " + (tw > 0 ? fmtWatchFloor8528(tw) : (twRaw > 0 ? T("under a minute") : T("No watching"))) + " / " + fmtWatch(need) + " (" + pct + "%)" + (tw >= need ? " \u00b7 " + T("Goal reached!") : "");
"""


def main():
    app1 = sys.argv[1] if len(sys.argv) > 1 else (glob.glob('app-1.*.js') or [''])[0]
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 3
    s = open(app1, encoding='utf8').read()
    if 'var tw = Math.floor(twRaw);' in s and 'twRaw > 0 ? T("under a minute")' in s:
        print('apply: already applied')
        return 0
    if s.count(OLD_WEEK) != 1:
        print('apply: the week-sum anchor appears %d times, expected 1' % s.count(OLD_WEEK))
        return 2
    if s.count(OLD_LINE) != 1:
        print('apply: the goal-line anchor appears %d times, expected 1' % s.count(OLD_LINE))
        return 2
    s = s.replace(OLD_WEEK, NEW_WEEK).replace(OLD_LINE, NEW_LINE)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the weekly goal counts the watching it has')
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
