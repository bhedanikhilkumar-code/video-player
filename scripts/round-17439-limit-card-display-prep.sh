#!/bin/sh
# Round $N (limit card): the daily-limit card is displayed inside a full-screen element, in both orders.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N="${VP_NUM:-17439}"
GUARD="tests/round${N}-the-limit-card-shows-in-full-screen.browser.cjs"
PREP="scripts/round-$N-limit-card-display-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
OLDB1=$(git ls-files 'app-1.*.js')
BASE_CHK=$(git rev-parse HEAD)
if git cat-file -e "$BASE_CHK:$OLDB1" 2>/dev/null && git show "$BASE_CHK:$OLDB1" | grep -q "Round $N (limit card display)"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
python3 - "$N" <<'PYKQ'
import hashlib, os, re, sys
N = sys.argv[1]
html = open('index.html', encoding='utf-8').read()
man = open('scripts/bundles.manifest', encoding='utf-8').read()

def bundle_name(n):
    m = re.search(r'app-%d\.([0-9a-f]{10})\.js' % n, html)
    if not m:
        raise SystemExit('prep: index.html names no app-%d bundle' % n)
    return 'app-%d.%s.js' % (n, m.group(1))

old = bundle_name(1)
src = open(old, encoding='utf-8', newline='').read()
marker = 'Round %s (limit card display)' % N
if marker in src:
    print('prep: already - app-1 already carries the round')
else:
    rule_old = '#vpLimit{position:fixed;inset:auto;bottom:80px;'
    rule_new = '#vpLimit{display:block;position:fixed;inset:auto;bottom:80px;'
    if src.count(rule_old) != 1:
        raise SystemExit('prep: the #vpLimit rule is not where this round expects it (%d hits)' % src.count(rule_old))
    note = ('/* %s (limit card display): the card keeps popover="manual" and round 17300 stopped calling showPopover inside a\n'
            '       full-screen element - but #vpLimit\'s own rule set position and size and no display, so the user-agent rule for a\n'
            '       popover that is not open (display:none) won and the card was not on screen at all while the video paused.\n'
            '       One author declaration outranks that rule; the card is only in the DOM while it is open, so nothing else moves. */\n  ') % marker
    src = src.replace(rule_old, rule_new)
    # put the note just above the __vpAddStyle line that carries the rule
    i = src.find('__vpAddStyle("#vpLimit{display:block;')
    if i < 0:
        raise SystemExit('prep: could not find the style call to annotate')
    j = src.rfind('\n', 0, i) + 1
    src = src[:j] + note + src[j:]
    data = src.encode('utf-8')
    new = 'app-1.%s.js' % hashlib.sha1(data).hexdigest()[:10]
    open(new, 'w', encoding='utf-8', newline='').write(src)
    if new != old:
        os.remove(old)
        html = html.replace(old, new)
        man = re.sub(r'app-1\.[0-9a-f]{10}\.js', new, man)
        open('index.html', 'w', encoding='utf-8', newline='').write(html)
        open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='').write(man)
    # a stray bundle from an earlier attempt is a second app-1 in the tree, and the landing refuses that
    import glob
    for f in glob.glob('app-1.*.js'):
        if f not in (new, old):
            os.remove(f)
            print('prep: removed the stray bundle %s' % f)
    print('prep: #vpLimit carries display:block, bundle %s -> %s' % (old, new))
PYKQ
cat > "$GUARD" <<'GUARD_EOF_LIMIT'
/* Round $N (downloader): the daily-limit card is displayed inside a full-screen element, in both orders.
   Measured on the base 2026-01-01 06:26-06:34 IST: the card carries popover="manual", the app only calls showPopover
   outside full screen (round 17300), and #vpLimit's own rule set position/size but no display - so the user-agent rule
   for a popover that is not open won and the card was display:none, 0x0, with the video paused behind it. */
