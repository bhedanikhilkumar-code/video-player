#!/bin/sh
# Round <N> (w30): "Show N more entries" keeps focus, so the second press lands.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:-16481}"
GUARD="tests/round$N-the-more-entries-button-keeps-focus.browser.cjs"
[ "$0" = "scripts/round-$N-allfocus-prep.sh" ] || cp "$0" "scripts/round-$N-allfocus-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ]; then git reset --hard --quiet "$BASE"; fi
python3 - "$N" <<'PY'
import hashlib, os, re, subprocess, sys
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

def say_plan(new, oldname):
    head = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    print('base ' + head)
    print('files ' + new + ' index.html scripts/bundles.manifest')
    print('delete ' + oldname)

MARK = '/* w30-allfocus: the more-entries button keeps focus */'
if MARK in src:
    sweep(old)
    print('prep: the more-entries button already keeps focus')
    say_plan(old, '')
    raise SystemExit(0)

OLD = '        allBtn.addEventListener("click", function () { showAll298 = !showAll298; arm298 = ""; paint298s(); });\n'
NEW = ('        allBtn.addEventListener("click", function () {\n'
       '          showAll298 = !showAll298; arm298 = ""; paint298s();\n'
       '          /* w30-allfocus: the more-entries button keeps focus */\n'
       '          /* Round ' + num + ' (w30): paint298s() rebuilds every row, so the button that was pressed is gone and focus fell\n'
       '             to the body. Measured at 390x844 with ten stores: Tab to "Show 6 more entries", Enter, and the list opens with\n'
       '             focus on BODY - the person is thrown to the top of the page, and the same happens on the way back ("Show only\n'
       '             the biggest 8"). The rebuilt button takes focus back, so the second press lands where it is expected. */\n'
       '          try { var back298W30 = document.getElementById("storageAll298"); if (back298W30) back298W30.focus(); } catch (eB298W30) {}\n'
       '        });\n')
n = src.count(OLD)
if n != 1:
    raise SystemExit('prep: REFUSED - the more-entries handler matched ' + str(n) + ' time(s), not once')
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
print('prep: the more-entries button keeps focus')
say_plan(new, old)
PY
