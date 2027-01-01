#!/bin/sh
SELF="/tmp/ls-prep.sh"
mkdir -p scripts
cp -f "$SELF" "scripts/round-${VP_NUM}-langsilent-prep.sh"
# Round <N> (w30): a language change says one thing - the language - not the offline shelf's empty line as well.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:-16375}"
GUARD="tests/round$N-a-language-change-says-one-thing.browser.cjs"
[ -f "scripts/round-$N-langsilent-prep.sh" ] || cp "$0" "scripts/round-$N-langsilent-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ]; then git reset --hard --quiet "$BASE"; fi
python3 - "$N" <<'PY'
import hashlib, os, re, sys
num = sys.argv[1]
html = open('index.html', encoding='utf-8').read()
m = re.search(r'app-1\.([0-9a-f]{10})\.js', html)
if not m:
    raise SystemExit('prep: index.html names no app-1 bundle')
old = 'app-1.' + m.group(1) + '.js'
if not os.path.exists(old):
    raise SystemExit('prep: ' + old + ' is not in the tree')
src = open(old, encoding='utf-8', newline='').read()

def sweep(named):
    for f in sorted(os.listdir('.')):
        if not re.match(r'app-1\.[0-9a-f]{10}\.js$', f) or f == named:
            continue
        os.remove(f)
        print('prep: removed stray ' + f)

MARK = '/* w30-langsilent: the empty-shelf sentence is content, not a status */'
if MARK in src:
    sweep(old)
    print('prep: the empty-shelf sentence is already plain content')
    raise SystemExit(0)

OLD = '        empty12528.setAttribute("role", "status");\n'
NEW = ('        /* Round ' + num + ' (w30): the empty-shelf sentence carried role="status", so every repaint of the shelf put a new\n'
       '           status line into a live region and a screen reader heard it. Measured at 390x844: changing the language\n'
       '           announced "Language: Hindi" and then, two to three seconds later, "No offline files yet. Choose files you\n'
       '           own from this device." in the new language - a line the person never asked for. The sentence is content, not\n'
       '           a status: the app already says "Offline copy removed." when a removal empties the shelf. */\n')
n = src.count(OLD)
if n != 1:
    raise SystemExit('prep: REFUSED - the empty-shelf role line matched ' + str(n) + ' time(s), not once')
src = src.replace(OLD, NEW, 1)

data = src.encode('utf-8')
new = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
if new != old:
    open(new, 'wb').write(data)
    os.remove(old)
    html = html.replace(old, new, 1)
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
    man = open('scripts/bundles.manifest', encoding='utf-8').read()
    man = re.sub(r'^app-1\.[0-9a-f]{10}\.js [0-9a-f]{10}$', new + ' ' + new.split('.')[1], man, count=1, flags=re.M)
    open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(man)
sweep(new)
print('prep: ' + old + ' -> ' + new)
print('prep: a language change says the language and nothing else')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import sys
num, path = sys.argv[1], sys.argv[2]
BODY = r'''// GUARD-BUDGET: 120 s - one boot at a phone width, one language tap, 4.5 s of listening; measured ~25 s on this box
// Run: node tests/roundNUM-a-language-change-says-one-thing.browser.cjs
// Round NUM (w30): the offline shelf's empty sentence carried role="status", so the language repaint rebuilt it and a
// screen reader heard it as a status. Measured at 390x844 with a real tap on the language chip: "Language: Hindi" is
// announced, and two to three seconds later the shelf says "No offline files yet. Choose files you own from this device."
// in the new language - a line the person never asked for, in the middle of a switch that is meant to say one thing.
//
// The guard holds the claim: one tap on the language chip is one announcement, and it is the language's own line.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__heard = []; window.__seq = 0;
    const rid = (r) => { if (!r.dataset.w30rid) r.dataset.w30rid = 'R' + (++window.__seq); return r.dataset.w30rid; };
    const region = (n) => {
      let e = n.nodeType === 1 ? n : n.parentElement;
      while (e && e !== document.body) {
        const live = (e.getAttribute && e.getAttribute('aria-live') || '').toLowerCase();
        const role = (e.getAttribute && e.getAttribute('role') || '').toLowerCase();
        if (live === 'polite' || live === 'assertive' || ((role === 'status' || role === 'alert') && live !== 'off')) return e;
        e = e.parentElement;
      }
      return null;
    };
    new MutationObserver((ms) => {
      ms.forEach((m) => {
        const nodes = m.type === 'childList' ? m.addedNodes : [m.target];
        nodes.forEach((n) => {
          const t = (n.textContent || '').trim();
          if (!t) return;
          const r = region(n);
          if (!r || r.closest('[aria-hidden="true"]') || r.closest('[inert]')) return;
          window.__heard.push({ region: rid(r), id: r.id || null, text: t.replace(/\s+/g, ' ').slice(0, 60) });
        });
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => { window.__heard = []; });
  await p.locator('#langBtn').click();
  await p.waitForTimeout(4500);
  const heard = await p.evaluate(() => window.__heard);
  const lines = heard.map((h) => h.text);
  const language = heard.filter((h) => /भाषा|Language|ભાષા/.test(h.text));
  assert.ok(language.length >= 1, 'the language change itself is announced, heard ' + JSON.stringify(heard));
  assert.equal(heard.length, 1, 'a language change is one announcement, heard ' + JSON.stringify(heard));
  console.log('PASS roundNUM: a language change says the language once and nothing else - heard ' + JSON.stringify(lines));
});
'''
open(path, 'w', encoding='utf-8').write(BODY.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
BASE=$(git rev-parse HEAD)
NEWB=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
OLDB=$(python3 -c "import re,subprocess;n=re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0);print(' '.join([f for f in subprocess.run(['git','ls-files','app-1.*.js'],capture_output=True,text=True).stdout.split() if f!=n]))")
python3 scripts/mkpatch.py "/tmp/module-$N-langsilent.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest package.json "$GUARD" "scripts/round-$N-langsilent-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-langsilent.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest package.json $GUARD scripts/round-$N-langsilent-prep.sh"
for d in $OLDB; do echo "delete $d"; done
echo "patch /tmp/module-$N-langsilent.py"