const assert = require('assert');
const KEY = 'vp-stats.v1';
const seedOver = (p) => p.evaluate(({ KEY }) => {
  const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.dailyLimit = 30; pr.eyeRest = 0;
  localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  const st = JSON.parse(localStorage.getItem(KEY) || '{}');
  const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  st.total = 1900; st.plays = 0; st.videos = {}; st.days = {}; st.days[k] = 1900; localStorage.removeItem('vp-dlim-grant.v1');
  localStorage.setItem(KEY, JSON.stringify(st));
}, { KEY });
const cardState = (p) => p.evaluate(() => {
  const c = document.getElementById('vpLimit');
  if (!c) return { open: false };
  const b = c.querySelector('[data-a="more"]'); const r = b.getBoundingClientRect(); const cr = c.getBoundingClientRect();
  const cs = getComputedStyle(c); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { open: true, display: cs.display, card: [Math.round(cr.width), Math.round(cr.height)],
    chip: [Math.round(r.width), Math.round(r.height)],
    hit: hit ? (hit.className || hit.id || hit.tagName) : null,
    fsEl: document.fullscreenElement ? (document.fullscreenElement.id || document.fullscreenElement.tagName) : null };
});
require('./round445-harness.cjs')(async ({ p, boot, pick, files, errors }) => {
  const ready = async () => {
    await seedOver(p);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
    await pick([files[0]]); await p.waitForTimeout(600);
    await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 8; try { v.play(); } catch (e) {} });
  };
  const waitCard = async () => {
    for (let i = 0; i < 60; i++) { if (await p.evaluate(() => !!document.getElementById('vpLimit'))) return true; await p.waitForTimeout(250); }
    return false;
  };
  await boot();

  // Order A, the card opens outside full screen: it is displayed and its chip takes the tap.
  await ready();
  assert.equal(await waitCard(), true, 'the card opened outside full screen');
  const a = await cardState(p);
  assert.ok(a.card[0] > 0 && a.card[1] > 0, `the card has a box (${JSON.stringify(a.card)})`);
  assert.ok(String(a.hit).indexOf('chip') >= 0, `its chip is what a tap lands on outside full screen (${a.hit})`);
  await p.evaluate(() => document.querySelector('#vpLimit [data-a="more"]').click()); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => !!document.getElementById('vpLimit')), false, 'the answer closed the card');
  assert.ok(await p.evaluate(() => !!localStorage.getItem('vp-dlim-grant.v1')), 'and the extra time was granted');

  // Order A2, full screen first and then the card opens - the order a person actually meets.
  await ready();
  await p.evaluate(() => document.getElementById('lpFullBtn').click()); await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => document.fullscreenElement ? document.fullscreenElement.id : null), 'lpFullWrap', 'premise: the wrapper is full screen');
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); if (v.paused) { try { v.play(); } catch (e) {} } }); await p.waitForTimeout(400);
  console.log('A2 state:', JSON.stringify(await p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    return { paused: v.paused, rs: v.readyState, grant: localStorage.getItem('vp-dlim-grant.v1'),
      prefs: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').dailyLimit,
      stats: JSON.parse(localStorage.getItem('vp-stats.v1') || '{}').days, hidden: document.hidden }; })));
  const gotA2 = await waitCard();
  console.log('A2 card appeared:', gotA2);
  assert.equal(gotA2, true, 'the card opened inside full screen');
  const a2 = await cardState(p);
  assert.ok(a2.card[0] > 0 && a2.card[1] > 0, `the card inside full screen has a box (${JSON.stringify(a2.card)}, display ${a2.display})`);
  assert.ok(String(a2.hit).indexOf('chip') >= 0, `and its chip is what a tap lands on there (${a2.hit})`);

  // Order B, the card is open when full screen starts: it stays displayed and takes the tap.
  await ready();
  assert.equal(await waitCard(), true, 'the card opened again');
  await p.evaluate(() => document.getElementById('lpFullBtn').click()); await p.waitForTimeout(900);
  const b = await cardState(p);
  assert.equal(b.open, true, 'the card is still in the tree after full screen starts');
  assert.ok(b.card[0] > 0 && b.card[1] > 0, `it keeps its box when full screen starts (${JSON.stringify(b.card)}, display ${b.display})`);
  assert.ok(String(b.hit).indexOf('chip') >= 0, `and its chip is what a tap lands on then (${b.hit})`);
  await p.evaluate(() => document.querySelector('#vpLimit [data-a="more"]').click()); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => !!document.getElementById('vpLimit')), false, 'the answer closed the card in the second order too');

  await p.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); });
  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS the daily-limit card is displayed and takes taps inside full screen, in both orders');
});

