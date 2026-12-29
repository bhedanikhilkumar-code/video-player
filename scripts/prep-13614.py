#!/usr/bin/env python3
"""Round 13614 (w15): every destination in the band is one tap away.

The band held 1,869 px of chips in a 294 px window at 390 and 232 px at 320, so 18 of its 21 destinations at 390 and 19 of 21 at
320 were off to the right with nothing saying so - Help, the route to settings, last. The opener is the band's first chip, says
how many, and lists every destination from the band's own anchors.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13614-every-destination-is-one-tap-away.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13614.py', 'scripts/patch-13614.py', 'scripts/land-13614.sh'

OPEN_BTN = ('    <!-- Round 13614 (w15): the band holds 1,869 px of chips in a 294 px window at 390 and a 232 px one at 320, so 18 of its 21\n'
            '         destinations were off to the right with nothing saying there were more - Help, the route to settings, was the last of\n'
            '         them. The opener is the first chip, so it is visible at the band\'s own left edge at any width, and it says how many. -->\n'
            '    <button class="feat sec-all-open" id="secAllOpen" type="button" aria-haspopup="dialog" aria-controls="secAllDlg">All 21</button>\n')
DIALOG = ('  <dialog id="secAllDlg" aria-label="Every section on this page">\n'
          '    <div class="sec-all-head"><span id="secAllCount">All sections</span><button class="chip" id="secAllClose" type="button">Close</button></div>\n'
          '    <ul id="secAllList"></ul>\n'
          '  </dialog>\n'
          '  <script>\n'
          '  (function () {\n'
          '    var open = document.getElementById(\'secAllOpen\'), dlg = document.getElementById(\'secAllDlg\');\n'
          '    var list = document.getElementById(\'secAllList\'), cnt = document.getElementById(\'secAllCount\'), close = document.getElementById(\'secAllClose\');\n'
          '    if (!open || !dlg || !list) return;\n'
          '    // The list is built from the band itself, so a destination that is added to one is in the other - there is no second copy\n'
          '    // of the labels to drift.\n'
          '    var dests = function () { return Array.prototype.slice.call(document.querySelectorAll(\'#featNav a.feat[href^="#"]\')); };\n'
          '    function build() {\n'
          '      var d = dests();\n'
          '      open.textContent = \'All \' + d.length;\n'
          '      list.textContent = \'\';\n'
          '      d.forEach(function (a) {\n'
          '        var li = document.createElement(\'li\');\n'
          '        var b = document.createElement(\'button\');\n'
          '        b.type = \'button\';\n'
          '        b.className = \'chip sec-all-go\';\n'
          '        b.setAttribute(\'data-go\', a.getAttribute(\'href\'));\n'
          '        b.textContent = (a.textContent || \'\').trim() || a.getAttribute(\'href\');\n'
          '        b.addEventListener(\'click\', function () {\n'
          '          var t = document.querySelector(b.getAttribute(\'data-go\'));\n'
          '          dlg.close();\n'
          '          if (t) t.scrollIntoView({ behavior: window.vpReducedMotion && window.vpReducedMotion() ? \'auto\' : \'smooth\', block: \'start\' });\n'
          '        });\n'
          '        li.appendChild(b);\n'
          '        list.appendChild(li);\n'
          '      });\n'
          '      cnt.textContent = d.length + \' sections\';\n'
          '    }\n'
          '    open.addEventListener(\'click\', function () { build(); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute(\'open\', \'\'); });\n'
          '    if (close) close.addEventListener(\'click\', function () { dlg.close(); });\n'
          '    dlg.addEventListener(\'click\', function (e) { if (e.target === dlg) dlg.close(); });\n'
          '  })();\n'
          '  </script>\n')
CSS = ('\n  #secAllOpen { flex: 0 0 auto; }\n'
       '  #secAllDlg { border: 0; border-radius: 14px; padding: 0; max-width: min(92vw, 420px); max-height: 70vh; }\n'
       '  #secAllDlg::backdrop { background: rgba(0,0,0,.55); }\n'
       '  #secAllDlg .sec-all-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; }\n'
       '  #secAllList { list-style: none; margin: 0; padding: 0 12px 12px; overflow: auto; max-height: calc(70vh - 56px); display: grid; gap: 6px; }\n'
       '  #secAllList .sec-all-go { width: 100%; text-align: left; }')

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)

p = os.path.join(cwd, 'index.html')
s = open(p, encoding='utf-8').read()
if 'id="secAllOpen"' in s:
    print('prep: the page already carries the round')
else:
    a1 = '  <div class="feat-nav feat-band" id="featBand"><nav class="feat-scroll" id="featNav" aria-label="All features">\n    <a class="feat" href="#link">Link</a>'
    n1 = '  <div class="feat-nav feat-band" id="featBand"><nav class="feat-scroll" id="featNav" aria-label="All features">\n' + OPEN_BTN + '    <a class="feat" href="#link">Link</a>'
    a2 = '    <a class="feat" href="#help">Help</a>\n  </nav></div>\n'
    n2 = '    <a class="feat" href="#help">Help</a>\n  </nav></div>\n' + DIALOG
    a3 = '#featNav > .feat:focus-visible, .head-actions .chip:focus-visible { outline-offset: -4px; }'
    n3 = a3 + CSS
    for old, new, what in ((a1, n1, 'the band\'s first chip'), (a2, n2, 'the end of the band'), (a3, n3, 'the focus-visible rule')):
        if s.count(old) != 1:
            raise SystemExit('prep: the anchor for %s is in index.html %d times, expected 1' % (what, s.count(old)))
        s = s.replace(old, new, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('prep: the band has an opener and a list, in index.html')

base_pkg = json.loads(run(['git', 'show', 'HEAD:package.json']))
major, minor, _p = (int(x) for x in re.findall(r'\d+', base_pkg['version'])[:3])
version = '%d.0.0' % (major + 1) if minor >= 9 else '%d.%d.0' % (major, minor + 1)
pkg_text = open(os.path.join(cwd, PKG), encoding='utf-8').read()
if '"version": "%s"' % version not in pkg_text:
    pkg_text = re.sub(r'("version":\s*")[^"]*(")', lambda m: m.group(1) + version + m.group(2), pkg_text, count=1)
    json.loads(pkg_text)
    open(os.path.join(cwd, PKG), 'w', encoding='utf-8', newline='\n').write(pkg_text)
    print('prep: package.json carries %s, one step above the base %s' % (version, base_pkg['version']))

ROW = "| 13614 | w15 | 2026-12-23 | Round 13614 (w15): every destination in the band is one tap away |"
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13614 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13614 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13614' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13614.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13614')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
print('prep: lane note row says %d sections' % cnt)

files = ['index.html', GUARD, NOTE, INDEX, NUMBERS, PKG, PREP, PATCH, LAND]
if not os.path.exists(os.path.join(cwd, GUARD)):
    raise SystemExit('prep: ' + GUARD + ' is not in the tree')
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ')
print('patch ' + PATCH)
