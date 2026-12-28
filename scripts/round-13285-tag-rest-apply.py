#!/usr/bin/env python3
# Round 13285 (w11): the tag breakdown's column does not add up to the whole its note names either.
import glob, hashlib, os, subprocess, sys
ROUND = os.environ.get('VP_ROUND') or '13285'

ROWS_OLD = '''    return { rows: rows, taggedSecs: taggedSecs };'''
ROWS_NEW = '''    // Round ROUNDNUM (w11): the render needs the time on every tag, not only the tags with a minute of it, to say how
    // much of the note's whole the list does not draw.
    var allSecs3451 = 0;
    Object.keys(byTag).forEach(function (k) { allSecs3451 += byTag[k].s; });
    return { rows: rows, taggedSecs: taggedSecs, allSecs: allSecs3451 };'''

LOOP_OLD = '''    rows.slice(0, 10).forEach(function (r, ri) {
      var row = document.createElement("div"); row.className = "hint"; row.setAttribute("role", "listitem");
      row.textContent = r.name + " \\u00b7 " + fmtWatch(Math.floor(r.s)) + " \\u00b7 " + shareTxt8501(tgCol8501, ri);
      tagList3451.appendChild(row);
    });'''
LOOP_NEW = '''    rows.slice(0, 10).forEach(function (r, ri) {
      var row = document.createElement("div"); row.className = "hint"; row.setAttribute("role", "listitem");
      row.textContent = r.name + " \\u00b7 " + fmtWatch(Math.floor(r.s)) + " \\u00b7 " + shareTxt8501(tgCol8501, ri);
      tagList3451.appendChild(row);
    });
    // Round ROUNDNUM (w11): the note under this column names the whole time on tagged videos, and the column did not add
    // up to it - the list draws the tags with a minute or more, ten at most, so a tag under a minute (or one past the
    // tenth) left the column short of the whole with nothing to explain the difference. Round 13271 closed the same hole
    // one card above, in the channel list, with a remainder row; this is the same shape.
    // The remainder is the rest of the whole's own rounded total after the rows already printed, never a second
    // apportionment of its own: here the shares can honestly pass 100% because a video with several tags counts in each
    // of them, so the total it is the rest OF is the apportionment's, not the number 100.
    var tgPrinted3451 = 0, tgListed3451 = 0;
    rows.slice(0, 10).forEach(function (r, ri) { tgPrinted3451 += tgCol8501.pct[ri]; tgListed3451 += r.s; });
    var tgRestSecs3451 = Math.max(0, tr3451.allSecs - tgListed3451);
    if (tgRestSecs3451 > 0 && taggedSecs > 0) {
      var tgTotal3451 = Math.round(tr3451.allSecs / taggedSecs * 100);
      var tgRestPct3451 = Math.max(0, tgTotal3451 - tgPrinted3451);
      var tgRestRow3451 = document.createElement("div"); tgRestRow3451.className = "hint"; tgRestRow3451.setAttribute("role", "listitem");
      tgRestRow3451.textContent = T("Other tags") + " \\u00b7 " + fmtWatch(Math.floor(tgRestSecs3451)) + " \\u00b7 " + (tgRestPct3451 < 1 ? T("<1%") : tgRestPct3451 + "%");
      tagList3451.appendChild(tgRestRow3451);
    }'''

NOTE_KEY = '"of time on tagged videos.'
NEW_ROW = '    "Other tags": ["\u0905\u0928\u094d\u092f \u091f\u0948\u0917", "\u0a85\u0aa8\u0acd\u0aaf \u0a9f\u0ac5\u0a97"],'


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
    lines = open(app1, encoding='utf8').read().split('\n')
    hits = [i for i, l in enumerate(lines) if l.startswith('    ' + NOTE_KEY)]
    if len(hits) != 1:
        print('apply: the tag note has %d lines, expected 1' % len(hits))
        sys.exit(4)
    if any('"Other tags": [' in l for l in lines):
        print('apply: the Other tags row is already in the tree')
    else:
        lines.insert(hits[0], NEW_ROW)
        open(app1, 'w', encoding='utf8').write('\n'.join(lines))
        print('apply: the Other tags row done')
    for old, new, label in ((ROWS_OLD, ROWS_NEW, 'the all-tags total'),
                            (LOOP_OLD, LOOP_NEW, 'the rest-of-the-tags row')):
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
            sys.exit(5)
        open('index.html', 'w', encoding='utf8').write(html.replace(app1, newname))
        r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: manifest rewrite failed: ' + (r.stderr or r.stdout).strip())
            sys.exit(6)
        r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: bundles do not check out: ' + (r.stdout + r.stderr).strip())
            sys.exit(7)
        print('apply: relinked %s -> %s' % (app1, newname))
    open('/tmp/round-%s-bundle.txt' % ROUND, 'w').write(app1 + '\n' + newname + '\n')