GUARD_EOF_LIMIT
python3 - "$N" "$GUARD" <<'PYDOC'
import re, sys
N, guard = sys.argv[1], sys.argv[2]
doc = open('docs/known-issues.md', encoding='utf-8').read()
start = doc.find('## The daily limit card takes no taps inside full screen')
if start < 0:
    raise SystemExit('prep: the known-issues entry this round closes is not there')
new = ('## Nothing open\n\n'
       'The last entry here - the daily-limit card taking no taps inside a full-screen element - is closed. The card was\n'
       'display:none there, not mis-stacked: it carries popover="manual", the app stopped calling showPopover inside a\n'
       'full-screen element (round 17300), and #vpLimit\'s own rule set position and size but no display, so the user-agent\n'
       'rule for a popover that is not open won. Round ' + N + ' gives the rule a display, which is one author declaration and\n'
       'outranks it; the card is only in the DOM while it is open. Its guard is\n'
       'tests/round' + N + '-the-limit-card-shows-in-full-screen.browser.cjs, and round8823 no longer prints a skip.\n')
open('docs/known-issues.md', 'w', encoding='utf-8', newline='').write(doc[:start] + new)

gg = open(guard, encoding='utf-8').read().replace('Round $N', 'Round ' + N)
open(guard, 'w', encoding='utf-8', newline='').write(gg)
g = open('tests/round8823-fullscreen-wrapper.browser.cjs', encoding='utf-8').read()
i = g.find('  /* SKIPPED, and written down where the defect is:')
j = g.find("  console.log('SKIPPED (known issue, docs/known-issues.md): the daily limit card takes no taps inside full screen');")
if i < 0 or j < 0:
    raise SystemExit('prep: the round8823 skip block is not where this round expects it')
j = j + len("  console.log('SKIPPED (known issue, docs/known-issues.md): the daily limit card takes no taps inside full screen');")
g = g[:i] + ('  /* The daily-limit card is not this guard\'s flow: it needs a day over the limit, and it has its own guard\n'
             '     (tests/round' + N + '-the-limit-card-shows-in-full-screen.browser.cjs), which asserts the card is displayed and its\n'
             '     chip takes the tap in both orders. It was a known issue until round ' + N + ' gave the card a display. */\n'
             "  console.log('the daily-limit card has its own guard (round" + N + '), which asserts it takes taps inside full screen in both orders\');') + g[j:]
old_pass = "console.log('PASS round 8823: the wrapper is the full-screen element, the video fills the screen, and the lock and the break take taps in both orders (the limit card is skipped - docs/known-issues.md)');"
if old_pass not in g:
    raise SystemExit('prep: the round8823 PASS line is not where this round expects it')
g = g.replace(old_pass, "console.log('PASS round 8823: the wrapper is the full-screen element, the video fills the screen, and the lock and the break take taps in both orders');")
open('tests/round8823-fullscreen-wrapper.browser.cjs', 'w', encoding='utf-8', newline='').write(g)
print('prep: docs/known-issues.md closed, round8823 no longer prints a skip')
PYDOC
if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
NEWB1=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-limit-card.py" "$BASE" "$NEWB1" "$OLDB1" index.html scripts/bundles.manifest "$GUARD" "$PREP" docs/known-issues.md tests/round8823-fullscreen-wrapper.browser.cjs >/dev/null
PKGSHA=$(git show "$BASE:package.json" | sha256sum | cut -d' ' -f1)
printf 'BASEFILE_41 = "package.json %s"\nDECLARATIONS_ONLY_41 = "package.json"\n' "$PKGSHA" >> "/tmp/module-$N-limit-card.py"
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-limit-card.py"
echo "base $BASE"
echo "files $NEWB1 index.html scripts/bundles.manifest package.json $GUARD $PREP docs/known-issues.md tests/round8823-fullscreen-wrapper.browser.cjs"
echo "delete $OLDB1"
echo "patch /tmp/module-$N-limit-card.py"
