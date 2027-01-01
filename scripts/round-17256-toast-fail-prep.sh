#!/bin/sh
# Round 17256 (toast component): a failure note does not hand back a success it displaced.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=17256
GUARD="tests/round7600-lp-save-strip.browser.cjs"
PREP="scripts/round-$N-toast-fail-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
OLDB1=$(git ls-files 'app-1.*.js')
OLDB3=$(git ls-files 'app-3.*.js')
BASE_CHK=$(git rev-parse HEAD)
if git cat-file -e "$BASE_CHK:$OLDB1" 2>/dev/null && git show "$BASE_CHK:$OLDB1" | grep -q "Round 17256 (toast component)"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
python3 - "$N" <<'PYKQ'
import hashlib, os, re
html = open('index.html', encoding='utf-8').read()
man = open('scripts/bundles.manifest', encoding='utf-8').read()

def bundle_name(n):
    m = re.search(r'app-%d\.([0-9a-f]{10})\.js' % n, html)
    if not m:
        raise SystemExit('prep: index.html names no app-%d bundle' % n)
    return 'app-%d.%s.js' % (n, m.group(1))

def rewrite(n, transform, marker):
    global html, man
    old = bundle_name(n)
    src = open(old, encoding='utf-8', newline='').read()
    if marker in src:
        print('prep: already - app-%d already carries the round' % n)
        return old, old
    src = transform(src)
    data = src.encode('utf-8')
    new = 'app-%d.%s.js' % (n, hashlib.sha1(data).hexdigest()[:10])
    if new != old:
        open(new, 'wb').write(data)
        os.remove(old)
        html = html.replace(old, new, 1)
        man = re.sub(r'^app-%d\.[0-9a-f]{10}\.js [0-9a-f]{10}$' % n, new + ' ' + new.split('.')[1], man, count=1, flags=re.M)
    return old, new

def app1(src):
    a = '    var keep = !!(opts && opts.keep), now = !!(opts && opts.now), kind = (opts && opts.kind) || "";'
    b = ('    var keep = !!(opts && opts.keep), now = !!(opts && opts.now), kind = (opts && opts.kind) || ((opts && opts.fail) ? "fail" : "");\n'
         '    /* Round 17256 (toast component): a failure note had no kind, so the component could not tell what it was displacing. */')
    if src.count(a) != 1: raise SystemExit('prep: REFUSED - the kind line matched ' + str(src.count(a)) + ' time(s)')
    src = src.replace(a, b, 1)
    a2 = '        if (opts && opts.fail) {\n          var cut8725 = "";'
    b2 = ('        /* Round 17256 (toast component): round 8725 hands back the note a failure displaces, so a warning cut by a warning is still read.\n'
          '           It handed back ANY note, so a SUCCESS sentence cut by a failure came back 2600 ms later and the line ended on a claim that the\n'
          '           save had worked - measured on the frame strip: "Frame 3 of 8 could not be captured. Nothing was saved." was followed by\n'
          '           "Frame download requested. Your browser chooses where it is saved." with nothing written. A failure hands back only a failure. */\n'
          '        if (opts && opts.fail && toastKind9263 === "fail") {\n          var cut8725 = "";')
    if src.count(a2) != 1: raise SystemExit('prep: REFUSED - the 8725 fail branch matched ' + str(src.count(a2)) + ' time(s)')
    src = src.replace(a2, b2, 1)
    a3 = '            requeue8725 = true;\n          }\n        }'
    b3 = '            requeue8725 = true;\n          }\n          requeue8725 = true;\n        }'
    if src.count(a3) != 1: raise SystemExit('prep: REFUSED - the requeue tail matched ' + str(src.count(a3)) + ' time(s)')
    src = src.replace(a3, b3, 1)
    a4 = '    if (now && toastEl && toastEl.classList.contains("show") && toastMsg9263 && toastMsg9263 !== String(msg)) {'
    b4 = ('    /* Round 17256 (toast component): round 9385 hands back the note this one took the line from, and that is right for two answers or\n'
          '       two warnings. It is wrong when the note taking the line is a FAILURE and the note it displaced is not: the older sentence comes\n'
          '       back after the failure and reads as its result. The displaced note is handed back only when it is itself a failure. */\n'
          '    if (now && toastEl && toastEl.classList.contains("show") && toastMsg9263 && toastMsg9263 !== String(msg)\n'
          '        && !(kind === "fail" && toastKind9263 !== "fail")) {')
    if src.count(a4) != 1: raise SystemExit('prep: REFUSED - the 9385 push matched ' + str(src.count(a4)) + ' time(s)')
    return src.replace(a4, b4, 1)

