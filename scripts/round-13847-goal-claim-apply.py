#!/usr/bin/env python3
# Round 13847 (w11): the goal chips said the goal they could not save.
import glob, hashlib, os, subprocess, sys

DAILY_OLD = """      b.addEventListener("click", function () { prefs.goalMin = v; savePrefs(); goalRender(); if (typeof toast === "function") toast(v === 0 ? T("Daily goal off") : T("Daily goal set") + ": " + v + " " + T("min")); });"""

DAILY_NEW = """      b.addEventListener("click", function () {
        /* Round 13847 (w11): the chip set the goal, called savePrefs() without reading what it returned, repainted and said
           "Daily goal set: 60 min". With the store refusing, measured: the store kept 0, the chip painted Off, a reload
           showed 0, and the line carried both the false claim and the refusal at once. The write decides now, the way rounds
           13810 and 13824 made it decide on their controls. */
        var prevGoal13847 = prefs.goalMin;
        prefs.goalMin = v;
        if (savePrefs() === false) {
          prefs.goalMin = prevGoal13847; goalRender();
          if (typeof storageWarn === "function") storageWarn();
          return;
        }
        goalRender();
        if (typeof toast === "function") toast(v === 0 ? T("Daily goal off") : T("Daily goal set") + ": " + v + " " + T("min"));
      });"""

WEEK_OLD = """      b.addEventListener("click", function () { prefs.weekGoalMin = v; savePrefs(); wgoalRender(); if (typeof toast === "function") toast(v === 0 ? T("Weekly goal off") : T("Weekly goal set") + ": " + (v / 60) + " " + T("hours")); });"""

WEEK_NEW = """      b.addEventListener("click", function () {
        /* Round 13847 (w11): the weekly chip carried the same unread savePrefs() and the same claim; it takes the same repair. */
        var prevWeek13847 = prefs.weekGoalMin;
        prefs.weekGoalMin = v;
        if (savePrefs() === false) {
          prefs.weekGoalMin = prevWeek13847; wgoalRender();
          if (typeof storageWarn === "function") storageWarn();
          return;
        }
        wgoalRender();
        if (typeof toast === "function") toast(v === 0 ? T("Weekly goal off") : T("Weekly goal set") + ": " + (v / 60) + " " + T("hours"));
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
    if 'prevGoal13847' in s:
        print('apply: already applied')
        return 0
    for name, anchor in (('daily', DAILY_OLD), ('weekly', WEEK_OLD)):
        if s.count(anchor) != 1:
            print('apply: the %s anchor appears %d times, expected 1' % (name, s.count(anchor)))
            return 2
    s = s.replace(DAILY_OLD, DAILY_NEW).replace(WEEK_OLD, WEEK_NEW)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the goal chips no longer claim a goal the store refused')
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
