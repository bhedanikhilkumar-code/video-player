#!/bin/sh
# Round <N> (w30): the armed Clear chip keeps focus, so the second press lands.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:-16407}"
GUARD="tests/round$N-the-armed-clear-chip-keeps-focus.browser.cjs"
[ "$0" = "scripts/round-$N-armedfocus-prep.sh" ] || cp "$0" "scripts/round-$N-armedfocus-prep.sh"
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

import subprocess
def say_plan(new, old):
    head = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    print('base ' + head)
    print('files ' + new + ' index.html scripts/bundles.manifest')
    print('delete ' + old)

MARK = '/* w30-armedfocus: the armed Clear chip keeps focus */'
if MARK in src:
    sweep(old)
    print('prep: the armed chip already keeps focus')
    say_plan(old, '')
    raise SystemExit(0)

LABEL_OLD = '        cl.textContent = armed ? ((listStore12473 || rpStore12487 || corrupt12660) ? T("Tap again to clear for good") : T("Tap again to clear")) : T("Clear");\n'
LABEL_NEW = LABEL_OLD + '        cl.setAttribute("data-store298", it[0]);\n'
ARM_OLD = '          if (arm298 !== it[0]) {\n            arm298 = it[0]; paint298s();\n'
ARM_NEW = ('          if (arm298 !== it[0]) {\n'
           '            arm298 = it[0]; paint298s();\n'
           '            /* w30-armedfocus: the armed Clear chip keeps focus */\n'
           '            /* Round ' + num + ' (w30): the first press repaints the whole list, and the chip that was pressed is a new\n'
           '               element - so focus fell back to the summary and nothing said the chip was armed. Measured at 390x844 with\n'
           '               seeded rows: Tab to "Clear Local file history (vp-lphist.v1)", Enter, and focus lands on #storageSum298;\n'
           '               the armed chip is two Tabs away and its new name is never read out, so a keyboard or screen-reader user\n'
           '               presses once, hears nothing, and the entry is never cleared. The armed chip takes focus back, so the second\n'
           '               press lands on the control that is waiting for it, and the chip\'s own name is the sentence. */\n'
           '            try {\n'
           '              var back298W30 = rows.querySelector(\'[data-store298="\' + String(it[0]).replace(/"/g, \'\\\\"\') + \'"]\');\n'
           '              if (back298W30) back298W30.focus();\n'
           '            } catch (eF298W30) {}\n')
n = src.count(LABEL_OLD)
if n != 1:
    raise SystemExit('prep: REFUSED - the chip label line matched ' + str(n) + ' time(s), not once')
src = src.replace(LABEL_OLD, LABEL_NEW, 1)
n = src.count(ARM_OLD)
if n != 1:
    raise SystemExit('prep: REFUSED - the arming branch matched ' + str(n) + ' time(s), not once')
src = src.replace(ARM_OLD, ARM_NEW, 1)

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
print('prep: the armed Clear chip keeps focus')
say_plan(new, old)
PY