def app3(src):
    a = '    function fail7600(i) { toast(T("Frame {i} of {n} could not be captured. Nothing was saved.").replace("{i}", i).replace("{n}", STRIP_N7600)); }'
    b = ('    /* Round 17256 (toast component): this failure was raised through the plain toast, so the component could not tell it was a\n'
         '       failure and handed back the success sentence it displaced. It goes through the app\'s own failure path now. */\n'
         '    function fail7600(i) { window.toastFail9064(T("Frame {i} of {n} could not be captured. Nothing was saved.").replace("{i}", i).replace("{n}", STRIP_N7600)); }')
    if src.count(a) != 1: raise SystemExit('prep: REFUSED - fail7600 matched ' + str(src.count(a)) + ' time(s)')
    return src.replace(a, b, 1)

o1, n1 = rewrite(1, app1, 'Round 17256 (toast component): a failure note had no kind')
o3, n3 = rewrite(3, app3, 'Round 17256 (toast component): this failure was raised through the plain toast')
open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(man)
for f in sorted(os.listdir('.')):
    if re.match(r'app-[0-9]\.[0-9a-f]{10}\.js$', f) and ('"' + f + '"') not in html:
        os.remove(f); print('prep: removed stray ' + f)
print('prep: app-1 ' + o1 + ' -> ' + n1)
print('prep: app-3 ' + o3 + ' -> ' + n3)
print('prep: a failure note hands back only a failure, and the strip raises its failure through toastFail9064')
PYKQ

python3 - <<'PYG'
p = 'tests/round7600-lp-save-strip.browser.cjs'
s = open(p, encoding='utf-8').read()
if 'window.__notes7600' in s:
    print('prep: already - the guard records the notes')
else:
    OLD = """  await p.evaluate(()=>document.querySelector('#lpSaveStrip7600').click());
  await p.waitForTimeout(6000);
  const failToast=await toastText();
  assert.match(failToast,/Frame 3 of 8 could not be captured/,'it names the frame that failed: "'+failToast+'"');
  assert.match(failToast,/Nothing was saved/,'and says nothing was written: "'+failToast+'"');"""
    NEW = """  /* Round 17256: this read slept six seconds and then looked at the toast. A note lives 2200 ms, so the failure sentence was gone
     by then - the guard only ever saw anything because the defect this round fixes put the SUCCESS sentence back on the line 2.6 s
     after the failure. Measured on the base at 2026-01-01 02:13 IST: notes "Frame download requested..." -> "Frame 3 of 8 could
     not be captured. Nothing was saved." -> "Frame download requested..." again. The notes are recorded as they appear now, and
     the round's own claim is asserted on the record: the failure names its frame, says nothing was written, and NO success
     sentence follows it. */
  await p.evaluate(()=>{
    window.__notes7600=[];
    const rec=()=>{const t=document.querySelector('#vpToast');const x=t?(t.textContent||'').replace(/\\s+/g,' ').trim():'';const last=window.__notes7600[window.__notes7600.length-1];if(x&&last!==x)window.__notes7600.push(x);};
    new MutationObserver(rec).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true}); rec();
  });
  await p.evaluate(()=>document.querySelector('#lpSaveStrip7600').click());
  await p.waitForTimeout(6000);
  const notes=await p.evaluate(()=>window.__notes7600);
  const failToast=(notes.filter((n)=>/could not be captured/.test(n)).pop())||'';
  assert.match(failToast,/Frame 3 of 8 could not be captured/,'it names the frame that failed: '+JSON.stringify(notes));
  assert.match(failToast,/Nothing was saved/,'and says nothing was written: '+JSON.stringify(notes));
  const afterFail=notes.slice(notes.indexOf(failToast)+1);
  assert.deepEqual(afterFail.filter((n)=>/Frame download requested/.test(n)),[],'and no success sentence comes back after the failure: '+JSON.stringify(notes));"""
    if s.count(OLD) != 1:
        raise SystemExit('prep: REFUSED - the six-second read matched ' + str(s.count(OLD)) + ' time(s)')
    open(p, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW, 1))
    print('prep: the strip guard records the notes and asserts no success sentence follows the failure')
PYG

if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
NEWB1=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
NEWB3=$(python3 -c "import re;print(re.search(r'app-3\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-toast-fail.py" "$BASE" "$NEWB1" "$OLDB1" "$NEWB3" "$OLDB3" index.html scripts/bundles.manifest "$GUARD" "$PREP" >/dev/null
PKGSHA=$(git show "$BASE:package.json" | sha256sum | cut -d' ' -f1)
printf 'BASEFILE_41 = "package.json %s"\nDECLARATIONS_ONLY_41 = "package.json"\n' "$PKGSHA" >> "/tmp/module-$N-toast-fail.py"
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-toast-fail.py"
echo "base $BASE"
echo "files $NEWB1 $NEWB3 index.html scripts/bundles.manifest package.json $GUARD $PREP"
echo "delete $OLDB1 $OLDB3"
echo "patch /tmp/module-$N-toast-fail.py"
