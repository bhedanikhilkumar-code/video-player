#!/usr/bin/env python3
# Round 13427 (w11): the shared month card counts the watching it has.
import glob, hashlib, os, subprocess, sys
ROUND = '13427'

OLD_PUSH = """        days.push({ secs: Math.floor(stats.days[dayKey(dt)] || 0), date: dt });
"""
NEW_PUSH = """        days.push({ secs: Math.floor(stats.days[dayKey(dt)] || 0), raw: stats.days[dayKey(dt)] || 0, date: dt });
"""
OLD_SUM = """      var total = 0, best = days[0];
      days.forEach(function (d) { total += d.secs; if (d.secs > best.secs) best = d; });
"""
NEW_SUM = """      var total = 0, rawTotal = 0, best = days[0];
      days.forEach(function (d) { total += d.secs; rawTotal += d.raw; if (d.secs > best.secs) best = d; });
"""
OLD_DRAW = """      c.fillStyle = "#fff"; c.font = "800 120px " + FF; c.fillText(fmtWatch(total), 130, 520);
"""
NEW_DRAW = """      // Round 13427 (w11): the big number was the sum of the thirty days after each was floored to whole seconds, so a
      // month whose watching was under a second drew "0 sec" over the words "watched in the last 30 days" - while the panel
      // the picture is made from calls that same watching "under a minute" (round 9606: "No watching" about a day holding
      // 0.4 s was false). The week card was the same line and round 13425 gave it this rule; this is the other surface.
      // Measured through the app's own path: one play and 0.4 s of watching, the panel reads "Today: under a minute" and the
      // card drew "0 sec". The card follows the panel's rule now, on the window's own raw sum: whole seconds when it has
      // them, "under a minute" when it has watching that floors to none, and "0 sec" only for a window that really holds
      // nothing. The phrase is longer than a number, so the figure shrinks to fit the card's inner width.
      var totalW13427 = total > 0 ? total : Math.floor(rawTotal);
      var big13427 = totalW13427 > 0 ? fmtWatch(totalW13427) : (rawTotal > 0 ? T("under a minute") : fmtWatch(0));
      var bigPx13427 = 120;
      c.fillStyle = "#fff"; c.font = "800 " + bigPx13427 + "px " + FF;
      while (bigPx13427 > 48 && c.measureText(big13427).width > W - 260) { bigPx13427 -= 4; c.font = "800 " + bigPx13427 + "px " + FF; }
      c.fillText(big13427, 130, 520);
"""


def main():
    app1 = sys.argv[1] if len(sys.argv) > 1 else (glob.glob('app-1.*.js') or [''])[0]
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 3
    s = open(app1, encoding='utf8').read()
    if 'totalW13427' in s:
        print('apply: already applied')
        return 0
    for name, old in (('the day rows', OLD_PUSH), ('the window total', OLD_SUM), ('the big number', OLD_DRAW)):
        if s.count(old) != 1:
            print('apply: %s anchor appears %d times, expected 1' % (name, s.count(old)))
            return 2
    s = s.replace(OLD_PUSH, NEW_PUSH).replace(OLD_SUM, NEW_SUM).replace(OLD_DRAW, NEW_DRAW)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the month card counts the watching it has')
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
