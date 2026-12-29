#!/usr/bin/env python3
"""Round <N> (w30): a section that needs a video says so instead of doing nothing.

Measured on the tip, 390x844, local boot with no video loaded: "Every section on this page"
lists 21 entries, and seven of them - Gestures, Sound, Speed, Quality, Saver, Loop A-B, Sleep
timer - point into #controls, which is hidden until a video is loaded. Choosing one closes the
list, moves the page nowhere and says nothing: the page stays exactly where it was.

This is the fix in the page's own inline script: when a section entry's target sits inside a
hidden container, the app's own no-video sentence is shown instead of silence. With a video
loaded nothing changes - the jump works as before.

Idempotent: a second run says "already applied".
"""
import sys, io

MARK = "/* w30-sections-need-a-video: a section that needs a video says so */"
BLOCK = """<script>
%s
(function () {
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest(".sec-all-go") : null;
    if (!b) return;
    var sel = b.getAttribute("data-go");
    var t = sel ? document.querySelector(sel) : null;
    if (!t || !t.closest("[hidden]")) return;
    var words = window.__vpNoVideo10490 ? window.__vpNoVideo10490("Load a video first.")
                                        : "Load a video first.";
    var say = window.toastFail9064 || window.toast;
    if (typeof say === "function") setTimeout(function () { try { say(words); } catch (err) {} }, 0);
  }, true);
})();
</script>
""" % MARK


def main(path):
    src = io.open(path, encoding="utf-8").read()
    if MARK in src:
        print("w30-sections-need-a-video: already applied")
        return 0
    i = src.rfind("</body>")
    if i < 0:
        print("w30-sections-need-a-video: no </body> in %s" % path)
        return 1
    io.open(path, "w", encoding="utf-8").write(src[:i] + BLOCK + src[i:])
    print("w30-sections-need-a-video: applied before </body> in %s" % path)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "index.html"))
