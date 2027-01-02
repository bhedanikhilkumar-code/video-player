#!/usr/bin/env python3
"""Round <N> (w31): every day chip resolves the day at the press, not at the paint."""
import hashlib, io, os, re, sys

MARKER = 'histDayIdsNowD45'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-a-day-chip-resolves-the-day-at-the-press.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-daysnap-guard.tpl.cjs'

HELPER = """  /* Round {N} (w31): every chip on a history day heading carried the ids the heading was painted with, so a row that
     reached the list after that paint was left out of a chip named after the whole day - measured on the tip with 25
     rows in the store, the size at 20 and 390x844: the heading knew 16, the list drew 20, Save day as playlist saved
     16 and said 16 while the day held 25. The day's ids are resolved at the press now, from the list the app keeps
     (lib.hist) and the rows the size set aside, by the label the chip carries - one place for Queue, Clear, Copy and
     Save day as playlist. */
  function histDayIdsNowD45(seed, lab) {
    var out = [], seen = {};
    function add(id) { if (id && !seen[id]) { seen[id] = 1; out.push(id); } }
    (seed || []).forEach(add);
    if (lab && typeof histDayLabel === "function") {
      lib.hist.forEach(function (x) { if (x && x.id && typeof x.ts === "number" && histDayLabel(x.ts) === lab) add(x.id); });
      if (typeof histHeldNow395 === "function") histHeldNow395().forEach(function (x) { if (x && x.id && typeof x.ts === "number" && histDayLabel(x.ts) === lab) add(x.id); });
    }
    /* The device holds rows the list has already set aside; they are the day's too. */
    try {
      var stD45 = JSON.parse(localStorage.getItem("vp-library.v1") || "{}");
      (stD45 && Array.isArray(stD45.hist) ? stD45.hist : []).forEach(function (x) { if (x && x.id && typeof x.ts === "number" && lab && histDayLabel(x.ts) === lab) add(x.id); });
    } catch (eD45) {}
    return out;
  }
""".replace('{N}', NUM)

PAIRS = [
  # the queue chip already carries its label and its own held-rows logic (round 16674); only the snapshot is left
  ('function histDayQueue() {\n    var ids = (this._ids || []).slice(), added = 0, skipped = 0, full7414 = 0;',
   'function histDayQueue() {\n    var ids = histDayIdsNowD45(this._ids, this._lab), added = 0, skipped = 0, full7414 = 0;',
   'Queue this day'),
  ('function histDayClear() {\n    var ids = histDayShown15066(this._ids || []);',
   'function histDayClear() {\n    var ids = histDayShown15066(histDayIdsNowD45(this._ids, this._lab));',
   'Clear this day'),
  ('function histDayCopy() {\n    var ids = histDayShown15066(this._ids || []);',
   'function histDayCopy() {\n    var ids = histDayShown15066(histDayIdsNowD45(this._ids, this._lab));',
   'Copy this day'),
  ('function histDayToPlaylist() {\n    var ids = histDayShown15066(this._ids || []);',
   'function histDayToPlaylist() {\n    var ids = histDayShown15066(histDayIdsNowD45(this._ids, this._lab));',
   'Save day as playlist'),
  ('    var items = [];\n    ids.forEach(function (id) { var hi = findIn(lib.hist, id); if (hi >= 0) items.push({ id: id, title: lib.hist[hi].title || "" }); });',
   '    var items = [];\n    /* A row the device holds but the list no longer draws is still the day\'s: its title comes from the store. */\n    var stTitleD45 = {};\n    try { var stT45 = JSON.parse(localStorage.getItem("vp-library.v1") || "{}"); (stT45 && Array.isArray(stT45.hist) ? stT45.hist : []).forEach(function (x) { if (x && x.id) stTitleD45[x.id] = x.title || ""; }); } catch (eT45) {}\n    ids.forEach(function (id) { var hi = findIn(lib.hist, id); items.push({ id: id, title: (hi >= 0 && lib.hist[hi].title) || stTitleD45[id] || titleFor(id) || "" }); });',
   'playlist items title fallback'),
  ('function histDayShown15066(ids) {',
   HELPER + '  function histDayShown15066(ids) {',
   'helper'),
]

def read(p): return io.open(p, encoding='utf-8').read()
def write(p, t):
    d = os.path.dirname(p)
    if d: os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)

html = read('index.html')
named = re.search(r'src="(app-1\.[a-f0-9]+\.js)"', html)
if not named: raise SystemExit('round %s: index.html names no app-1 bundle' % NUM)
old = named.group(1)
if not os.path.exists(old): raise SystemExit('round %s: index.html names %s but the tree does not carry it' % (NUM, old))
s = read(old)
if MARKER in s:
    print('round %s: %s already carries this round - nothing to do' % (NUM, old)); raise SystemExit(0)
for a, b, what in PAIRS:
    if s.count(a) != 1: raise SystemExit('round %s: anchor for %s matched %d times' % (NUM, what, s.count(a)))
    s = s.replace(a, b)
write(old, s)
new = 'app-1.' + hashlib.sha1(s.encode('utf-8')).hexdigest()[:10] + '.js'
os.rename(old, new)
write('index.html', html.replace(old, new))
if os.path.exists('scripts/bundles.manifest'):
    write('scripts/bundles.manifest', read('scripts/bundles.manifest').replace(old, new))
if os.path.exists(TEMPLATE):
    write(GUARD, read(TEMPLATE).replace('%NUM%', NUM))
print('round %s: patched %s -> %s, guard %s' % (NUM, old, new, GUARD))
