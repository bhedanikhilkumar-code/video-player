#!/usr/bin/env python3
"""Round <N> (w30): a picked file plays at the volume the control says.

The player's own control (#vol, the range input the user sees and the screen reader
names "Volume: NN%") keeps a value, and the picked-file video (#lpVideo) ignored it:
opened at 80% on the control, the file played at 1.0. This is the fix in the page's
own inline script - one stable path, no bundle rename, so it touches nothing a
bundle round touches.

Idempotent: a second run says "already applied" and writes nothing.
"""
import sys, io

MARK = "/* w30-lp-volume: a picked file plays at the volume the control says */"
BLOCK = """<script>
%s
(function () {
  var v = document.getElementById("lpVideo"), s = document.getElementById("vol");
  if (!v) return;
  function want() {
    var p = s ? parseFloat(s.value) : NaN;
    return isFinite(p) ? Math.max(0, Math.min(1, p / 100)) : v.volume;
  }
  function apply() { var w = want(); if (Math.abs(v.volume - w) > 0.001) v.volume = w; }
  ["loadedmetadata", "play"].forEach(function (ev) { v.addEventListener(ev, apply); });
  if (s) s.addEventListener("input", apply);
  apply();
  window.__vpVolumeMatchesControl = apply;
})();
</script>
""" % MARK


def main(path):
    src = io.open(path, encoding="utf-8").read()
    if MARK in src:
        print("w30-lp-volume: already applied")
        return 0
    i = src.rfind("</body>")
    if i < 0:
        print("w30-lp-volume: no </body> in %s" % path)
        return 1
    out = src[:i] + BLOCK + src[i:]
    io.open(path, "w", encoding="utf-8").write(out)
    print("w30-lp-volume: applied before </body> in %s" % path)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "index.html"))
