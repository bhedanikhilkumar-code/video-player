#!/bin/sh
# Round <N> (w16): a note asked for during the language repaint is still heard.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-a-note-during-the-language-repaint-is-still-heard.browser.cjs"
[ -f "scripts/round-$N-repaint-prep.sh" ] || cp "$0" "scripts/round-$N-repaint-prep.sh"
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

if '__vpQuietW16' in src:
    sweep(old)
    print('prep: the quiet window already hands back what it swallowed')
    raise SystemExit(0)

def once(text, before, after, label):
    n = text.count(before)
    if n != 1:
        raise SystemExit('prep: REFUSED - ' + label + ' matched ' + str(n) + ' time(s), not once')
    return text.replace(before, after, 1)

HEAD_OLD = '''  function quietRepaint8728(lg, paint) {
    var all = document.querySelectorAll('[aria-live], [role="status"], [role="alert"]');'''
HEAD_NEW = '''  function quietRepaint8728(lg, paint) {
    /* Round W16: the repaint is silent for about 1.5 s, and a note fired in that window was written into a region whose
       aria-live was off, so a reader never heard it - measured: a theme change 2 s after a language switch said only
       "Language: Hindi". The window remembers the last user note it swallowed and says it once the regions are back. */
    window.__vpQuietW16 = { el: null, text: "" };
    var all = document.querySelectorAll('[aria-live], [role="status"], [role="alert"]');'''
src = once(src, HEAD_OLD, HEAD_NEW, 'the quiet window head')

TAIL_OLD = '''      var said = document.getElementById("langSaid");
      if (said) {
        said.textContent = "";
        setTimeout(function () { said.textContent = T("Language") + ": " + (LANG_SAID8728[lg] || lg); }, 80);
      }'''
TAIL_NEW = '''      var said = document.getElementById("langSaid");
      if (said) {
        said.textContent = "";
        setTimeout(function () { said.textContent = T("Language") + ": " + (LANG_SAID8728[lg] || lg); }, 80);
      }
      var heldW16 = window.__vpQuietW16 || null;
      window.__vpQuietW16 = null;
      if (heldW16 && heldW16.text && heldW16.el && heldW16.el.isConnected) {
        setTimeout(function () {
          try {
            heldW16.el.textContent = "";
            setTimeout(function () { try { heldW16.el.textContent = heldW16.text; } catch (e) {} }, 80);
          } catch (e) {}
        }, 200);
      }'''
src = once(src, TAIL_OLD, TAIL_NEW, 'the restore tail')

