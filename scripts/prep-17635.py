#!/usr/bin/env python3
"""Round 17635 (w12, product): the limit card gives the video back when the limit lifts."""
import glob, hashlib, io, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
GUARD = 'tests/round17635-the-limit-card-lifts-when-the-day-rolls-over.browser.cjs'
PREP = 'scripts/prep-17635.py'
GUARD_SRC = '/downloads/limitmid/guard-17635.cjs'
OLD = ('    if (!prefs.dailyLimit || dlimCard) return;\n    var today = dayKey(new Date());\n    if (dlimDay !== today) { dlimDay = today; dlimExtra = 0; dlimGrantSave(0); }')
NEW = ('    var today = dayKey(new Date());\n'
       '    /* round-17635 */ /* Round 17635 (w12): the card is a per-day card - a minute after midnight the day\'s use is zero - but this\n'
       '       tick returned early while the card was up, before the day-rollover reset, so the card stayed on screen and the video it\n'
       '       had paused stayed dead into the new day. The rollover runs first now: it resets the day, takes the card down, and gives the\n'
       '       video back only when the card itself paused it (round 17620\'s rule). The card\'s own "Pause" answer still means paused. */\n'
       '    if (dlimDay !== today) { dlimDay = today; dlimExtra = 0; dlimGrantSave(0);\n'
       '      if (dlimCard) { var hadPaused17635 = dlimPausedLocal || dlimPausedYT;\n'
       '        dlimDismiss();\n'
       '        if (hadPaused17635) { if (dlimPausedLocal) { var lv17635 = $("lpVideo"); if (lv17635) { try { var pr17635 = lv17635.play(); if (pr17635 && pr17635.catch) pr17635.catch(function () {}); } catch (e) {} } }\n'
       '          if (dlimPausedYT && typeof playBtn !== "undefined" && playBtn && !playBtn.disabled) { try { playBtn.click(); } catch (e) {} } }\n'
       '        dlimPausedLocal = false; dlimPausedYT = false; } }\n'
       '    if (!prefs.dailyLimit || dlimCard) return;')

def run(cmd, **kw):
    return subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, **kw)

here = os.path.abspath(__file__)
there = os.path.join(ROOT, PREP)
if here != os.path.abspath(there):
    shutil.copyfile(here, there)

run(['git', 'checkout', '--', 'app-1.js', 'app-1.js'])
run(['git', 'checkout', '--', '.'])
run(['git', 'clean', '-fdq', 'app-*.js'])
bundles = sorted(glob.glob(os.path.join(ROOT, 'app-1.*.js')))
if len(bundles) != 1:
    sys.exit('round 17635: expected one app-1 bundle, found %d' % len(bundles))
old_bundle = os.path.basename(bundles[0])
text = io.open(bundles[0], encoding='utf-8', errors='surrogateescape').read()
if 'round-17635' in text:
    print('round 17635: this round is already in the tree')
else:
    if text.count(OLD) != 1:
        sys.exit('round 17635: the chips handler appears %d times, expected 1' % text.count(OLD))
    text = text.replace(OLD, NEW)
data = text.encode('utf-8', 'surrogateescape')
new_bundle = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
io.open(os.path.join(ROOT, new_bundle), 'wb').write(data)
os.remove(bundles[0])
html_path = os.path.join(ROOT, 'index.html')
html = io.open(html_path, encoding='utf-8', errors='surrogateescape').read()
html = html.replace(old_bundle, new_bundle)
io.open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)
man_path = os.path.join(ROOT, 'scripts', 'bundles.manifest')
man = io.open(man_path, encoding='utf-8').read()
man = man.replace(old_bundle, new_bundle)
io.open(man_path, 'w', encoding='utf-8', newline='\n').write(man)
shutil.copyfile(GUARD_SRC, os.path.join(ROOT, GUARD))
run(['node', '--check', GUARD], check=True)

base = run(['git', 'rev-parse', 'HEAD']).stdout.strip()
FILES = ['index.html', 'package.json', new_bundle, GUARD, 'scripts/bundles.manifest', PREP]
DEL = [old_bundle]
subprocess.run([sys.executable, '-B', 'scripts/mkpatch.py', 'scripts/patch-module-17635.py', base, '--declarations-only']
               + [f for f in FILES if f != 'index.html'] + DEL, cwd=ROOT, check=True, stdout=subprocess.DEVNULL,
               env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
mod_path = os.path.join(ROOT, 'scripts', 'patch-module-17635.py')
mod = io.open(mod_path, encoding='utf-8').read()
extra = []
for i, f in enumerate(FILES):
    if any(l.startswith('BASEFILE') and ('"%s ' % f) in l for l in mod.splitlines()):
        continue
    blob = run(['git', 'show', base + ':' + f])
    if blob.returncode != 0:
        continue
    extra.append('BASEFILE_%d = "%s %s"' % (900 + i, f, hashlib.sha256(blob.stdout.encode('utf-8', 'surrogateescape')).hexdigest()))
diff = run(['git', 'diff', '-U3', base, '--', 'index.html']).stdout
if diff.strip():
    body = diff.rstrip('\n')
    carrier = 'r"""' if '"""' not in body else "r'''"
    end = '"""' if carrier == 'r"""' else "'''"
    extra.append('HUNKS_900 = "index.html %d %d"' % (diff.count('\n@@') or 1, len(body)))
    extra.append('HUNK_900 = %s\n%s\n%s' % (carrier, body, end))
if extra:
    io.open(mod_path, 'w', encoding='utf-8').write(mod + '\n' + '\n'.join(extra) + '\n')
    import ast; ast.parse(io.open(mod_path, encoding='utf-8').read())
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + ' '.join(DEL))
print('patch scripts/patch-module-17635.py')
