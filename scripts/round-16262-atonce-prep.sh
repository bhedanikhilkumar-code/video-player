#!/bin/sh
# Round <N> (w16): every language change is said at once, by the region, before the repaint starts.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-every-language-change-is-said-at-once.browser.cjs"
[ -f "scripts/round-$N-atonce-prep.sh" ] || cp "$0" "scripts/round-$N-atonce-prep.sh"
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

if 'sayLangNowW16' in src:
    sweep(old)
    print('prep: the language line already goes out at the press')
    raise SystemExit(0)

def once(text, before, after, label):
    n = text.count(before)
    if n != 1:
        raise SystemExit('prep: REFUSED - ' + label + ' matched ' + str(n) + ' time(s), not once')
    return text.replace(before, after, 1)

LOOP_OLD = '''    var all = document.querySelectorAll('[aria-live], [role="status"], [role="alert"]');
    var held = [];
    for (var i = 0; i < all.length; i++) {
      held.push([all[i], all[i].getAttribute("aria-live")]);
      all[i].setAttribute("aria-live", "off");
    }'''
LOOP_NEW = '''    var all = document.querySelectorAll('[aria-live], [role="status"], [role="alert"]');
    var held = [];
    for (var i = 0; i < all.length; i++) {
      /* Round W16: the language line is said here, before the repaint begins, and its region is never muted. Measured on
         the base: a Gujarati switch said nothing for seconds - the line waited for the pack to land - and then arrived
         after the next switch, naming a language the person had already left. The word is known at the press; the page
         follows when the pack does. */
      if (all[i].id === "langSaid") continue;
      held.push([all[i], all[i].getAttribute("aria-live")]);
      all[i].setAttribute("aria-live", "off");
    }
    (function sayLangNowW16() {
      var el = document.getElementById("langSaid");
      if (!el) return;
      el.textContent = "";
      setTimeout(function () { el.textContent = T("Language") + ": " + (LANG_SAID8728[lg] || lg); }, 0);
    })();'''
src = once(src, LOOP_OLD, LOOP_NEW, 'the quiet window loop')

