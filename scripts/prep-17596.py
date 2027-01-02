#!/usr/bin/env python3
"""Round 17596 (w13): the activity calendar updates its month instead of rebuilding it on every repaint.

Its painter clears `#acGrid` and builds seven header cells, the empty cells and one button per day of the month, and it
runs on every language repaint as well as on the card's own toggle. In the five seconds after __vpMainOk that is about
seven full month rebuilds: 224 aria-label writes, and a CDP trace of the same window puts the page's style recalculation at
502 events and 1381 ms - the biggest cost there is.

The grid is kept when the month and the day count are the same, and the day buttons are updated where they stand: text,
aria-label, level and the today mark, with the click reading the day off the button itself. A month with a different first
weekday or a different number of days still builds its cells, because the shape really changed.

Proof, red first: tests/round17596-the-calendar-updates-its-month-instead-of-rebuilding-it.browser.cjs fails on this tree
(the grid is rebuilt during a plain repaint) and passes with the change, and it holds the language switch, the click and the
month switch.

Run as: python3 scripts/prep-17596.py [tree]
"""
import glob
import hashlib
import os
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17596-the-calendar-updates-its-month-instead-of-rebuilding-it.browser.cjs'
PREP = 'scripts/prep-17596.py'
MARK = 'Round 17596 (w13)'
OLD = "var g=$('acGrid');g.textContent='';g.setAttribute('aria-label',T('Activity calendar'));var first=(mon.getDay()+6)%7;\n    for(var w=0;w<7;w++){var h=document.createElement('div');h.className='ac-h';h.setAttribute('aria-hidden','true');h.textContent=new Date(2024,0,1+w).toLocaleDateString(loc(),{weekday:'narrow'});g.appendChild(h);}\n    for(var e=0;e<first;e++){var x=document.createElement('div');x.className='ac-e';g.appendChild(x);}\n    var dim=new Date(mon.getFullYear(),mon.getMonth()+1,0).getDate(),act=0,todayK=key(new Date());\n    for(var n=1;n<=dim;n++){var d=new Date(mon.getFullYear(),mon.getMonth(),n,12);var s=secs(d);if(s>=1)act++;\n      var b=document.createElement('button');b.type='button';b.className='ac-d'+(key(d)===todayK?' today':'');b.dataset.l=String(level(s));b.textContent=String(n);\n      b.setAttribute('aria-label',(key(d)===todayK?T('Today')+', ':'')+d.toLocaleDateString(loc(),{day:'numeric',month:'long'})+': '+(s>=1?calWords3488(s):T('No watching recorded')));\n      (function(d,s,b){b.addEventListener('click',function(){var old=d.getTime()<Date.now()-100*86400000&&s<1;$('acDay').textContent=d.toLocaleDateString(loc(),{weekday:'long',day:'numeric',month:'long'})+' - '+(s>=1?calWords3488(s)+' '+T('watched'):(old?T('Older than the 100 days kept on this device.'):T('No watching recorded')));});})(d,s,b);\n      g.appendChild(b);}"
NEW = "var g=$('acGrid');g.setAttribute('aria-label',T('Activity calendar'));var first=(mon.getDay()+6)%7;\n    /* Round 17596 (w13): every repaint cleared the grid and built seven header cells, the empty cells and one button per\n       day of the month - and this painter runs on every language repaint as well as on the card's own toggle, so the five\n       seconds after __vpMainOk held about seven full month rebuilds (224 aria-label writes, and the page's style\n       recalculation was the biggest cost in a CDP trace of that window: 502 recalculations, 1381 ms). The grid is kept now\n       when the month and the day count are the same, and the day buttons are updated where they stand. A month with a\n       different first weekday or a different number of days still builds its cells, because the shape really changed. */\n    var dim=new Date(mon.getFullYear(),mon.getMonth()+1,0).getDate(),act=0,todayK=key(new Date());\n    var sig17596=first+'/'+dim,reuse17596=g.__acSig17596===sig17596;\n    if(!reuse17596){\n      g.textContent='';g.__acSig17596=sig17596;\n      for(var w=0;w<7;w++){var h=document.createElement('div');h.className='ac-h';h.setAttribute('aria-hidden','true');h.textContent=new Date(2024,0,1+w).toLocaleDateString(loc(),{weekday:'narrow'});g.appendChild(h);}\n      for(var e=0;e<first;e++){var x=document.createElement('div');x.className='ac-e';g.appendChild(x);}\n    }\n    var have17596=reuse17596?[].slice.call(g.querySelectorAll('.ac-d')):[];\n    for(var n=1;n<=dim;n++){var d=new Date(mon.getFullYear(),mon.getMonth(),n,12);var s=secs(d);if(s>=1)act++;\n      var b=have17596[n-1];\n      if(!b){b=document.createElement('button');b.type='button';\n        b.addEventListener('click',function(){var dd=this.__acD,ss=this.__acS,old=dd.getTime()<Date.now()-100*86400000&&ss<1;$('acDay').textContent=dd.toLocaleDateString(loc(),{weekday:'long',day:'numeric',month:'long'})+' - '+(ss>=1?calWords3488(ss)+' '+T('watched'):(old?T('Older than the 100 days kept on this device.'):T('No watching recorded')));});\n      }\n      b.className='ac-d'+(key(d)===todayK?' today':'');b.dataset.l=String(level(s));b.textContent=String(n);\n      b.__acD=d;b.__acS=s;\n      b.setAttribute('aria-label',(key(d)===todayK?T('Today')+', ':'')+d.toLocaleDateString(loc(),{day:'numeric',month:'long'})+': '+(s>=1?calWords3488(s):T('No watching recorded')));\n      if(!reuse17596)g.appendChild(b);}"
GUARD_TEXT = "// Round 17596 (w13): the activity calendar cleared its grid and rebuilt a button for every day of the month on every\n// repaint - and it repaints on each language change as well as on the card's toggle, so the five seconds after __vpMainOk\n// held about seven full month rebuilds. The grid is kept when the month and the day count are the same, and the day buttons\n// are updated where they stand; a month with a different shape still builds its cells.\n// This guard holds four things: a same-shape repaint adds no nodes, a language switch rewrites every day button's words\n// without rebuilding them, a day still answers a click, and a month switch changes the number of days without duplicates.\nconst assert = require('node:assert/strict');\nrequire('./round538-harness.cjs')(async ({ p, boot }) => {\n  await boot();\n  await p.waitForTimeout(2500);\n  const grid = await p.evaluate(() => !!document.getElementById('acGrid'));\n  assert.ok(grid, 'the activity calendar grid is on the page');\n  const before = await p.evaluate(() => [].slice.call(document.querySelectorAll('#acGrid .ac-d')).map((b) => b.getAttribute('aria-label')));\n  await p.evaluate(() => {\n    window.__acChurn = { added: 0, removed: 0 };\n    const g = document.getElementById('acGrid');\n    window.__acMo = new MutationObserver((recs) => {\n      for (const r of recs) { window.__acChurn.added += r.addedNodes.length; window.__acChurn.removed += r.removedNodes.length; }\n    });\n    window.__acMo.observe(g, { childList: true });\n  });\n  await p.locator('#langBtn').click();\n  await p.waitForTimeout(1500);\n  const afterLang = await p.evaluate(() => {\n    if (window.__acMo) window.__acMo.disconnect();\n    return {\n      churn: window.__acChurn,\n      labels: [].slice.call(document.querySelectorAll('#acGrid .ac-d')).map((b) => b.getAttribute('aria-label')),\n      buttons: document.querySelectorAll('#acGrid .ac-d').length\n    };\n  });\n  assert.ok(afterLang.buttons >= 28, 'the month has its day buttons (' + afterLang.buttons + ')');\n  assert.ok(afterLang.churn.added + afterLang.churn.removed <= 2, 'a language repaint updates the grid where it stands ('\n    + afterLang.churn.added + ' added, ' + afterLang.churn.removed + ' removed)');\n  assert.equal(afterLang.labels.length, before.length, 'every day still has its button after the language switch');\n  const changed = afterLang.labels.filter((l, i) => l !== before[i]).length;\n  assert.ok(changed >= before.length - 1, 'every day button says its name in the new language (' + changed + ' of '\n    + before.length + ' changed)');\n\n  const clicked = await p.evaluate(() => {\n    const b = document.querySelector('#acGrid .ac-d');\n    b.click();\n    return (document.getElementById('acDay').textContent || '').trim();\n  });\n  assert.ok(clicked.length > 3, 'a day still answers a click with its own line (' + JSON.stringify(clicked) + ')');\n\n  const month = await p.evaluate(async () => {\n    const g = document.getElementById('acGrid');\n    const n1 = g.querySelectorAll('.ac-d').length;\n    document.getElementById('acPrev').click();\n    await new Promise((r) => setTimeout(r, 400));\n    const btns = [].slice.call(g.querySelectorAll('.ac-d'));\n    const texts = btns.map((b) => (b.textContent || '').trim());\n    return { n1, n2: btns.length, dupes: texts.length !== new Set(texts).size };\n  });\n  assert.equal(month.dupes, false, 'the previous month has one button per day, no duplicates (' + month.n2 + ' buttons)');\n  assert.ok(month.n2 >= 28 && month.n2 <= 31, 'the previous month has a real number of days (' + month.n2 + ')');\n  console.log('PASS a language repaint added ' + afterLang.churn.added + ' nodes, all ' + before.length\n    + ' day buttons changed language in place, a click still answers, and the previous month drew ' + month.n2 + ' days');\n});\n"


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17596: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17596: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

