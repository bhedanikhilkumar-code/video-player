#!/bin/sh
# Round <N> (w16): a file pick says one thing. Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-a-file-pick-says-one-thing.browser.cjs"
[ -f "scripts/round-$N-storm-prep.sh" ] || cp "$0" "scripts/round-$N-storm-prep.sh"
if [ -n "${VP_BASE:-}" ]; then git reset --hard --quiet "$VP_BASE"; fi
python3 - "$N" <<'PY'
import sys
num = sys.argv[1]
p = 'index.html'
s = open(p, encoding='utf-8').read()
marker = 'data-r-storm-w16'
if marker in s:
    print('prep: the quiet pass is already in index.html')
    raise SystemExit(0)
script = '''<script>
/* Round %s (w16): one file pick repainted seventy-eight live regions - every card's default hint ("Load a YouTube video
   first", "Ready to scan original file headers", "Battery: 100%%") - so a screen reader heard a wall of text and the pick's
   own two lines were lost in it. While a source change is being painted, the cards' status lines are quiet; the pick's own
   two lines and the toast keep announcing. */
(function () {
  "use strict";
  var KEEP = { lpPickName: 1, lpSessionMsg: 1 };
  var quiet = false, timer = 0;
  function all() {
    return Array.prototype.slice.call(document.querySelectorAll('[aria-live],[role="status"],[role="alert"]'));
  }
  function keep(e) {
    if (e.id && KEEP[e.id]) return true;
    return !!(e.closest && e.closest("#vpToast"));
  }
  function hush() {
    if (quiet) { clearTimeout(timer); timer = setTimeout(open, 900); return; }
    quiet = true;
    all().forEach(function (e) {
      if (keep(e)) return;
      if (e.getAttribute("data-r-storm-w16") === null) e.setAttribute("data-r-storm-w16", e.getAttribute("aria-live") || "status");
      e.setAttribute("aria-live", "off");
    });
    clearTimeout(timer);
    timer = setTimeout(open, 900);
  }
  function open() {
    quiet = false;
      all().forEach(function (e) {
        var was = e.getAttribute("data-r-storm-w16");
        if (was === null) return;
        if (was === "status") e.removeAttribute("aria-live");
        else e.setAttribute("aria-live", was);
        e.removeAttribute("data-r-storm-w16");
      });
  }
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t && (t.id === "lpFile" || t.id === "lpFolder" || (t.type === "file"))) hush();
  }, true);
  document.addEventListener("drop", hush, true);
  ["vp-local-playing", "vp-youtube-selected", "vp-video-loaded", "loadedmetadata", "durationchange", "canplay", "canplaythrough"].forEach(function (n) {
    document.addEventListener(n, hush, true);
  });
})();
</script>
''' % num
assert '</body>' in s
open(p, 'w', encoding='utf-8', newline='\n').write(s.replace('</body>', script + '</body>', 1))
print('prep: a file pick says one thing')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import base64, sys
num, path = sys.argv[1], sys.argv[2]
PAYLOAD = "Ly8gR1VBUkQtQlVER0VUOiA3NSBzIC0gaXQgYm9vdHMgdGhlIHBhZ2UsIHdhdGNoZXMgZXZlcnkgbGl2ZSByZWdpb24gdGhyb3VnaCBvbmUgZmlsZSBwaWNrLCB0aGVuIHJlYWRzIHRoZSB0d28gbGluZXMgdGhhdCBhbnN3ZXIgaXQuCi8vIFJ1bjogbm9kZSB0ZXN0cy9yb3VuZE5VTS1hLWZpbGUtcGljay1zYXlzLW9uZS10aGluZy5icm93c2VyLmNqcwovLyBSb3VuZCBOVU0gKHcxNik6IG9uZSBmaWxlIHBpY2sgcmVwYWludGVkIHNldmVudHktZWlnaHQgbGl2ZSByZWdpb25zIC0gZXZlcnkgY2FyZCdzIGRlZmF1bHQgaGludCAoIkxvYWQgYSBZb3VUdWJlIHZpZGVvIGZpcnN0IiwKLy8gIlJlYWR5IHRvIHNjYW4gb3JpZ2luYWwgZmlsZSBoZWFkZXJzIiwgIkJhdHRlcnk6IDEwMCUiKSAtIHNvIGEgc2NyZWVuIHJlYWRlciBoZWFyZCBhIHdhbGwgb2YgdGV4dCBhbmQgdGhlIHBpY2sncyBvd24gdHdvCi8vIGxpbmVzIHdlcmUgbG9zdCBpbiBpdC4gQSBwaWNrIG5vdyBhbm5vdW5jZXMgdGhlIHBpY2ssIG5vdCBldmVyeSBjYXJkIHRoYXQgcmVzZXQuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBmaXh0dXJlID0gcmVxdWlyZSgnLi9yb3VuZDU0OC12aWRlby1maXh0dXJlLmNqcycpOwoKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGNvbnN0IGJhc2UgPSBmaXh0dXJlKCk7CiAgY29uc3QgbWsgPSAobmFtZSkgPT4gKHsgbmFtZSwgbWltZVR5cGU6IGJhc2UubWltZVR5cGUsIGJ1ZmZlcjogYmFzZS5idWZmZXIgfSk7CgogIGF3YWl0IGJvb3QoKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDEyMDApOwoKICAvLyByZWNvcmQgZXZlcnkgdGV4dCBhIGxpdmUgcmVnaW9uIGFubm91bmNlcywgYXMgaXQgaGFwcGVucyAtIGEgcmVnaW9uIHRoYXQgaXMgb2ZmIHdoaWxlIGl0IGlzIHBhaW50ZWQgc2F5cyBub3RoaW5nCiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICB3aW5kb3cuX19oZWFyZCA9IFtdOwogICAgd2luZG93Ll9fbW9XID0gbmV3IE11dGF0aW9uT2JzZXJ2ZXIoKG1zKSA9PiB7CiAgICAgIG1zLmZvckVhY2goKG0pID0+IHsKICAgICAgICBjb25zdCBob3N0ID0gKG0udGFyZ2V0Lm5vZGVUeXBlID09PSAzID8gbS50YXJnZXQucGFyZW50RWxlbWVudCA6IG0udGFyZ2V0KTsKICAgICAgICBpZiAoIWhvc3QpIHJldHVybjsKICAgICAgICBjb25zdCByb290ID0gaG9zdC5jbG9zZXN0KCdbYXJpYS1saXZlXSxbcm9sZT0ic3RhdHVzIl0sW3JvbGU9ImFsZXJ0Il0nKTsKICAgICAgICBpZiAoIXJvb3QpIHJldHVybjsKICAgICAgICBjb25zdCBsaXZlID0gKHJvb3QuZ2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnKSB8fCAnJykudG9Mb3dlckNhc2UoKTsKICAgICAgICBjb25zdCByb2xlID0gKHJvb3QuZ2V0QXR0cmlidXRlKCdyb2xlJykgfHwgJycpLnRvTG93ZXJDYXNlKCk7CiAgICAgICAgY29uc3QgbGl2ZWlzaCA9IGxpdmUgPT09ICdwb2xpdGUnIHx8IGxpdmUgPT09ICdhc3NlcnRpdmUnIHx8ICgocm9sZSA9PT0gJ3N0YXR1cycgfHwgcm9sZSA9PT0gJ2FsZXJ0JykgJiYgbGl2ZSAhPT0gJ29mZicpOwogICAgICAgIGlmICghbGl2ZWlzaCkgcmV0dXJuOwogICAgICAgIGNvbnN0IHIgPSByb290LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpOwogICAgICAgIGlmICghKHIud2lkdGggPiAwICYmIHIuaGVpZ2h0ID4gMCkpIHJldHVybjsKICAgICAgICBjb25zdCB0ID0gKHJvb3QudGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKS5yZXBsYWNlKC9ccysvZywgJyAnKS5zbGljZSgwLCA2MCk7CiAgICAgICAgaWYgKHQpIHdpbmRvdy5fX2hlYXJkLnB1c2goeyBpZDogcm9vdC5pZCB8fCAnJywgdCB9KTsKICAgICAgfSk7CiAgICB9KTsKICAgIEFycmF5LmZyb20oZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnW2FyaWEtbGl2ZV0sW3JvbGU9InN0YXR1cyJdLFtyb2xlPSJhbGVydCJdJykpLmZvckVhY2goKGUpID0+IHdpbmRvdy5fX21vVy5vYnNlcnZlKGUsIHsgY2hpbGRMaXN0OiB0cnVlLCBzdWJ0cmVlOiB0cnVlLCBjaGFyYWN0ZXJEYXRhOiB0cnVlIH0pKTsKICB9KTsKCiAgYXdhaXQgcC5sb2NhdG9yKCcjbHBGaWxlJykuc2V0SW5wdXRGaWxlcyhbbWsoJ2EubXA0JyksIG1rKCdiLm1wNCcpLCBtaygnYy5tcDQnKV0pOwogIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdpbmRvdy5scFZpZGVvICYmIGxwVmlkZW8ucmVhZHlTdGF0ZSA+PSAyLCBudWxsLCB7IHRpbWVvdXQ6IDYwMDAwIH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTYwMCk7CgogIGNvbnN0IGhlYXJkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB3aW5kb3cuX19oZWFyZCk7CiAgY29uc3QgZGlzdGluY3QgPSBBcnJheS5mcm9tKG5ldyBTZXQoaGVhcmQubWFwKChoKSA9PiBoLmlkICsgJyA6OiAnICsgaC50KSkpOwogIGFzc2VydC5vayhkaXN0aW5jdC5sZW5ndGggPD0gMywgJ29uZSBmaWxlIHBpY2sgYW5ub3VuY2VzIGEgaGFuZGZ1bCBvZiBsaW5lcywgbm90IGV2ZXJ5IGNhcmQgdGhhdCByZXNldCAtIGhlYXJkICcgKyBkaXN0aW5jdC5sZW5ndGggKyAnOiAnICsgSlNPTi5zdHJpbmdpZnkoZGlzdGluY3Quc2xpY2UoMCwgOCkpKTsKCiAgLy8gYW5kIHRoZSBwaWNrJ3Mgb3duIGxpbmVzIGFyZSBhbW9uZyB0aGVtLCB3aXRoIHRoZSBmaWxlJ3MgbmFtZQogIGNvbnN0IHNhaWQgPSBkaXN0aW5jdC5qb2luKCcgfCAnKTsKICBhc3NlcnQubWF0Y2goc2FpZCwgL2FcLm1wNC8sICd0aGUgcGljayBzYXlzIHdoaWNoIGZpbGUgaXQgdG9vaywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShzYWlkLnNsaWNlKDAsIDI0MCkpKTsKICBhc3NlcnQubWF0Y2goc2FpZCwgL0ZpbGUgMSBvZiAzfDMgZmlsZXMgY2hvc2VuLywgJ2FuZCBob3cgbWFueSBpdCB0b29rLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHNhaWQuc2xpY2UoMCwgMjQwKSkpOwoKICAvLyBhbmQgdGhlIHF1aWV0IHdpbmRvdyBpcyBub3QgYSBwZXJtYW5lbnQgbXV0ZTogYSBsYXRlciBhY3Rpb24gc3RpbGwgc2F5cyB3aGF0IGl0IGRpZAogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyB3aW5kb3cuX19oZWFyZCA9IFtdOyB9KTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgYiA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJyNscFF1ZXVlIGxpIGJ1dHRvbltkYXRhLWZpbGUtaW5kZXhdJylbMV07IGlmIChiKSBiLmZvY3VzKCk7IH0pOwogIGF3YWl0IHAua2V5Ym9hcmQucHJlc3MoJ0RlbGV0ZScpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTIwMCk7CiAgY29uc3QgbGF0ZXIgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHdpbmRvdy5fX2hlYXJkLm1hcCgoaCkgPT4gaC50KSk7CiAgYXNzZXJ0Lm9rKGxhdGVyLnNvbWUoKHQpID0+IC9SZW1vdmVkIC4qIGZyb20gdGhlIHNlbGVjdGlvbi8udGVzdCh0KSksICdhIHJlbW92YWwgYWZ0ZXIgdGhlIHBpY2sgc3RpbGwgYW5ub3VuY2VzIGl0c2VsZiwgaGVhcmQgJyArIEpTT04uc3RyaW5naWZ5KGxhdGVyLnNsaWNlKDAsIDYpKSk7CgogIGNvbnNvbGUubG9nKCdQQVNTIHJvdW5kTlVNOiBvbmUgZmlsZSBwaWNrIGFubm91bmNlcyAnICsgZGlzdGluY3QubGVuZ3RoICsgJyBsaW5lKHMpLCB0aGV5IG5hbWUgdGhlIGZpbGUgYW5kIHRoZSBjb3VudCwgYW5kIGxhdGVyIGFjdGlvbnMgc3RpbGwgc3BlYWsnKTsKfSk7Cg=="
open(path, "w", encoding="utf-8").write(base64.b64decode(PAYLOAD).decode("utf-8").replace("NUM", num))
print("prep: wrote " + path)
PYG
fi
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-storm.py" "$BASE" index.html "$GUARD" "scripts/round-$N-storm-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-storm.py"
echo "base $BASE"
echo "files index.html $GUARD scripts/round-$N-storm-prep.sh"
echo "patch /tmp/module-$N-storm.py"
