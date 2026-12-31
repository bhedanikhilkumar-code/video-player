#!/usr/bin/env python3
"""Round 16902 (w15): the two full-document boot passes run after first paint."""
import os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round16902-the-second-boot-scan-waits-for-first-paint.browser.cjs'
S = '.w15-guard-16902.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16902.py', 'patch-module-16902.py', 'scripts/land-16902.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()

KEY_OLD = '''  function watch() {
    mark();
    if (window.MutationObserver) new MutationObserver(mark).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch);
  else watch();
  window.addEventListener("load", mark);'''
KEY_NEW = '''  /* Round 16902 (w15): the load-time scan ran while the page was still laying itself out, and reading innerText on every
     control forces that layout - the profile charged 612 ms to the pass beside this one for the same reason. The second
     scan now waits for first paint and runs in idle time, with a timer for browsers that have none, so the app is ready
     after one scan instead of two. It still runs, and it still marks everything the first pass marks. */
  function later16902a(fn) {
    var go = function () { if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 400 }); else setTimeout(fn, 200); };
    if (window.requestAnimationFrame) requestAnimationFrame(function () { setTimeout(go, 0); }); else setTimeout(go, 200);
  }
  window.addEventListener("load", function () { later16902a(mark); });'''
if html.count(KEY_OLD) != 1:
    print('prep: REFUSED - the key pass load hook is not where this round expects it'); sys.exit(3)
html = html.replace(KEY_OLD, KEY_OLD.replace('  window.addEventListener("load", mark);', KEY_NEW))

HID_OLD = '''  window.addEventListener("load", fix);
  setInterval(fix, 1000);'''
HID_NEW = '''  /* Round 16902 (w15): the same second scan on the aria-hidden pass - it reads a bounding rect for every focusable control
     inside every hidden host, which forces layout, and it ran on the load event while the page was still settling. It now
     waits for first paint too. The one-second sweep below is unchanged, so a host that becomes drawn is still repaired. */
  function later16902b(fn) {
    var go = function () { if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 400 }); else setTimeout(fn, 200); };
    if (window.requestAnimationFrame) requestAnimationFrame(function () { setTimeout(go, 0); }); else setTimeout(go, 200);
  }
  window.addEventListener("load", function () { later16902b(fix); });'''
if html.count(HID_OLD) != 1:
    print('prep: REFUSED - the aria-hidden load hook is not where this round expects it'); sys.exit(4)
html = html.replace(HID_OLD, HID_NEW + '\n  setInterval(fix, 1000);')
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)
print('prep: both second scans wait for first paint')
shutil.copyfile(os.path.join(cwd, S), os.path.join(cwd, G))
subprocess.run(['node', '--check', G], cwd=cwd, check=True)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16902' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16902.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16902')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
files = ['index.html', G, NOTE, INDEX, PREP, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)