here = os.path.abspath(sys.argv[0])
there = os.path.join(cwd, PREP)
if here != os.path.abspath(there):
    shutil.copyfile(here, there)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
bundles = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
if len(bundles) != 1:
    print('round 17596: expected one app-1 bundle, found %d - re-read the tree' % len(bundles))
    sys.exit(5)
old_bundle = os.path.basename(bundles[0])
btext = open(bundles[0], encoding='utf-8', errors='surrogateescape').read()
if MARK in btext:
    print('round 17596: this round is already on main')
    sys.exit(3)
if btext.count(OLD) != 1:
    print('round 17596: the calendar grid build appears %d times, expected 1 - re-read it' % btext.count(OLD))
    sys.exit(5)
btext = btext.replace(OLD, NEW)
data = btext.encode('utf-8', 'surrogateescape')
new_bundle = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
with open(os.path.join(cwd, new_bundle), 'wb') as fh:
    fh.write(data)
os.remove(bundles[0])
html = html.replace(old_bundle, new_bundle)
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)
man_path = os.path.join(cwd, 'scripts/bundles.manifest')
man = open(man_path, encoding='utf-8').read()
man = man.replace(old_bundle, new_bundle).replace(old_bundle.split('.')[1], new_bundle.split('.')[1])
open(man_path, 'w', encoding='utf-8', newline='\n').write(man)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17596.py'
files = ['index.html', 'package.json', new_bundle, GUARD, 'scripts/bundles.manifest', PREP]
base = run(['git', 'rev-parse', 'origin/main'])
if os.path.exists(os.path.join(cwd, patch)):
    os.remove(os.path.join(cwd, patch))
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, '--declarations-only', 'package.json', *files], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and ('"%s ' % name) in line for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17596: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17596: applied, ' + old_bundle + ' -> ' + new_bundle)
print('base ' + base)
print('files ' + ' '.join(files))
