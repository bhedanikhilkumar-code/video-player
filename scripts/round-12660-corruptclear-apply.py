#!/usr/bin/env python3
"""Round 12660 (worker 19): clearing a recovered copy says it is the only copy, and that a backup does not carry it.

The storage card lists recovered copies as "Recovered copy - <store>" and arms them with the plain second tap, under a hint that
says "Clearing is permanent - export a backup first". For this row that advice is wrong: a recovered copy is the only copy of data
the app could not read, and the backup does not include it (round 12578 made the backup say so).

Measured: the row arms as "Tap again to clear" with the generic hint. It now arms as "Tap again to clear for good" and the line
says what is lost and that a backup will not save it."""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


must('        var rpStore12487 = it[0] === "vp-restorepoints.v1";',
     '        var rpStore12487 = it[0] === "vp-restorepoints.v1";\n'
     '        // Round 12660 (worker 19): a recovered copy is the only copy of data the app could not read, and the card\'s own hint\n'
     '        // tells the person to export a backup first - which does not carry it.\n'
     '        var corrupt12660 = it[0].indexOf("vp-corrupt-") === 0;',
     'the store test')

must('cl.textContent = armed ? ((listStore12473 || rpStore12487) ? T("Tap again to clear for good") : T("Tap again to clear")) : T("Clear");',
     'cl.textContent = armed ? ((listStore12473 || rpStore12487 || corrupt12660) ? T("Tap again to clear for good") : T("Tap again to clear")) : T("Clear");',
     'the chip label')

must('cl.setAttribute("aria-label", (armed ? ((listStore12473 || rpStore12487) ? T("Tap again to clear for good") : T("Tap again to clear")) + " " : T("Clear {k}").replace("{k}", "")) .trim() + " " +',
     'cl.setAttribute("aria-label", (armed ? ((listStore12473 || rpStore12487 || corrupt12660) ? T("Tap again to clear for good") : T("Tap again to clear")) + " " : T("Clear {k}").replace("{k}", "")) .trim() + " " +',
     'the accessible name')

must('            if (rpStore12487 && hint) hint.textContent = T("Clearing this removes every restore point - the copies that make a restore undoable.");',
     '            if (corrupt12660 && hint) hint.textContent = T("This is the only copy of data the app could not read, and a backup does not include it - copy it out first if you want to keep it.");\n'
     '            else if (rpStore12487 && hint) hint.textContent = T("Clearing this removes every restore point - the copies that make a restore undoable.");',
     'the card line')

must('    "Clearing this removes every restore point',
     '    "This is the only copy of data the app could not read, and a backup does not include it - copy it out first if you want to keep it.": ["यह उस डेटा की अकेली कॉपी है जिसे ऐप पढ़ नहीं सका, और बैकअप में यह शामिल नहीं है - रखना है तो पहले इसे बाहर कॉपी करें.", "આ એ ડેટાની એકમાત્ર નકલ છે જે એપ વાંચી શકી નહીં, અને બૅકઅપમાં આ સામેલ નથી - રાખવું હોય તો પહેલાં તેને બહાર કૉપી કરો."],\n'
     '    "Clearing this removes every restore point',
     'the message table')


NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round 12660 - clearing a recovered copy says what it is"
NOTE_TEXT = NOTE_HEAD + """

The storage card lists recovered copies as "Recovered copy - <store>" and armed them with the plain second tap, under a hint that
says "Clearing is permanent - export a backup first". For this row that advice is wrong twice over: a recovered copy is the only
copy of data the app could not read, and a backup does not carry it - round 12578 made the backup say so in its own words.

Measured: the row armed as "Tap again to clear" with the generic hint.

It now arms as "Tap again to clear for good", in the label and the accessible name, and the line says "This is the only copy of
data the app could not read, and a backup does not include it - copy it out first if you want to keep it." Every other row keeps
its own wording.

Proved by driving it: tests/round12660-clearing-a-recovered-copy-says-what-it-is.browser.cjs puts a recovered copy on the device,
arms its row, and asserts the label, the accessible name and both halves of the line; then arms a settings row and asserts the
plain second tap and none of this wording. On the tree before this round it fails by name with "Tap again to clear".

### What this round cost, so the next lane does not pay for it

- A claiming call whose output is cut still claims. `land.py --number | head -1` dropped the number line behind a warning
  line, the claim was created anyway, and the number was consumed in silence - litter in the ledger that reads exactly like a
  held round. Write the whole output to a file and take the number out of the file.
- A bundle round's gate needs `VP_NODE_PATH` on both halves (here `/home/sandbox/pw/node_modules`). Without it land.py aborts
  with "playwright is not loadable" before the test and the page-load guard run, and it looks in the repo's node_modules and a
  few fixed paths, not the lane's own.
- A round of this shape is about 240 s of work against a 120 s shell. `--gate-only` then `--from-gate`, each under nohup with
  the log read afterwards, finished both here (94 s and 100 s). Another lane's nohup landing was cut when its call ended, so
  nohup is no guarantee either way: after any cut, check main for your own commit.
"""
_note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in _note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(_note.rstrip('\n') + '\n\n' + NOTE_TEXT)

# The lane-note index carries each lane's section count and the total across every lane, and a lane that appends a section
# raises both (docs/lane-notes.md says so). This lane had no row in that table at all, so the round adds one. The count is read
# from the file rather than assumed, because other rounds land between this one's prep and its commit.
IDX_PATH = 'docs/lane-notes.md'
import re as _re
_secs = sum(1 for _line in open(NOTE_PATH, encoding='utf-8') if _line.startswith('## '))
_idx = open(IDX_PATH, encoding='utf-8').read()
_row = _re.compile(r'(\| \[w19\.md\]\(lane-notes/w19\.md\) \| )(\d+)( \|)')
_tot = _re.compile(r'(\d+)( sections in all)')
_m = _row.search(_idx)
_t = _tot.search(_idx)
if not _t:
    sys.exit('apply: the lane-note index has no total line to raise')
_delta = 0
if _m:
    _old = int(_m.group(2))
    _idx = _row.sub(lambda mm: mm.group(1) + str(_secs) + mm.group(3), _idx, count=1)
    _delta = _secs - _old
else:
    _sep = _idx.index('| --- | --- | --- |') + len('| --- | --- | --- |\n')
    _new_row = ('| [w19.md](lane-notes/w19.md) | %d | Multi-tab and data integrity: what a store the app could not read is '
                'kept as and what clearing it costs, the backup that names what it leaves out, the rollbacks that put both '
                'stores back, and the traps this lane paid for. |\n' % _secs)
    _idx = _idx[:_sep] + _new_row + _idx[_sep:]
    _delta = 1
_idx = _tot.sub(lambda mm: str(int(mm.group(1)) + _delta) + mm.group(2), _idx, count=1)
open(IDX_PATH, 'w', encoding='utf-8').write(_idx)
print('lane-note index: w19 at %d sections, total %+d' % (_secs, _delta))

name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
open(name, 'w', encoding='utf-8').write(s)
if name != src:
    h = open('index.html', encoding='utf-8').read()
    if '<script src="%s"></script>' % src not in h:
        sys.exit('apply: index.html does not point at %s' % src)
    h = h.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    open('index.html', 'w', encoding='utf-8').write(h)
    os.remove(src)
print('applied the recovered-copy clear round ->', name)
