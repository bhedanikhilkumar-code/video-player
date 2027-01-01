#!/usr/bin/env python3
"""Round 17225 (w2): the library reopens on the list you were on."""
import hashlib, io, os, re, subprocess
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N='17225'
PREP='scripts/prep-module-17225.py'
GUARD='tests/round17225-the-library-reopens-on-the-list-you-were-on.browser.cjs'
GUARD_SRC='/tmp/guard17135.cjs'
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

MARK = 'libScopeRidesPrefs17225'
if MARK in s:
    print('prep: this round is already on main, stopping'); raise SystemExit(3)

C_OLD = 'if (typeof saved.mediaResume347 === "boolean") prefs.mediaResume347 = saved.mediaResume347;'
C_NEW = ('if (typeof saved.mediaResume347 === "boolean") prefs.mediaResume347 = saved.mediaResume347; '
         '/* Round 17225 (w2): the scope chips write libScope, so the load has to carry it back - this block reads key by key. */ '
         'if (typeof saved.libScope === "string") prefs.libScope = saved.libScope;')
A_OLD = 'var prefs = { statsCompact: false,'
A_NEW = ('/* Round 17225 (w2): the library scope is a stored preference - the chip row remembers the list you were on. */\n'
         '  var prefs = { libScope: "all", statsCompact: false,')
assert s.count(A_OLD)==1, 'prefs default anchor: %d' % s.count(A_OLD)
s = s.replace(A_OLD, A_NEW)

B_OLD = """      b.addEventListener("click", function () {
        libScope = b.getAttribute("data-scope");
        libScopeBtns.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); x.classList.toggle("active", x === b); }); // round 336: the chosen scope had no visible selected state
        applyLibSearch();
      });
    });
  })();"""
B_NEW = """      b.addEventListener("click", function () {
        libScope = b.getAttribute("data-scope");
        libScopeBtns.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); x.classList.toggle("active", x === b); }); // round 336: the chosen scope had no visible selected state
        /* %(mark)s: the chosen list rides prefs, so the next visit opens on it. */
        prefs.libScope = libScope; savePrefs();
        applyLibSearch();
      });
    });
    /* %(mark)s: the chip row forgot the list between visits - every load pressed All and hid the list the person keeps
       open. The stored scope is painted here, before the first applyLibSearch below, and only when a chip claims it. */
    (function () {
      var want17225 = prefs.libScope;
      if (!want17225 || want17225 === libScope) return;
      var chip17225 = null;
      libScopeBtns.forEach(function (x) { if (x.getAttribute("data-scope") === want17225) chip17225 = x; });
      if (!chip17225) return;
      libScope = want17225;
      libScopeBtns.forEach(function (x) { x.setAttribute("aria-pressed", String(x === chip17225)); x.classList.toggle("active", x === chip17225); });
    })();
  })();""" % {'mark': MARK}
assert s.count(B_OLD)==1, 'scope block anchor: %d' % s.count(B_OLD)
assert s.count(C_OLD)==1, 'prefs load anchor: %d' % s.count(C_OLD)
s = s.replace(C_OLD, C_NEW).replace(B_OLD, B_NEW)

new1 = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
write(base1, s) if new1 == base1 else None
if new1 != base1:
    write(new1, s)
    if os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    else:
        print('prep: the base bundle is already gone, re-applying onto the prepared tree')
    write('index.html', page0.replace(base1, new1))
    write('scripts/bundles.manifest', man0.replace(base1, new1))
subprocess.run(['node','--check',os.path.join(ROOT,new1)],cwd=ROOT,check=True)
_self=os.path.abspath(__file__); _dst=os.path.join(ROOT,PREP)
if _self!=_dst: io.open(_dst,'w',encoding='utf-8',newline=chr(10)).write(io.open(_self,encoding='utf-8').read())
io.open(os.path.join(ROOT,GUARD),'w',encoding='utf-8',newline='\n').write(io.open(GUARD_SRC,encoding='utf-8').read())
FILES = ['index.html', new1, 'scripts/bundles.manifest', GUARD, 'package.json', PREP]
module='/tmp/patch-module-%s.py'%N
subprocess.run(['python3','scripts/mkpatch.py',module,base]+FILES+[base1],cwd=ROOT,check=True)
subprocess.run(['rm','-rf',os.path.join(ROOT,'tests/fixtures/__pycache__')],check=False)
subprocess.run(['chmod','-R','a-w',os.path.join(ROOT,'tests/fixtures')],check=False)
print('patch ' + module); print('base ' + base); print('files ' + ' '.join(FILES)); print('delete ' + base1)
