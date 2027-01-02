#!/usr/bin/env python3
"""Round 17326 (w2): the empty-file line promises the undo that works, in step with the session line."""
import hashlib, io, os, re, subprocess
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N='17326'
GUARD='tests/round8911-empty-file-says-the-playing-file-went.browser.cjs'
MARK='w2r17326mark'
def run(a, check=True): return subprocess.run(a,cwd=ROOT,capture_output=True,text=True,check=check).stdout
def write(p,s): io.open(os.path.join(ROOT,p),'w',encoding='utf-8',newline='\n').write(s)
base = os.environ.get('VP_BASE') or run(['git','rev-parse','HEAD']).strip()
page0 = run(['git','show',base+':index.html']); man0 = run(['git','show',base+':scripts/bundles.manifest'])
write('index.html', page0); write('scripts/bundles.manifest', man0)
for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-\d\.[0-9a-f]{10}\.js', f) and ('"%s"' % f) not in page0:
        os.remove(os.path.join(ROOT,f)); print('prep: swept a stray bundle ' + f)
named = dict()
for k in ('app-1','app-3'):
    named[k] = re.findall(k + r'\.[0-9a-f]{10}\.js', page0)
    assert len(named[k])==1, k
b1, b3 = named['app-1'][0], named['app-3'][0]
s1 = run(['git','show',base+':'+b1]); s3 = run(['git','show',base+':'+b3])
if MARK in s1:
    print('prep: this round is already on main, stopping'); raise SystemExit(3)
A_OLD = """    window.__vpUndoArmed9075 = vpUndoArmed9075;"""
A_NEW = """    window.__vpUndoArmed9075 = vpUndoArmed9075;
    /* %(m)s (w2): the empty-file pick writes #lpFileErr through emptyFileLine8660() a moment BEFORE the undo toast arms, so
       that line was handed the plain sentence while #lpSessionMsg carried the Alt+Z offer from the same instant - two lines
       describing one state differently, measured at +1600 ms with the undo armed. This answers with the offer only once the
       undo really is armed (never before, so the promise never outlives the key), and calls back so the caller writes it
       through its own line helper. */
    window.__vpWhenUndoArmed8660 = function (cb) {
      var full = vpOfferByPointer16949(
        "This file is empty (0 bytes). Choose another file. The file that was playing was replaced - press Alt+Z to bring it back.",
        "This file is empty (0 bytes). Choose another file. The file that was playing was replaced - tap Undo to put it back.");
      if (typeof cb !== "function") return full;
      if (vpUndoArmed9075()) { cb(full); return full; }
      var up8660 = 0;
      var t8660 = setInterval(function () {
        up8660++;
        if (vpUndoArmed9075()) { clearInterval(t8660); cb(full); return; }
        if (up8660 > 16) clearInterval(t8660);
      }, 250);
      return null;
    };""" % {'m': MARK}
assert s1.count(A_OLD)==1, 'app-1 anchor %d' % s1.count(A_OLD)
s1 = s1.replace(A_OLD, A_NEW)
B_OLD = """window.lpSay3451("lpFileErr", window.__vpEmptyFileLine8660());"""
B_NEW = """window.lpSay3451("lpFileErr", window.__vpEmptyFileLine8660()); if (window.__vpWhenUndoArmed8660) window.__vpWhenUndoArmed8660(function (full8660) { window.lpSay3451("lpFileErr", full8660); });"""
assert s3.count(B_OLD)==1, 'app-3 anchor %d' % s3.count(B_OLD)
s3 = s3.replace(B_OLD, B_NEW)
sg = run(['git','show',base+':'+GUARD])
G_OLD = """  await p.locator('#lpFile').setInputFiles({ name: 'empty.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(0) });
  await p.waitForTimeout(1500);"""
G_NEW = """  await p.locator('#lpFile').setInputFiles({ name: 'empty.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(0) });
  /* Round 17326 (w2): the line lands a moment after the pick - measured at +1600 ms on a busy box - and the undo it promises
     arms a moment after that, so this waits for both lines to be written and for the undo to be armed before reading: the
     state the sentence is about is the armed one, and reading earlier reads a half-built screen. */
  await p.waitForFunction(() => {
    const f = document.getElementById('lpFileErr'), s = document.getElementById('lpSessionMsg');
    const armed = typeof window.__vpUndoArmed9075 === 'function' ? window.__vpUndoArmed9075() : true;
    return !!f && !f.hidden && (f.textContent || '').trim().length > 0 && !!s && (s.textContent || '').trim().length > 0 && armed;
  }, null, { timeout: 20000 });
  await p.waitForTimeout(400);"""
assert sg.count(G_OLD)==1, 'guard anchor'
sg = sg.replace(G_OLD, G_NEW)
io.open(os.path.join(ROOT,GUARD),'w',encoding='utf-8',newline='\n').write(sg)
print('prep: the guard waits for the line')
n1 = 'app-1.%s.js' % hashlib.sha1(s1.encode('utf-8')).hexdigest()[:10]
n3 = 'app-3.%s.js' % hashlib.sha1(s3.encode('utf-8')).hexdigest()[:10]
for old, new, body in ((b1,n1,s1),(b3,n3,s3)):
    write(new, body)
    if os.path.exists(os.path.join(ROOT, old)): os.remove(os.path.join(ROOT, old))
    else: print('prep: %s already gone, re-applying' % old)
page = page0.replace(b1, n1).replace(b3, n3)
man = man0.replace(b1, n1).replace(b3, n3)
write('index.html', page); write('scripts/bundles.manifest', man)
subprocess.run(['node','--check',os.path.join(ROOT,n1)],cwd=ROOT,check=True)
subprocess.run(['node','--check',os.path.join(ROOT,n3)],cwd=ROOT,check=True)
_self=os.path.abspath(__file__); _dst=os.path.join(ROOT,'scripts/prep-module-%s.py'%N)
if _self!=_dst: io.open(_dst,'w',encoding='utf-8',newline=chr(10)).write(io.open(_self,encoding='utf-8').read())
FILES=['index.html', n1, n3, 'scripts/bundles.manifest', GUARD, 'package.json', 'scripts/prep-module-%s.py'%N]
module='/tmp/patch-module-%s.py'%N
subprocess.run(['python3','scripts/mkpatch.py',module,base]+FILES+[b1,b3],cwd=ROOT,check=True)
print('patch '+module); print('base '+base); print('files '+' '.join(FILES)); print('delete '+b1+' '+b3)
