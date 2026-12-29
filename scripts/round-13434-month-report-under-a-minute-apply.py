#!/usr/bin/env python3
# Round 13434 (w11): the month report counts the watching it has, instead of denying it.
import glob, hashlib, os, subprocess, sys
ROUND = '13434'

OLD_LOOP = """      var secs = [], total = 0, watched = 0, bestI = -1, bestTies8551 = [];
      for (var k = 1; k <= last; k++) {
        var sv = Math.floor(stats.days[dayKey(new Date(y, m, k))] || 0);
        secs.push(sv); total += sv; if (sv > 0) watched++;
"""
NEW_LOOP = """      var secs = [], rawSecs = [], total = 0, rawTotal = 0, watched = 0, bestI = -1, bestTies8551 = [];
      for (var k = 1; k <= last; k++) {
        var rawSv = stats.days[dayKey(new Date(y, m, k))] || 0;
        var sv = Math.floor(rawSv);
        secs.push(sv); rawSecs.push(rawSv); total += sv; rawTotal += rawSv; if (sv > 0) watched++;
"""

OLD_REFUSE = """      if (total <= 0) { toast(T("No watching this month yet."), 2200, { now: true }); return; }
"""
NEW_REFUSE = """      // Round 13434 (w11): the report refused on the sum of the month's days after each was floored to whole seconds, so a
      // device holding 0.4 s this month was told "No watching this month yet." - it denied the watching, while the panel above
      // it read "Today: under a minute". Round 9606 put that rule on the panel, its chart, the calendar and the saved files,
      // and rounds 13425 and 13427 gave it to the week and month cards; a surface that refuses to draw is worse than one that
      // draws a zero. The month's own raw sum decides now, and the lines below say "under a minute" for watching that floors
      // to none instead of claiming there was none.
      if (total <= 0 && !(rawTotal > 0)) { toast(T("No watching this month yet."), 2200, { now: true }); return; }
"""

OLD_TOTAL = """      lines.push(T("Total watched") + ": " + fmtWatch(total));
"""
NEW_TOTAL = """      var totalW13434 = total > 0 ? total : Math.floor(rawTotal);
      lines.push(T("Total watched") + ": " + (totalW13434 > 0 ? fmtWatch(totalW13434) : T("under a minute")));
"""

OLD_BEST = """      var bestSecs8551 = bestI >= 0 ? secs[bestI] : 0;
      lines.push(bestTies8551.length > 1
        ? (bestTies8551.length > 3
            ? T("Best days:") + " " + bestTies8551.length + " " + T("days") + " (" + fmtWatch(bestSecs8551) + " " + T("each") + ")"
            : T("Best days:") + " " + bestTies8551.map(dl).join(", ") + " (" + fmtWatch(bestSecs8551) + " " + T("each") + ")")
        : T("Best day:") + " " + dl(bestI + 1) + " \\u00b7 " + fmtWatch(bestSecs8551));
"""
NEW_BEST = """      var bestSecs8551 = bestI >= 0 ? secs[bestI] : 0;
      // Round 13434 (w11): a month whose only watching is under a second has no day holding a whole second, and once the
      // report stopped refusing that month this line named day zero of it - "Best day: 0 · 0 sec". The panel and the month
      // card both leave the line out when no day holds a second; the report leaves it out too.
      if (bestI >= 0) lines.push(bestTies8551.length > 1
        ? (bestTies8551.length > 3
            ? T("Best days:") + " " + bestTies8551.length + " " + T("days") + " (" + fmtWatch(bestSecs8551) + " " + T("each") + ")"
            : T("Best days:") + " " + bestTies8551.map(dl).join(", ") + " (" + fmtWatch(bestSecs8551) + " " + T("each") + ")")
        : T("Best day:") + " " + dl(bestI + 1) + " \\u00b7 " + fmtWatch(bestSecs8551));
"""

OLD_WEEK_SUM = """        var dow = (new Date(y, m, start).getDay() + 6) % 7, end = Math.min(last, start + (6 - dow)), sub = 0;
        for (var q = start; q <= end; q++) sub += secs[q - 1];
"""
NEW_WEEK_SUM = """        var dow = (new Date(y, m, start).getDay() + 6) % 7, end = Math.min(last, start + (6 - dow)), sub = 0, rawSub = 0;
        for (var q = start; q <= end; q++) { sub += secs[q - 1]; rawSub += rawSecs[q - 1]; }
"""

OLD_WEEK_PUSH = """        lines.push(dl(wStart7621) + (end > wStart7621 ? " - " + dl(end) : "") + ": " + (sub > 0 ? fmtWatch(sub) : (stats.firstDay && dayKey(new Date(y, m, end)) < stats.firstDay ? T("not tracked yet") : T("No watching"))));
"""
NEW_WEEK_PUSH = """        lines.push(dl(wStart7621) + (end > wStart7621 ? " - " + dl(end) : "") + ": " + (sub > 0 ? fmtWatch(sub) : (rawSub > 0 ? T("under a minute") : (stats.firstDay && dayKey(new Date(y, m, end)) < stats.firstDay ? T("not tracked yet") : T("No watching")))));
"""

OLD_DAY = """      for (var d2 = 1; d2 <= last; d2++) lines.push(new Date(y, m, d2).toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" }) + ": " + statsDayWords3476(dayKey(new Date(y, m, d2)), secs[d2 - 1]));
"""
NEW_DAY = """      for (var d2 = 1; d2 <= last; d2++) lines.push(new Date(y, m, d2).toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" }) + ": " + statsDayWords3476(dayKey(new Date(y, m, d2)), secs[d2 - 1], rawSecs[d2 - 1]));
"""


def main():
    app1 = sys.argv[1] if len(sys.argv) > 1 else (glob.glob('app-1.*.js') or [''])[0]
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 3
    s = open(app1, encoding='utf8').read()
    if 'totalW13434' in s:
        print('apply: already applied')
        return 0
    for name, old in (('the month rows', OLD_LOOP), ('the refusal', OLD_REFUSE), ('the total line', OLD_TOTAL),
                      ('the best day', OLD_BEST), ('the week sum', OLD_WEEK_SUM), ('the week line', OLD_WEEK_PUSH),
                      ('the day rows', OLD_DAY)):
        if s.count(old) != 1:
            print('apply: %s anchor appears %d times, expected 1' % (name, s.count(old)))
            return 2
    for old, new in ((OLD_LOOP, NEW_LOOP), (OLD_REFUSE, NEW_REFUSE), (OLD_TOTAL, NEW_TOTAL), (OLD_BEST, NEW_BEST),
                     (OLD_WEEK_SUM, NEW_WEEK_SUM), (OLD_WEEK_PUSH, NEW_WEEK_PUSH), (OLD_DAY, NEW_DAY)):
        s = s.replace(old, new)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the month report counts the watching it has')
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
