#!/bin/sh
# Round <N> (w16): going offline is said out loud, once, in the banner's own words.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-going-offline-is-said-out-loud.browser.cjs"
[ -f "scripts/round-$N-offline-prep.sh" ] || cp "$0" "scripts/round-$N-offline-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ]; then git reset --hard --quiet "$BASE"; fi
python3 - "$N" <<'PY'
import sys
num = sys.argv[1]
p = 'index.html'
s = open(p, encoding='utf-8', newline='').read()
marker = 'data-r-offline-w16'
if marker in s:
    print('prep: the offline line is already said')
    raise SystemExit(0)
script = '''<script>
/* Round %s (w16): the offline banner is role="alert" and sits in the page from the start with its words already written,
   so showing it changed nothing a reader could hear - measured at 390x844: the banner appeared and no live region said a
   word. The banner's own sentence is said through a region of its own the moment it appears, in whatever language the
   banner is showing. Nothing new is written for the person to read; the region is sr-only and says what is on screen. */
(function () {
  "use strict";
  function ready() {
    var banner = document.getElementById("offlineBanner");
    if (!banner || !window.MutationObserver) return;
    var said = document.getElementById("offlineSaidW16");
    if (!said) {
      said = document.createElement("span");
      said.id = "offlineSaidW16";
      said.className = "sr-only";
      said.setAttribute("role", "status");
      said.setAttribute("aria-live", "polite");
      said.setAttribute("aria-atomic", "true");
      banner.parentNode.insertBefore(said, banner);
    }
    var wasHidden = banner.hidden;
    function words() {
      return (banner.textContent || "").replace(/\\s+/g, " ").trim();
    }
    new MutationObserver(function () {
      if (banner.hidden === wasHidden) return;
      wasHidden = banner.hidden;
      if (banner.hidden) return;
      var t = words();
      if (!t) return;
      said.textContent = "";
      setTimeout(function () { said.textContent = t; }, 30);
    }).observe(banner, { attributes: true, attributeFilter: ["hidden"] });
    banner.setAttribute("data-r-offline-w16", "1");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
  else ready();
})();
</script>
''' % num
assert '</body>' in s
open(p, 'w', encoding='utf-8', newline='\n').write(s.replace('</body>', script + '</body>', 1))
print('prep: going offline is said out loud')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import base64, sys
num, path = sys.argv[1], sys.argv[2]
PAYLOAD = "Ly8gR1VBUkQtQlVER0VUOiAxMjAgcyAtIGl0IGJvb3RzIHRoZSBwYWdlLCBkcm9wcyB0aGUgY29ubmVjdGlvbiBhbmQgcmVhZHMgZXZlcnkgbGl2ZSByZWdpb24gd2hpbGUgdGhlIG9mZmxpbmUgYmFubmVyCi8vIGFwcGVhcnMsIHRoZW4gYnJpbmdzIGl0IGJhY2suCi8vIFJ1bjogbm9kZSB0ZXN0cy9yb3VuZE5VTS1nb2luZy1vZmZsaW5lLWlzLXNhaWQtb3V0LWxvdWQuYnJvd3Nlci5janMKLy8gUm91bmQgTlVNICh3MTYpOiB0aGUgb2ZmbGluZSBiYW5uZXIgaXMgcm9sZT0iYWxlcnQiIGFuZCBsaXZlcyBpbiB0aGUgcGFnZSBmcm9tIHRoZSBzdGFydCB3aXRoIGl0cyB0ZXh0IGFscmVhZHkgd3JpdHRlbiwKLy8gc28gc2hvd2luZyBpdCBjaGFuZ2VkIG5vdGhpbmcgYSByZWFkZXIgY291bGQgaGVhciAtIG1lYXN1cmVkIGF0IDM5MHg4NDQ6IHRoZSBiYW5uZXIgYmVjYW1lIHZpc2libGUgYW5kIG5vIGxpdmUgcmVnaW9uCi8vIHNhaWQgYSB3b3JkLiBBIHJlYWRlciB0YWJiaW5nIGFyb3VuZCBhIHBhZ2UgdGhhdCBoYWQgcXVpZXRseSBnb25lIG9mZmxpbmUgd2FzIG5ldmVyIHRvbGQuIFRoZSBiYW5uZXIncyBvd24gd29yZHMgYXJlCi8vIHNhaWQgdGhyb3VnaCBhIHJlZ2lvbiBvZiB0aGVpciBvd24gdGhlIG1vbWVudCBpdCBhcHBlYXJzLCBpbiB3aGF0ZXZlciBsYW5ndWFnZSB0aGUgYmFubmVyIGlzIGluLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKCnByb2Nlc3MuY2hkaXIoX19kaXJuYW1lICsgJy8uLicpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYywgYm9vdCB9KSA9PiB7CiAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3aWR0aDogMzkwLCBoZWlnaHQ6IDg0NCB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGxvY2FsU3RvcmFnZS5jbGVhcigpOyBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtdG91ci52MScsICcxJyk7IGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJywgbGFuZ1BpY2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsgfSk7CiAgYXdhaXQgYm9vdCgpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTQwMCk7CgogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgd2luZG93Ll9faGVhcmQgPSBbXTsKICAgIGlmICh3aW5kb3cuX19tb1cpIHdpbmRvdy5fX21vVy5kaXNjb25uZWN0KCk7CiAgICB3aW5kb3cuX19tb1cgPSBuZXcgTXV0YXRpb25PYnNlcnZlcigobXMpID0+IHsKICAgICAgbXMuZm9yRWFjaCgobSkgPT4gewogICAgICAgIGNvbnN0IGhvc3QgPSAobS50YXJnZXQubm9kZVR5cGUgPT09IDMgPyBtLnRhcmdldC5wYXJlbnRFbGVtZW50IDogbS50YXJnZXQpOwogICAgICAgIGlmICghaG9zdCkgcmV0dXJuOwogICAgICAgIGNvbnN0IHJvb3QgPSBob3N0LmNsb3Nlc3QoJ1thcmlhLWxpdmVdLFtyb2xlPSJzdGF0dXMiXSxbcm9sZT0iYWxlcnQiXScpOwogICAgICAgIGlmICghcm9vdCkgcmV0dXJuOwogICAgICAgIGNvbnN0IGxpdmUgPSAocm9vdC5nZXRBdHRyaWJ1dGUoJ2FyaWEtbGl2ZScpIHx8ICcnKS50b0xvd2VyQ2FzZSgpOwogICAgICAgIGNvbnN0IHJvbGUgPSAocm9vdC5nZXRBdHRyaWJ1dGUoJ3JvbGUnKSB8fCAnJykudG9Mb3dlckNhc2UoKTsKICAgICAgICBpZiAoIShsaXZlID09PSAncG9saXRlJyB8fCBsaXZlID09PSAnYXNzZXJ0aXZlJyB8fCAoKHJvbGUgPT09ICdzdGF0dXMnIHx8IHJvbGUgPT09ICdhbGVydCcpICYmIGxpdmUgIT09ICdvZmYnKSkpIHJldHVybjsKICAgICAgICBjb25zdCByID0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTsKICAgICAgICBpZiAoIShyLndpZHRoID4gMCAmJiByLmhlaWdodCA+IDApKSByZXR1cm47CiAgICAgICAgY29uc3QgdCA9IChyb290LnRleHRDb250ZW50IHx8ICcnKS50cmltKCkucmVwbGFjZSgvXHMrL2csICcgJyk7CiAgICAgICAgaWYgKHQpIHdpbmRvdy5fX2hlYXJkLnB1c2godCk7CiAgICAgIH0pOwogICAgfSk7CiAgICBBcnJheS5mcm9tKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ1thcmlhLWxpdmVdLFtyb2xlPSJzdGF0dXMiXSxbcm9sZT0iYWxlcnQiXScpKS5mb3JFYWNoKChlKSA9PiB3aW5kb3cuX19tb1cub2JzZXJ2ZShlLCB7IGNoaWxkTGlzdDogdHJ1ZSwgc3VidHJlZTogdHJ1ZSwgY2hhcmFjdGVyRGF0YTogdHJ1ZSB9KSk7CiAgfSk7CgogIGF3YWl0IGMuc2V0T2ZmbGluZSh0cnVlKTsKICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB7IGNvbnN0IGIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnb2ZmbGluZUJhbm5lcicpOyByZXR1cm4gYiAmJiAhYi5oaWRkZW47IH0sIG51bGwsIHsgdGltZW91dDogODAwMCB9KS5jYXRjaCgoKSA9PiB7fSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKCiAgY29uc3QgYmFubmVyID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCBiID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ29mZmxpbmVCYW5uZXInKTsKICAgIGNvbnN0IHIgPSBiLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpOwogICAgcmV0dXJuIHsgaGlkZGVuOiBiLmhpZGRlbiwgZHJhd246IHIud2lkdGggPiAwICYmIHIuaGVpZ2h0ID4gMCwgdGV4dDogKGIudGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKS5yZXBsYWNlKC9ccysvZywgJyAnKSB9OwogIH0pOwogIGFzc2VydC5vayghYmFubmVyLmhpZGRlbiAmJiBiYW5uZXIuZHJhd24sICd0aGUgYmFubmVyIGlzIG9uIHNjcmVlbiB3aGVuIHRoZSBjb25uZWN0aW9uIGRyb3BzOiAnICsgSlNPTi5zdHJpbmdpZnkoYmFubmVyKSk7CgogIGNvbnN0IGhlYXJkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiBBcnJheS5mcm9tKG5ldyBTZXQod2luZG93Ll9faGVhcmQpKSk7CiAgY29uc3Qgc2FpZCA9IGhlYXJkLmZpbHRlcigodCkgPT4gL29mZmxpbmUvaS50ZXN0KHQpKTsKICBhc3NlcnQuZXF1YWwoc2FpZC5sZW5ndGgsIDEsICdnb2luZyBvZmZsaW5lIGlzIHNhaWQgb25jZSwgaW4gdGhlIGJhbm5lclwncyBvd24gd29yZHMgLSBoZWFyZCAnICsgSlNPTi5zdHJpbmdpZnkoaGVhcmQpKTsKICBhc3NlcnQub2soc2FpZFswXS5sZW5ndGggPiAxMiwgJ3RoZSBsaW5lIHNheXMgd2hhdCB0aGUgYmFubmVyIHNheXMsIG5vdCBhIGJhcmUgd29yZCAtIGhlYXJkICcgKyBKU09OLnN0cmluZ2lmeShzYWlkWzBdKSk7CgogIGF3YWl0IGMuc2V0T2ZmbGluZShmYWxzZSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg4MDApOwoKICBjb25zb2xlLmxvZygnUEFTUyByb3VuZE5VTTogZ29pbmcgb2ZmbGluZSBpcyBzYWlkIG91dCBsb3VkLCBvbmNlLCBpbiB0aGUgYmFubmVyXCdzIG93biB3b3JkcycpOwp9KTsK"
open(path, "w", encoding="utf-8").write(base64.b64decode(PAYLOAD).decode("utf-8").replace("NUM", num))
print("prep: wrote " + path)
PYG
fi
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-offline.py" "$BASE" index.html "$GUARD" "scripts/round-$N-offline-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-offline.py"
echo "base $BASE"
echo "files index.html $GUARD scripts/round-$N-offline-prep.sh"
echo "patch /tmp/module-$N-offline.py"
