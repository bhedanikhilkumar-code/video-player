#!/bin/sh
# Round <N> (w16): the pick chip says which way it went.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-pick-chip-says-when-it-is-on.browser.cjs"
[ -f "scripts/round-$N-pick-prep.sh" ] || cp "$0" "scripts/round-$N-pick-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ]; then git reset --hard --quiet "$BASE"; fi
python3 - "$N" <<'PY'
import hashlib, os, re, sys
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

if 'eW16pick' in src:
    sweep(old)
    print('prep: the pick chip already says which way it went')
    raise SystemExit(0)

OLD = '''  if (qPickBtn) qPickBtn.addEventListener("click", function () {
    prefs.qPick = !qPickOn(); if (!prefs.qPick) qPicked = [];
    savePrefs(); renderLib(); vpPop(qPickBtn);
  });'''
NEW = '''  if (qPickBtn) qPickBtn.addEventListener("click", function () {
    prefs.qPick = !qPickOn(); if (!prefs.qPick) qPicked = [];
    savePrefs(); renderLib(); vpPop(qPickBtn);
    /* Round W16: this chip flipped aria-pressed and swapped the queue panel into pick mode without saying which way it
       went - the bar's own "Tap videos to pick them." is a hint about what to do next, and turning it off said nothing at
       all. Its three neighbours on the same row each say their state, so this one does too. */
    try { if (window.toast) window.toast(T("Pick many") + ": " + T(prefs.qPick ? "on" : "off")); } catch (eW16pick) {}
  });'''
n = src.count(OLD)
if n != 1:
    raise SystemExit('prep: REFUSED - the pick chip handler matched ' + str(n) + ' time(s), not once')