src = once(src,
    '    text3391.textContent = shown11202;',
    '    text3391.textContent = shown11202;\n    if (window.__vpQuietW16) { window.__vpQuietW16.el = text3391; window.__vpQuietW16.text = shown11202; }',
    'the note writer')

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
print('prep: a note asked for during the repaint is said once the regions are back')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import base64, sys
num, path = sys.argv[1], sys.argv[2]
PAYLOAD = "Ly8gR1VBUkQtQlVER0VUOiAxNTAgcyAtIGl0IGJvb3RzIHRoZSBwYWdlIHRocmVlIHRpbWVzIGF0IGEgcGhvbmUgd2lkdGggKHRoZSByZXBhaW50IGlzIGxvbmdlciB0aGVyZSkgYW5kLCBpbiBlYWNoLCBjaGFuZ2VzCi8vIHRoZSBsYW5ndWFnZSBhbmQgdGhlbiB0aGUgdGhlbWUgMC41IHMsIDIgcyBhbmQgNCBzIGxhdGVyLCByZWFkaW5nIHdoYXQgYSBsaXZlIHJlZ2lvbiBhY3R1YWxseSBzYWlkLgovLyBSdW46IG5vZGUgdGVzdHMvcm91bmROVU0tYS1ub3RlLWR1cmluZy10aGUtbGFuZ3VhZ2UtcmVwYWludC1pcy1zdGlsbC1oZWFyZC5icm93c2VyLmNqcwovLyBSb3VuZCBOVU0gKHcxNik6IGEgbGFuZ3VhZ2UgY2hhbmdlIHJlcGFpbnRzIHRoZSBwYWdlIGZvciBhYm91dCAxLjUgcyB3aXRoIGV2ZXJ5IGxpdmUgcmVnaW9uIHN3aXRjaGVkIG9mZiwgc28gYSBub3RlIHRoZQovLyBwZXJzb24gYXNrZWQgZm9yIGluc2lkZSB0aGF0IHdpbmRvdyB3YXMgd3JpdHRlbiBpbnRvIGEgc2lsZW50IHJlZ2lvbiBhbmQgbmV2ZXIgaGVhcmQgLSBtZWFzdXJlZCBhdCAzOTB4ODQ0OiBhIHRoZW1lCi8vIGNoYW5nZSAyIHMgYWZ0ZXIgYSBsYW5ndWFnZSBzd2l0Y2ggc2FpZCBvbmx5ICLgpK3gpL7gpLfgpL46IOCkueCkv+CkqOCljeCkpuClgCIsIGFuZCB0aGUgdGhlbWUncyBvd24gbGluZSBuZXZlciBhcnJpdmVkLiBUaGUgd2luZG93IG5vdwovLyByZW1lbWJlcnMgdGhlIG5vdGUgaXQgc3dhbGxvd2VkIGFuZCBzYXlzIGl0IG9uY2UgdGhlIHJlZ2lvbnMgYXJlIGJhY2ssIGFmdGVyIHRoZSBsYW5ndWFnZSBsaW5lIGhhcyBoYWQgaXRzIHR1cm4uCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwoKcHJvY2Vzcy5jaGRpcihfX2Rpcm5hbWUgKyAnLy4uJyk7CnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBjb25zdCBsaXN0ZW4gPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IHsKICAgIHdpbmRvdy5fX2hlYXJkID0gW107CiAgICBpZiAod2luZG93Ll9fbW9XKSB3aW5kb3cuX19tb1cuZGlzY29ubmVjdCgpOwogICAgd2luZG93Ll9fbW9XID0gbmV3IE11dGF0aW9uT2JzZXJ2ZXIoKG1zKSA9PiB7CiAgICAgIG1zLmZvckVhY2goKG0pID0+IHsKICAgICAgICBjb25zdCBob3N0ID0gKG0udGFyZ2V0Lm5vZGVUeXBlID09PSAzID8gbS50YXJnZXQucGFyZW50RWxlbWVudCA6IG0udGFyZ2V0KTsKICAgICAgICBpZiAoIWhvc3QpIHJldHVybjsKICAgICAgICBjb25zdCByb290ID0gaG9zdC5jbG9zZXN0KCdbYXJpYS1saXZlXSxbcm9sZT0ic3RhdHVzIl0sW3JvbGU9ImFsZXJ0Il0nKTsKICAgICAgICBpZiAoIXJvb3QpIHJldHVybjsKICAgICAgICBjb25zdCBsaXZlID0gKHJvb3QuZ2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnKSB8fCAnJykudG9Mb3dlckNhc2UoKTsKICAgICAgICBjb25zdCByb2xlID0gKHJvb3QuZ2V0QXR0cmlidXRlKCdyb2xlJykgfHwgJycpLnRvTG93ZXJDYXNlKCk7CiAgICAgICAgY29uc3QgbGl2ZWlzaCA9IGxpdmUgPT09ICdwb2xpdGUnIHx8IGxpdmUgPT09ICdhc3NlcnRpdmUnIHx8ICgocm9sZSA9PT0gJ3N0YXR1cycgfHwgcm9sZSA9PT0gJ2FsZXJ0JykgJiYgbGl2ZSAhPT0gJ29mZicpOwogICAgICAgIGlmICghbGl2ZWlzaCkgcmV0dXJuOwogICAgICAgIGNvbnN0IHIgPSByb290LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpOwogICAgICAgIGlmICghKHIud2lkdGggPiAwICYmIHIuaGVpZ2h0ID4gMCkpIHJldHVybjsKICAgICAgICBjb25zdCB0ID0gKHJvb3QudGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKS5yZXBsYWNlKC9ccysvZywgJyAnKS5zbGljZSgwLCA5MCk7CiAgICAgICAgaWYgKHQpIHdpbmRvdy5fX2hlYXJkLnB1c2godCk7CiAgICAgIH0pOwogICAgfSk7CiAgICBBcnJheS5mcm9tKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ1thcmlhLWxpdmVdLFtyb2xlPSJzdGF0dXMiXSxbcm9sZT0iYWxlcnQiXScpKS5mb3JFYWNoKChlKSA9PiB3aW5kb3cuX19tb1cub2JzZXJ2ZShlLCB7IGNoaWxkTGlzdDogdHJ1ZSwgc3VidHJlZTogdHJ1ZSwgY2hhcmFjdGVyRGF0YTogdHJ1ZSB9KSk7CiAgfSk7CgogIGZvciAoY29uc3QgZ2FwIG9mIFs1MDAsIDIwMDAsIDQwMDBdKSB7CiAgICBhd2FpdCBwLnNldFZpZXdwb3J0U2l6ZSh7IHdpZHRoOiAzOTAsIGhlaWdodDogODQ0IH0pOwogICAgYXdhaXQgYm9vdCgpOwogICAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICAgIGxvY2FsU3RvcmFnZS5jbGVhcigpOwogICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtdG91ci52MScsICcxJyk7CiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJywgbGFuZ1BpY2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsKICAgIH0pOwogICAgYXdhaXQgYm9vdCgpOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg5MDApOwogICAgYXdhaXQgbGlzdGVuKCk7CiAgICBhd2FpdCBwLmxvY2F0b3IoJyNsYW5nQnRuJykuY2xpY2soKTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoZ2FwKTsKICAgIGNvbnN0IGJlZm9yZSA9IChhd2FpdCBwLmxvY2F0b3IoJyN0aGVtZUJ0bicpLmlubmVyVGV4dCgpKS50cmltKCk7CiAgICBhd2FpdCBwLmxvY2F0b3IoJyN0aGVtZUJ0bicpLmNsaWNrKCk7CiAgICAvLyB3YWl0IGZvciB0aGUgbm90ZSByYXRoZXIgdGhhbiBhIHN0b3B3YXRjaDogYSBsb2FkZWQgYm94IHRha2VzIGxvbmdlciB0byBmaW5pc2ggdGhlIHJlcGFpbnQgYW5kIHNheSBpdAogICAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gKHdpbmRvdy5fX2hlYXJkIHx8IFtdKS5zb21lKCh0KSA9PiAv4KSl4KWA4KSufFRoZW1lLy50ZXN0KHQpKSwgbnVsbCwgeyB0aW1lb3V0OiA4MDAwIH0pLmNhdGNoKCgpID0+IHt9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNDAwKTsKICAgIGNvbnN0IGFmdGVyID0gKGF3YWl0IHAubG9jYXRvcignI3RoZW1lQnRuJykuaW5uZXJUZXh0KCkpLnRyaW0oKTsKICAgIGFzc2VydC5ub3RFcXVhbChhZnRlciwgYmVmb3JlLCAndGhlIHRoZW1lIGJ1dHRvbiBjaGFuZ2VkIGF0ICcgKyBnYXAgKyAnIG1zIGFmdGVyIHRoZSBsYW5ndWFnZSBzd2l0Y2ggKCcgKyBKU09OLnN0cmluZ2lmeShiZWZvcmUpICsgJyAtPiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIpICsgJyknKTsKICAgIGNvbnN0IGhlYXJkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiBBcnJheS5mcm9tKG5ldyBTZXQod2luZG93Ll9faGVhcmQpKSk7CiAgICBjb25zdCBzYWlkID0gaGVhcmQuam9pbignIHwgJyk7CiAgICBhc3NlcnQub2soaGVhcmQuc29tZSgodCkgPT4gL+CkpeClgOCkrnxUaGVtZS8udGVzdCh0KSksICdhIHRoZW1lIGNoYW5nZSAnICsgZ2FwICsgJyBtcyBhZnRlciBhIGxhbmd1YWdlIHN3aXRjaCBpcyBzdGlsbCBoZWFyZCwgaGVhcmQgJyArIEpTT04uc3RyaW5naWZ5KGhlYXJkKSk7CiAgICBjb25zdCBsYW5nTGluZXMgPSBoZWFyZC5maWx0ZXIoKHQpID0+IC/gpK3gpL7gpLfgpL58TGFuZ3VhZ2UvLnRlc3QodCkpOwogICAgYXNzZXJ0Lm9rKGxhbmdMaW5lcy5sZW5ndGggPD0gMiwgJ2FuZCB0aGUgbGFuZ3VhZ2UgY2hhbmdlIGlzIG5vdCByZXBlYXRlZCBvdmVyIHRoZSBub3RlIC0gaGVhcmQgJyArIEpTT04uc3RyaW5naWZ5KGhlYXJkKSk7CiAgICAvLyB0aGUgbm90ZSB0aGF0IGNhcnJpZXMgdGhlIHRoZW1lIGlzIHRoZSBvbmUgdGhhdCBjaGFuZ2VkLCBub3QgYSBzdGFsZSBsaW5lIGFib3V0IHNvbWV0aGluZyBlbHNlCiAgICBhc3NlcnQubWF0Y2goc2FpZCwgL+CkpuCkv+CkqFwv4KSw4KS+4KSkfERheXxOaWdodHxBdXRvfOCkkeCkn+Cliy8sICd0aGUgdGhlbWUgbGluZSBuYW1lcyB0aGUgdGhlbWUgaXQgbW92ZWQgdG8sIGhlYXJkICcgKyBKU09OLnN0cmluZ2lmeShoZWFyZCkpOwogIH0KCiAgY29uc29sZS5sb2coJ1BBU1Mgcm91bmROVU06IGEgdGhlbWUgY2hhbmdlIDAuNSBzLCAyIHMgYW5kIDQgcyBhZnRlciBhIGxhbmd1YWdlIHN3aXRjaCBpcyBoZWFyZCwgYW5kIHRoZSBsYW5ndWFnZSBsaW5lIGlzIHNhaWQgb25jZScpOwp9KTsK"
open(path, "w", encoding="utf-8").write(base64.b64decode(PAYLOAD).decode("utf-8").replace("NUM", num))
print("prep: wrote " + path)
PYG
fi
BASE=$(git rev-parse HEAD)
NEWB=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
OLDB=$(python3 -c "import re,subprocess;n=re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0);print(' '.join([f for f in subprocess.run(['git','ls-files','app-1.*.js'],capture_output=True,text=True).stdout.split() if f!=n]))")
python3 scripts/mkpatch.py "/tmp/module-$N-repaint.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "scripts/round-$N-repaint-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-repaint.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD scripts/round-$N-repaint-prep.sh"
for d in $OLDB; do echo "delete $d"; done
echo "patch /tmp/module-$N-repaint.py"