SAID_OLD = '''      var said = document.getElementById("langSaid");
      if (said) {
        said.textContent = "";
        setTimeout(function () { said.textContent = T("Language") + ": " + (LANG_SAID8728[lg] || lg); }, 80);
      }
'''
src = once(src, SAID_OLD, '', 'the restore language line')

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
print('prep: every language change is said at the press, and the page follows the pack')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import base64, sys
num, path = sys.argv[1], sys.argv[2]
PAYLOAD = "Ly8gR1VBUkQtQlVER0VUOiAxMjAgcyAtIGl0IGJvb3RzIHRoZSBwYWdlIG9uY2UgYXQgYSBwaG9uZSB3aWR0aCBhbmQgY2hhbmdlcyB0aGUgbGFuZ3VhZ2UgdGhyZWUgdGltZXMgKGVuLCBoaSwgZ3UpLCB0aW1pbmcKLy8gdGhlIGxpbmUgdGhhdCBhbnN3ZXJzIGVhY2ggcHJlc3MuCi8vIFJ1bjogbm9kZSB0ZXN0cy9yb3VuZE5VTS1ldmVyeS1sYW5ndWFnZS1jaGFuZ2UtaXMtc2FpZC1hdC1vbmNlLmJyb3dzZXIuY2pzCi8vIFJvdW5kIE5VTSAodzE2KTogdGhlIGxhbmd1YWdlIGxpbmUgd2FpdGVkIGZvciB0aGUgbGFuZ3VhZ2UgcGFjay4gTWVhc3VyZWQgb24gdGhlIGJhc2UgYXQgMzkweDg0NDogdGhlIEd1amFyYXRpIHN3aXRjaAovLyBzYWlkIG5vdGhpbmcgYXQgYWxsIGZvciBzZWNvbmRzLCBhbmQgdGhlIGxpbmUgdHVybmVkIHVwIGFmdGVyIHRoZSBuZXh0IHN3aXRjaCwgbmFtaW5nIGEgbGFuZ3VhZ2UgdGhlIHBlcnNvbiBoYWQgYWxyZWFkeQovLyBsZWZ0LiBUaGUgd29yZCBpcyBrbm93biBhdCB0aGUgcHJlc3MsIHNvIGl0IGlzIHNhaWQgYXQgdGhlIHByZXNzOiB0aGUgcmVnaW9uIGlzIG5ldmVyIG11dGVkIGJ5IHRoZSByZXBhaW50IGFuZCB0aGUgbGluZQovLyBnb2VzIG91dCBiZWZvcmUgdGhlIHBhaW50IHN0YXJ0cy4gVGhlIHBhZ2Ugc3RpbGwgZm9sbG93cyB3aGVuIHRoZSBwYWNrIGxhbmRzLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKCnByb2Nlc3MuY2hkaXIoX19kaXJuYW1lICsgJy8uLicpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3aWR0aDogMzkwLCBoZWlnaHQ6IDg0NCB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBsb2NhbFN0b3JhZ2UuY2xlYXIoKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJywgbGFuZ1BpY2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsKICB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg5MDApOwoKICBjb25zdCBjYXNlcyA9IFsKICAgIHsgdG86ICdoaScsIG5hbWU6ICfgpLngpL/gpKjgpY3gpKbgpYAnIH0sCiAgICB7IHRvOiAnZ3UnLCBuYW1lOiAn4KqX4KuB4Kqc4Kqw4Kq+4Kqk4KuAJyB9LAogICAgeyB0bzogJ2VuJywgbmFtZTogJ0VuZ2xpc2gnIH0sCiAgXTsKICBmb3IgKGNvbnN0IGMgb2YgY2FzZXMpIHsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgICB3aW5kb3cuX19oZWFyZCA9IFtdOwogICAgICBpZiAod2luZG93Ll9fbW9XKSB3aW5kb3cuX19tb1cuZGlzY29ubmVjdCgpOwogICAgICB3aW5kb3cuX19tb1cgPSBuZXcgTXV0YXRpb25PYnNlcnZlcigobXMpID0+IHsKICAgICAgICBtcy5mb3JFYWNoKChtKSA9PiB7CiAgICAgICAgICBjb25zdCBob3N0ID0gKG0udGFyZ2V0Lm5vZGVUeXBlID09PSAzID8gbS50YXJnZXQucGFyZW50RWxlbWVudCA6IG0udGFyZ2V0KTsKICAgICAgICAgIGlmICghaG9zdCkgcmV0dXJuOwogICAgICAgICAgY29uc3Qgcm9vdCA9IGhvc3QuY2xvc2VzdCgnW2FyaWEtbGl2ZV0sW3JvbGU9InN0YXR1cyJdLFtyb2xlPSJhbGVydCJdJyk7CiAgICAgICAgICBpZiAoIXJvb3QpIHJldHVybjsKICAgICAgICAgIGNvbnN0IGxpdmUgPSAocm9vdC5nZXRBdHRyaWJ1dGUoJ2FyaWEtbGl2ZScpIHx8ICcnKS50b0xvd2VyQ2FzZSgpOwogICAgICAgICAgY29uc3Qgcm9sZSA9IChyb290LmdldEF0dHJpYnV0ZSgncm9sZScpIHx8ICcnKS50b0xvd2VyQ2FzZSgpOwogICAgICAgICAgaWYgKCEobGl2ZSA9PT0gJ3BvbGl0ZScgfHwgbGl2ZSA9PT0gJ2Fzc2VydGl2ZScgfHwgKChyb2xlID09PSAnc3RhdHVzJyB8fCByb2xlID09PSAnYWxlcnQnKSAmJiBsaXZlICE9PSAnb2ZmJykpKSByZXR1cm47CiAgICAgICAgICBjb25zdCB0ID0gKHJvb3QudGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKS5yZXBsYWNlKC9ccysvZywgJyAnKTsKICAgICAgICAgIGlmICh0KSB3aW5kb3cuX19oZWFyZC5wdXNoKHsgbXM6IERhdGUubm93KCkgLSB3aW5kb3cuX190MCwgdCB9KTsKICAgICAgICB9KTsKICAgICAgfSk7CiAgICAgIEFycmF5LmZyb20oZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnW2FyaWEtbGl2ZV0sW3JvbGU9InN0YXR1cyJdLFtyb2xlPSJhbGVydCJdJykpLmZvckVhY2goKGUpID0+IHdpbmRvdy5fX21vVy5vYnNlcnZlKGUsIHsgY2hpbGRMaXN0OiB0cnVlLCBzdWJ0cmVlOiB0cnVlLCBjaGFyYWN0ZXJEYXRhOiB0cnVlIH0pKTsKICAgICAgd2luZG93Ll9fdDAgPSBEYXRlLm5vdygpOwogICAgfSk7CiAgICBhd2FpdCBwLmxvY2F0b3IoJyNsYW5nQnRuJykuY2xpY2soKTsKICAgIC8vIHRoZSBhbnN3ZXIgaGFzIDIuNSBzOyB3YWl0aW5nIG9uIHRoZSBsaW5lIGl0c2VsZiByYXRoZXIgdGhhbiBhIHN0b3B3YXRjaCBrZWVwcyB0aGlzIGhvbmVzdCBvbiBhIGxvYWRlZCBib3gKICAgIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+ICh3aW5kb3cuX19oZWFyZCB8fCBbXSkuc29tZSgoaCkgPT4gL+CkreCkvuCkt+Ckvnzgqq3gqr7gqrfgqr58TGFuZ3VhZ2UvLnRlc3QoaC50KSksIG51bGwsIHsgdGltZW91dDogMjUwMCB9KS5jYXRjaCgoKSA9PiB7fSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDMwMCk7CiAgICBjb25zdCBoZWFyZCA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gd2luZG93Ll9faGVhcmQuZmlsdGVyKChoKSA9PiAv4KSt4KS+4KS34KS+fOCqreCqvuCqt+CqvnxMYW5ndWFnZS8udGVzdChoLnQpKSk7CiAgICBhc3NlcnQuZXF1YWwoaGVhcmQubGVuZ3RoLCAxLCAnc3dpdGNoaW5nIHRvICcgKyBjLnRvICsgJyBzYXlzIHRoZSBsYW5ndWFnZSBvbmNlLCBoZWFyZCAnICsgSlNPTi5zdHJpbmdpZnkoaGVhcmQpKTsKICAgIGFzc2VydC5vayhoZWFyZFswXS50LmluY2x1ZGVzKGMubmFtZSksICd0aGUgbGluZSBuYW1lcyB0aGUgbGFuZ3VhZ2Ugc3dpdGNoZWQgdG8gKCcgKyBjLm5hbWUgKyAnKSwgaGVhcmQgJyArIEpTT04uc3RyaW5naWZ5KGhlYXJkWzBdLnQpKTsKICAgIGFzc2VydC5vayhoZWFyZFswXS5tcyA8PSAyNTAwLCAnYW5kIGl0IGlzIHNhaWQgd2l0aGluIDIuNSBzIG9mIHRoZSBwcmVzcywgbm90IGFmdGVyIHRoZSBwYWNrIGxhbmRzIC0gc3dpdGNoaW5nIHRvICcgKyBjLnRvICsgJyBoZWFyZCBpdCBhdCAnICsgaGVhcmRbMF0ubXMgKyAnIG1zJyk7CiAgICBjb25zdCBsYW5nID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQubGFuZyB8fCAnJyk7CiAgICBhc3NlcnQub2sobGFuZy5zdGFydHNXaXRoKGMudG8pLCAndGhlIHBhZ2UgcmVhbGx5IHN3aXRjaGVkIHRvICcgKyBjLnRvICsgJywgZG9jdW1lbnRFbGVtZW50Lmxhbmc9JyArIEpTT04uc3RyaW5naWZ5KGxhbmcpKTsKICB9CgogIGNvbnNvbGUubG9nKCdQQVNTIHJvdW5kTlVNOiBldmVyeSBsYW5ndWFnZSBjaGFuZ2UgKGVuLCBoaSwgZ3UpIHNheXMgdGhlIGxhbmd1YWdlIG9uY2UsIHdpdGhpbiAyLjUgcywgYW5kIG5hbWVzIGl0Jyk7Cn0pOwo="
open(path, "w", encoding="utf-8").write(base64.b64decode(PAYLOAD).decode("utf-8").replace("NUM", num))
print("prep: wrote " + path)
PYG
fi
BASE=$(git rev-parse HEAD)
NEWB=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
OLDB=$(python3 -c "import re,subprocess;n=re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0);print(' '.join([f for f in subprocess.run(['git','ls-files','app-1.*.js'],capture_output=True,text=True).stdout.split() if f!=n]))")
python3 scripts/mkpatch.py "/tmp/module-$N-atonce.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "scripts/round-$N-atonce-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-atonce.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD scripts/round-$N-atonce-prep.sh"
for d in $OLDB; do echo "delete $d"; done
echo "patch /tmp/module-$N-atonce.py"