src = src.replace(OLD, NEW, 1)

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
print('prep: the pick chip says which way it went')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import base64, sys
num, path = sys.argv[1], sys.argv[2]
PAYLOAD = "Ly8gR1VBUkQtQlVER0VUOiAxMjAgcyAtIGl0IGJvb3RzIHRoZSBwYWdlIG9uY2UgYW5kIHR1cm5zIHRoZSBwaWNrIGNoaXAgb24gYW5kIG9mZiwgcmVhZGluZyBldmVyeSBsaXZlIHJlZ2lvbi4KLy8gUnVuOiBub2RlIHRlc3RzL3JvdW5kTlVNLXRoZS1waWNrLWNoaXAtc2F5cy13aGVuLWl0LWlzLW9uLmJyb3dzZXIuY2pzCi8vIFJvdW5kIE5VTSAodzE2KTogdGhlICJQaWNrIG1hbnkiIGNoaXAgbmV2ZXIgc2F5cyBpdHMgb3duIHN0YXRlLiBNZWFzdXJlZCBhdCAzOTB4ODQ0IG9uIHRoZSBiYXNlOiB0dXJuaW5nIGl0IG9uIHNob3dlZAovLyB0aGUgcGljayBiYXIgYW5kIHNhaWQgb25seSAiVGFwIHZpZGVvcyB0byBwaWNrIHRoZW0uIiAtIGEgaGludCBhYm91dCB3aGF0IHRvIGRvIG5leHQsIG5vdCB3aGljaCB3YXkgdGhlIGNoaXAgd2VudCAtIGFuZAovLyB0dXJuaW5nIGl0IG9mZiBzYWlkIG5vdGhpbmcgYXQgYWxsLiBJdHMgdGhyZWUgbmVpZ2hib3VycyBvbiB0aGUgc2FtZSByb3cgKCJTa2lwIHdhdGNoZWQiLCAiUmVtb3ZlIHBsYXllZCIsICJXYXRjaCBsYXRlcgovLyBmZWVkIikgZWFjaCBzYXkgdGhlaXIgc3RhdGUsIHNvIGEgcmVhZGVyIG1vdmluZyBhbG9uZyB0aGF0IHJvdyBoZWFyZCB0aHJlZSBvZiBmb3VyIGNoaXBzIGFuZCBoYWQgdG8gZ3Vlc3MgYXQgdGhlIGZvdXJ0aC4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7Cgpwcm9jZXNzLmNoZGlyKF9fZGlybmFtZSArICcvLi4nKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGNvbnN0IGxpc3RlbiA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gewogICAgd2luZG93Ll9faGVhcmQgPSBbXTsKICAgIGlmICh3aW5kb3cuX19tb1cpIHdpbmRvdy5fX21vVy5kaXNjb25uZWN0KCk7CiAgICB3aW5kb3cuX19tb1cgPSBuZXcgTXV0YXRpb25PYnNlcnZlcigobXMpID0+IHsKICAgICAgbXMuZm9yRWFjaCgobSkgPT4gewogICAgICAgIGNvbnN0IGhvc3QgPSAobS50YXJnZXQubm9kZVR5cGUgPT09IDMgPyBtLnRhcmdldC5wYXJlbnRFbGVtZW50IDogbS50YXJnZXQpOwogICAgICAgIGlmICghaG9zdCkgcmV0dXJuOwogICAgICAgIGNvbnN0IHJvb3QgPSBob3N0LmNsb3Nlc3QoJ1thcmlhLWxpdmVdLFtyb2xlPSJzdGF0dXMiXSxbcm9sZT0iYWxlcnQiXScpOwogICAgICAgIGlmICghcm9vdCkgcmV0dXJuOwogICAgICAgIGNvbnN0IGxpdmUgPSAocm9vdC5nZXRBdHRyaWJ1dGUoJ2FyaWEtbGl2ZScpIHx8ICcnKS50b0xvd2VyQ2FzZSgpOwogICAgICAgIGNvbnN0IHJvbGUgPSAocm9vdC5nZXRBdHRyaWJ1dGUoJ3JvbGUnKSB8fCAnJykudG9Mb3dlckNhc2UoKTsKICAgICAgICBpZiAoIShsaXZlID09PSAncG9saXRlJyB8fCBsaXZlID09PSAnYXNzZXJ0aXZlJyB8fCAoKHJvbGUgPT09ICdzdGF0dXMnIHx8IHJvbGUgPT09ICdhbGVydCcpICYmIGxpdmUgIT09ICdvZmYnKSkpIHJldHVybjsKICAgICAgICBjb25zdCByID0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTsKICAgICAgICBpZiAoIShyLndpZHRoID4gMCAmJiByLmhlaWdodCA+IDApKSByZXR1cm47CiAgICAgICAgY29uc3QgdCA9IChyb290LnRleHRDb250ZW50IHx8ICcnKS50cmltKCkucmVwbGFjZSgvXHMrL2csICcgJyk7CiAgICAgICAgaWYgKHQpIHdpbmRvdy5fX2hlYXJkLnB1c2godCk7CiAgICAgIH0pOwogICAgfSk7CiAgICBBcnJheS5mcm9tKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ1thcmlhLWxpdmVdLFtyb2xlPSJzdGF0dXMiXSxbcm9sZT0iYWxlcnQiXScpKS5mb3JFYWNoKChlKSA9PiB3aW5kb3cuX19tb1cub2JzZXJ2ZShlLCB7IGNoaWxkTGlzdDogdHJ1ZSwgc3VidHJlZTogdHJ1ZSwgY2hhcmFjdGVyRGF0YTogdHJ1ZSB9KSk7CiAgfSk7CiAgY29uc3QgaGVhcmQgPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IEFycmF5LmZyb20obmV3IFNldCh3aW5kb3cuX19oZWFyZCkpKTsKCiAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3aWR0aDogMzkwLCBoZWlnaHQ6IDg0NCB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBsb2NhbFN0b3JhZ2UuY2xlYXIoKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJywgbGFuZ1BpY2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsKICAgIGNvbnN0IG1rID0gKHQsIGlkKSA9PiAoeyBpZCwgdGl0bGU6IHQsIHRzOiBEYXRlLm5vdygpIH0pOwogICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnLCBKU09OLnN0cmluZ2lmeSh7CiAgICAgIHF1ZXVlOiBbbWsoJ0FscGhhJywgJ2FhYWFhYWFhYWExJyksIG1rKCdCcmF2bycsICdhYWFhYWFhYWFhMicpXSwgZmF2czogW10sIGxhdGVyOiBbXSwgaGlzdDogW10sCiAgICB9KSk7CiAgfSk7CiAgYXdhaXQgYm9vdCgpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTQwMCk7CgogIGZvciAoY29uc3QgW3R1cm4sIHdhbnRdIG9mIFtbMSwgJ29uJ10sIFswLCAnb2ZmJ11dKSB7CiAgICBhd2FpdCBsaXN0ZW4oKTsKICAgIGF3YWl0IHAubG9jYXRvcignI3FQaWNrQnRuJykuY2xpY2soKTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTQwMCk7CiAgICBjb25zdCBwcmVzc2VkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncVBpY2tCdG4nKS5nZXRBdHRyaWJ1dGUoJ2FyaWEtcHJlc3NlZCcpKTsKICAgIGFzc2VydC5lcXVhbChwcmVzc2VkLCB3YW50ID09PSAnb24nID8gJ3RydWUnIDogJ2ZhbHNlJywgJ3RoZSBjaGlwIHJlYWxseSB0dXJuZWQgJyArIHdhbnQpOwogICAgY29uc3QgbGluZXMgPSBhd2FpdCBoZWFyZCgpOwogICAgY29uc3QgbGluZSA9IGxpbmVzLmZpbHRlcigodCkgPT4gL1BpY2sgbWFueTpccyoob258b2ZmKS9pLnRlc3QodCkpOwogICAgYXNzZXJ0LmVxdWFsKGxpbmUubGVuZ3RoLCAxLCAndHVybmluZyBwaWNrIG1vZGUgJyArIHdhbnQgKyAnIHNheXMgc28gb25jZSwgaGVhcmQgJyArIEpTT04uc3RyaW5naWZ5KGxpbmVzKSk7CiAgICBhc3NlcnQub2sobmV3IFJlZ0V4cCh3YW50LCAnaScpLnRlc3QobGluZVswXSksICdhbmQgaXQgc2F5cyB3aGljaCB3YXkgdGhlIGNoaXAgd2VudCAoJyArIHdhbnQgKyAnKSwgaGVhcmQgJyArIEpTT04uc3RyaW5naWZ5KGxpbmVbMF0pKTsKICB9CgogIC8vIGFuZCB0aGUgcGljayBiYXIgcmVhbGx5IHdhcyBvbiBzY3JlZW4gd2hpbGUgaXQgd2FzIG9uOiB0aGUgY2hpcCdzIHdvcmRzIG1hdGNoIHdoYXQgdGhlIHBhZ2UgZGlkCiAgYXdhaXQgcC5sb2NhdG9yKCcjcVBpY2tCdG4nKS5jbGljaygpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoOTAwKTsKICBjb25zdCBiYXIgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdxUGlja0JhcicpOyBjb25zdCByID0gYi5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTsgcmV0dXJuIHsgaGlkZGVuOiBiLmhpZGRlbiwgZHJhd246IHIud2lkdGggPiAwICYmIHIuaGVpZ2h0ID4gMCB9OyB9KTsKICBhc3NlcnQub2soIWJhci5oaWRkZW4gJiYgYmFyLmRyYXduLCAndHVybmluZyBwaWNrIG1vZGUgb24gc2hvd3MgdGhlIHBpY2sgYmFyOiAnICsgSlNPTi5zdHJpbmdpZnkoYmFyKSk7CgogIGNvbnNvbGUubG9nKCdQQVNTIHJvdW5kTlVNOiB0aGUgcGljayBjaGlwIHNheXMgd2hlbiBpdCBpcyBvbiBhbmQgd2hlbiBpdCBpcyBvZmYsIG9uY2UgZWFjaCcpOwp9KTsK"
open(path, "w", encoding="utf-8").write(base64.b64decode(PAYLOAD).decode("utf-8").replace("NUM", num))
print("prep: wrote " + path)
PYG
fi
BASE=$(git rev-parse HEAD)
NEWB=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
OLDB=$(python3 -c "import re,subprocess;n=re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0);print(' '.join([f for f in subprocess.run(['git','ls-files','app-1.*.js'],capture_output=True,text=True).stdout.split() if f!=n]))")
python3 scripts/mkpatch.py "/tmp/module-$N-pick.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "scripts/round-$N-pick-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-pick.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD scripts/round-$N-pick-prep.sh"
for d in $OLDB; do echo "delete $d"; done
echo "patch /tmp/module-$N-pick.py"
