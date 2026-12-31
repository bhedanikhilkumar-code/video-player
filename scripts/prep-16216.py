#!/usr/bin/env python3
"""Round 16216 (w15): a recovered copy is never destroyed by the next damage."""
import os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round16216-a-recovered-copy-survives.browser.cjs'
STAGED = '.w15-guard-16216.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16216.py', 'patch-module-16216.py', 'scripts/land-16216.sh'
B1_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

MARK1 = '      if (raw.length <= 102400) { try { localStorage.setItem("vp-corrupt-" + k, raw); copied = true; } catch (e) {} }'
ADD1 = '''      /* Round 16216 (w15): this line wrote the new damage over whatever vp-corrupt-<store> already held, so a copy kept
         from an earlier damage - the one the notice told the person about - was destroyed by the next one, and the card then
         offered that empty copy back. The plain key is written once and never again; later damage goes to its own
         vp-corrupt-2-<store> .. vp-corrupt-4-<store> key, and when all of those are taken nothing is overwritten. `copied`
         stays true only when a copy is on disk, so the notice never promises bytes that are not there. */
      if (raw.length <= 102400) { try {
        var slotN16216 = "vp-corrupt-" + k, copySeenN16216 = false;
        try {
          if (localStorage.getItem(slotN16216) !== null) {
            copySeenN16216 = true; slotN16216 = null;
            for (var iN16216 = 2; iN16216 <= 4; iN16216++) {
              var cN16216 = "vp-corrupt-" + iN16216 + "-" + k;
              if (localStorage.getItem(cN16216) === null) { slotN16216 = cN16216; break; }
            }
          }
        } catch (eN16216) { slotN16216 = null; }
        if (slotN16216) { localStorage.setItem(slotN16216, raw); copied = true; }
        else if (copySeenN16216) copied = true;
      } catch (e) {} }'''

MARK2 = 'window.__vpStoreName9462(it[0].slice(11))'
ADD2 = 'window.__vpStoreName9462(it[0].slice(11).replace(/^\\d+-/, ""))'

MARK3 = 'it[0].replace(/^vp-corrupt-/, "")'
ADD3 = 'it[0].replace(/^vp-corrupt-(\\d+-)?/, "")'

base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
page = run(['git', 'show', 'HEAD:index.html'])
base_b1 = B1_RE.search(page).group(0)
named = set(re.findall(r'app-\d+\.[0-9a-f]{10}\.js', page))
for f in sorted(os.listdir(cwd)):
    if re.fullmatch(r'app-\d+\.[0-9a-f]{10}\.js', f) and f not in named:
        os.remove(os.path.join(cwd, f)); print('prep: removed the bundle index.html does not name: ' + f)

p = os.path.join(cwd, base_b1)
s = open(p, encoding='utf-8').read()
if 'slotN16216' in s:
    print('prep: the damage path already keeps its copies')
else:
    for mark, add, name in ((MARK1, ADD1, 'damage path'), (MARK2, ADD2, 'store name'), (MARK3, ADD3, 'copy file name')):
        n = s.count(mark)
        if n < 1:
            raise SystemExit('prep: the %s anchor is missing' % name)
        if name == 'copy file name' and n != 2:
            raise SystemExit('prep: the copy file name anchor appears %d times, expected 2' % n)
        if name != 'copy file name' and n != 1:
            raise SystemExit('prep: the %s anchor appears %d times, expected 1' % (name, n))
        s = s.replace(mark, add)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('prep: a kept copy survives the next damage in ' + base_b1)
subprocess.run(['node', '--check', p], cwd=cwd, check=True)

shutil.copyfile(os.path.join(cwd, STAGED), os.path.join(cwd, GUARD))
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)
print('prep: the guard is in place')

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0)
print('prep: index.html names ' + new_b1)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16216' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16216.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16216')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, LAND, base_b1]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b1 if base_b1 != new_b1 else '')); print('patch ' + PATCH)
