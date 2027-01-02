#!/usr/bin/env python3
"""Round 17125 (w2): the up-next chip names the stored countdown; two guard repairs ride along."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = '17125'
PREP = 'scripts/prep-module-17125.py'
GUARD = 'tests/round17125-the-upnext-chip-names-the-stored-countdown.browser.cjs'
GUARD_SRC = '/tmp/guard17125.cjs'
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
def read(p): return io.open(os.path.join(ROOT,p),encoding='utf-8').read()
def write(p,s): io.open(os.path.join(ROOT,p),'w',encoding='utf-8',newline='\n').write(s)
base = os.environ.get('VP_BASE') or run(['git','rev-parse','HEAD']).strip()
page0 = run(['git','show',base+':index.html']); man0 = run(['git','show',base+':scripts/bundles.manifest'])
write('index.html', page0); write('scripts/bundles.manifest', man0)
for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-\d\.[0-9a-f]{10}\.js', f) and ('"%s"' % f) not in page0:
        os.remove(os.path.join(ROOT,f)); print('prep: swept a stray bundle ' + f)
named = re.findall(r'app-1\.[0-9a-f]{10}\.js', page0)
assert len(named)==1, 'the base page names %d app-1 bundles' % len(named)
base1 = named[0]
s = run(['git','show',base+':'+base1])
OLD = """        prefs.upnextSecs = n; savePrefs(); upnextSecsRender();
        sayQueueLine12435(n > 0 ? T("Up-next countdown set to ") + n + "s." : T("Up-next countdown off. The next video starts at once."));"""
NEW = """        prefs.upnextSecs = n; savePrefs(); upnextSecsRender();
        /* Round 17125 (w2): the chip repainted from prefs, which savePrefs puts back when the device refuses a write, and
           then wrote its sentence from the number it had asked for - measured with vp-prefs.v1 refusing: the chip fell
           back to 5 s while the line beside it said "set to 10s". The sentence reads the stored countdown now. */
        var kept17125 = prefs.upnextSecs == null ? 5 : prefs.upnextSecs;
        sayQueueLine12435(kept17125 > 0 ? T("Up-next countdown set to ") + kept17125 + "s." : T("Up-next countdown off. The next video starts at once."));"""
if 'kept17125' not in s:
    assert s.count(OLD)==1, 'the up-next block is not where it was'
    s = s.replace(OLD, NEW)
raw = s.encode('utf-8')
cur = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
open(os.path.join(ROOT,cur),'wb').write(raw)
if cur != base1 and os.path.exists(os.path.join(ROOT,base1)): os.remove(os.path.join(ROOT,base1))
write('index.html', page0.replace(base1,cur)); write('scripts/bundles.manifest', man0.replace(base1,cur))
subprocess.run(['node','--check',os.path.join(ROOT,cur)],cwd=ROOT,check=True)
print('prep: the up-next sentence reads the store (' + cur + ')')
io.open(os.path.join(ROOT,GUARD),'w',encoding='utf-8',newline=chr(10)).write(io.open(GUARD_SRC,encoding='utf-8').read())

# repair 1: round16186 records the clear note
p='tests/round16186-a-cleared-batch-names-what-it-cleared.browser.cjs'; t=read(p)
if '__notes16186' not in t:
    old="""  await boot();
  await p.waitForTimeout(1000);"""
    new="""  // Lane w2, guard triage: the clear note was read 600 ms after the press, and the app clears a note's words shortly
  // after showing them - so a loaded box could read an empty note and blame the chip. Every note each load writes is
  // recorded as it passes, and the batch reads the recorded one.
  await p.addInitScript(() => {
    window.__notes16186 = [];
    setInterval(() => {
      const t = document.getElementById('vpToast');
      const s = t ? (t.textContent || '').replace(/\\s+/g, ' ').trim() : '';
      if (s && window.__notes16186.indexOf(s) < 0) window.__notes16186.push(s);
    }, 20);
  });
  await boot();
  await p.waitForTimeout(1000);"""
    assert old in t, '16186 boot block moved'
    t=t.replace(old,new)
    old2="""    await p.locator('#dlQClearFin').click();
    await p.waitForTimeout(600);
    return p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');"""
    new2="""    await p.locator('#dlQClearFin').click();
    await p.waitForFunction(() => (window.__notes16186 || []).some((s) => /^Cleared/.test(s)), null, { timeout: 12000, polling: 100 }).catch(() => {});
    return p.evaluate(() => {
      const said = (window.__notes16186 || []).filter((s) => /^Cleared/.test(s));
      return said.length ? said[said.length - 1] : '';
    });"""
    assert old2 in t, '16186 read block moved'
    write(p, t.replace(old2,new2)); print('prep: 16186 records the clear note')

# repair 2: round16740 records the copy note
p='tests/round16740-copy-lyrics-counts-its-lines.browser.cjs'; t=read(p)
if '__notes16740' not in t:
    old="""  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');"""
    new="""  // Lane w2, guard triage: the copy note was read 900 ms after the press, and the app clears a note's words shortly
  // after showing them - so a loaded box could read an empty note and blame the chip. Every note this page writes is
  // recorded as it passes, and the assertions read the recorded one.
  await p.evaluate(() => {
    window.__notes16740 = [];
    setInterval(() => {
      const t = document.getElementById('vpToast');
      const s = t ? (t.textContent || '').replace(/\\s+/g, ' ').trim() : '';
      if (s && window.__notes16740.indexOf(s) < 0) window.__notes16740.push(s);
    }, 20);
  });
  const toast = () => p.evaluate(() => {
    const said = (window.__notes16740 || []).filter((s) => /Lyrics copied/i.test(s));
    return said.length ? said[said.length - 1] : ((document.getElementById('vpToast') || {}).textContent || '');
  });"""
    assert old in t, '16740 toast helper moved'
    t=t.replace(old,new)
    old2="""  await p.waitForTimeout(900);
  const t3 = await toast();"""
    new2="""  await p.waitForFunction(() => (window.__notes16740 || []).some((s) => /Lyrics copied/i.test(s)), null, { timeout: 12000, polling: 100 }).catch(() => {});
  const t3 = await toast();"""
    assert old2 in t, '16740 read block moved'
    write(p, t.replace(old2,new2)); print('prep: 16740 records the copy note')

_self=os.path.abspath(__file__); _dst=os.path.join(ROOT,PREP)
if _self!=_dst: io.open(_dst,'w',encoding='utf-8',newline=chr(10)).write(io.open(_self,encoding='utf-8').read())
FILES = ['index.html', cur, 'scripts/bundles.manifest', GUARD, 'package.json', PREP,
         'tests/round16186-a-cleared-batch-names-what-it-cleared.browser.cjs',
         'tests/round16740-copy-lyrics-counts-its-lines.browser.cjs']
module='/tmp/patch-module-%s.py'%N
subprocess.run(['python3','scripts/mkpatch.py',module,base]+FILES+[base1],cwd=ROOT,check=True)
subprocess.run(['rm','-rf',os.path.join(ROOT,'tests/fixtures/__pycache__')],check=False)
subprocess.run(['chmod','-R','a-w',os.path.join(ROOT,'tests/fixtures')],check=False)
print('patch ' + module); print('base ' + base); print('files ' + ' '.join(FILES)); print('delete ' + base1)
