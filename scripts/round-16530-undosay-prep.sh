#!/bin/sh
# Round <N> (w30): a touch device is told to tap Undo, not to press a key it does not have.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:-16530}"
GUARD="tests/round$N-a-touch-device-is-told-to-tap-undo.browser.cjs"
[ "$0" = "scripts/round-$N-undosay-prep.sh" ] || cp "$0" "scripts/round-$N-undosay-prep.sh"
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

MARK = '/* w30-undosay: a touch device is told to tap Undo */'
if MARK in src:
    sweep(old)
    print('prep: a touch device is already told to tap Undo')
    say_plan(old, '')
    raise SystemExit(0)

# 1) the new sentence, next to the keyboard one it replaces on touch
anchor = '"press Alt+Z to undo": ['
i = src.find(anchor)
if i < 0 or src.count(anchor) != 1:
    raise SystemExit('prep: REFUSED - the undo hint key matched ' + str(src.count(anchor)) + ' time(s)')
bol = src.rindex('\n', 0, i) + 1
NEWKEY = ('    /* w30-undosay: a touch device is told to tap Undo */\n'
          '    "tap Undo to put it back": ["\u092a\u0939\u0932\u0947 \u091c\u0948\u0938\u093e \u0915\u0930\u0928\u0947 \u0915\u0947 \u0932\u093f\u090f Undo \u0926\u092c\u093e\u090f\u0902", "\u0aaa\u0abe\u0a9b\u0ac1\u0a82 \u0ab2\u0abe\u0ab5\u0ab5\u0abe Undo \u0aa6\u0aac\u0abe\u0ab5\u0acb"],\n')
src = src[:bol] + NEWKEY + src[bol:]

# 2) the hint itself picks the words by pointer
OLD2 = '    var hint = T("press Alt+Z to undo");\n'
NEW2 = ('    /* Round ' + num + ' (w30): the undo note named a keyboard key to every device. Measured on a coarse-pointer\n'
        '       phone at 390x844: remove a queued video and the line says "Removed from queue - press Alt+Z to undo", with\n'
        '       an Undo chip on screen and no key to press. The sentence asks for a tap where the pointer is a finger, and\n'
        '       keeps the key where there is one. */\n'
        '    var hint = T(vpUndoIsTouchW30() ? "tap Undo to put it back" : "press Alt+Z to undo");\n')
if src.count(OLD2) != 1:
    raise SystemExit('prep: REFUSED - the hint line matched ' + str(src.count(OLD2)) + ' time(s)')
src = src.replace(OLD2, NEW2, 1)

# 3) the helper, right before vpUndoKeySaid
OLD3 = '  function vpUndoKeySaid(msg) {'
NEW3 = ('  function vpUndoIsTouchW30() {\n'
        '    try { return !!(window.matchMedia && window.matchMedia("(pointer:coarse)").matches); } catch (e) { return false; }\n'
        '  }\n'
        '  function vpUndoKeySaid(msg) {')
if src.count(OLD3) != 1:
    raise SystemExit('prep: REFUSED - vpUndoKeySaid matched ' + str(src.count(OLD3)) + ' time(s)')
src = src.replace(OLD3, NEW3, 1)

# 4) the chip's own name drops the key on touch
for old_l, new_l in [
    ('    b.textContent = T("Undo (Alt+Z)");',
     '    var undoNameW30 = T(vpUndoIsTouchW30() ? "Undo" : "Undo (Alt+Z)");\n    b.textContent = undoNameW30;'),
    ('    b.title = T("Undo (Alt+Z)") + ": " + msg;',
     '    b.title = undoNameW30 + ": " + msg;'),
    ('    b.setAttribute("aria-label", T("Undo (Alt+Z)") + ": " + msg);',
     '    b.setAttribute("aria-label", undoNameW30 + ": " + msg);'),
]:
    if src.count(old_l) != 1:
        raise SystemExit('prep: REFUSED - chip label line matched ' + str(src.count(old_l)) + ' time(s): ' + old_l[:40])
    src = src.replace(old_l, new_l, 1)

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
print('prep: a touch device is told to tap Undo')
say_plan(new, old)
PY
