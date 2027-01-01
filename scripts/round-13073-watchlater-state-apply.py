#!/usr/bin/env python3
# Round 13073 (w11): the mini player's Watch later chip shows whether the playing video is already in
# Watch later, and says which way the tap goes. Applied onto the tree the prep is given.
import sys

ROUND = '13073'

OLD = (
    '    var miniLater = $("miniLater");\n'
    '    if (miniLater) miniLater.addEventListener("click", function () {\n'
    '      if (!curId) { toast(T("Load a YouTube video first, then save it to Watch later.")); return; }\n'
    '      toggleLater(curId);\n'
    '    });\n'
    '    (window.__relang = window.__relang || []).push(function () { if (miniLater) { miniLater.setAttribute("aria-label", T("Save the playing video to Watch later")); miniLater.title = T("Save the playing video to Watch later"); } });'
)

NEW = '''    var miniLater = $("miniLater");
    if (miniLater) miniLater.addEventListener("click", function () {
      if (!curId) { toast(T("Load a YouTube video first, then save it to Watch later.")); return; }
      toggleLater(curId);
    });
    // Round ROUNDNUM (w11): the chip wore the same clock and said "Save the playing video to Watch later" whether or not
    // the playing video was already parked there, and tapping it while saved took the video OUT - the words promised a
    // save and did the opposite. Every chip beside it in the same dock row carries its state (the star for favourites,
    // "Watched", "Sleep: off") and the card's own chip reads "In watch later", so the dock was the one surface that could
    // not be read. It now takes the state from the card's chip - the same surface the favourites chip reads - so the two
    // cannot disagree, and it says which way the tap goes.
    var miniLaterOn476 = false, miniLaterKnown476 = false;
    function miniLaterPaint476() {
      if (!miniLater) return;
      var lb476 = document.getElementById("laterBtn"), txt476 = (lb476 && lb476.textContent) || "";
      // Read the card's chip only while it is in the language on screen, so a language switch repainting the two in
      // either order cannot be read as a change of state.
      if (txt476 === T("\\ud83d\\udd52 In watch later")) { miniLaterOn476 = true; miniLaterKnown476 = true; }
      else if (txt476 === T("\\ud83d\\udd52 Watch later")) { miniLaterOn476 = false; miniLaterKnown476 = true; }
      // Until the card's chip has painted, this chip knows nothing: it wears the bare clock and claims neither state,
      // rather than saying "Watch later" about a video that is saved and correcting itself a frame later.
      if (!miniLaterKnown476) {
        if (miniLater.textContent !== "\\ud83d\\udd52") miniLater.textContent = "\\ud83d\\udd52";
        miniLater.classList.remove("active");
        miniLater.removeAttribute("aria-pressed");
        if (miniLater.getAttribute("aria-label") !== T("Watch later from the mini player")) {
          miniLater.setAttribute("aria-label", T("Watch later from the mini player"));
          miniLater.title = T("Watch later from the mini player");
        }
        return;
      }
      var on476 = !!(curId && miniLaterOn476);
      var shown476 = on476 ? T("\\ud83d\\udd52 In watch later") : T("\\ud83d\\udd52 Watch later");
      if (miniLater.textContent !== shown476) miniLater.textContent = shown476;
      miniLater.classList.toggle("active", on476);
      miniLater.setAttribute("aria-pressed", on476 ? "true" : "false");
      var lab476 = on476 ? T("Remove the playing video from Watch later") : T("Save the playing video to Watch later");
      if (miniLater.getAttribute("aria-label") !== lab476) miniLater.setAttribute("aria-label", lab476);
      if (miniLater.title !== lab476) miniLater.title = lab476;
    }
    (window.__relang = window.__relang || []).push(miniLaterPaint476);
    (function () {
      var lb476o = document.getElementById("laterBtn");
      if (lb476o && window.MutationObserver) new MutationObserver(miniLaterPaint476).observe(lb476o, { childList: true, characterData: true, subtree: true });
      setInterval(function () { var d476 = $("playerDock"); if (d476 && d476.classList.contains("is-mini")) miniLaterPaint476(); }, 5000);
      miniLaterPaint476();
    })();'''.replace('ROUNDNUM', ROUND)

TR_ANCHOR = '      "Save the playing video to Watch later": ['
TR_LINE = '      "Remove the playing video from Watch later": ["\u091a\u0932 \u0930\u0939\u093e \u0935\u0940\u0921\u093f\u092f\u094b \u092c\u093e\u0926 \u092e\u0947\u0902 \u0926\u0947\u0916\u0947\u0902 \u0938\u0947 \u0939\u091f\u093e\u090f\u0902", "\u0a9a\u0abe\u0ab2\u0ac7 \u0aa4\u0ac7 \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb \u0aaa\u0a9b\u0ac0 \u0a9c\u0ac1\u0a93\u0aae\u0abe\u0a82\u0aa5\u0ac0 \u0a95\u0abe\u0aa2\u0acb"],'


def apply(path):
    with open(path, encoding='utf8') as fh:
        s = fh.read()
    if NEW in s:
        print('apply: already applied')
        return 0
    if s.count(OLD) != 1:
        print('apply: the Watch later chip block is not in this bundle exactly once (%d)' % s.count(OLD))
        return 2
    s = s.replace(OLD, NEW)
    if TR_LINE.strip() in s:
        pass
    else:
        if s.count(TR_ANCHOR) != 1:
            print('apply: the save label is not in the bundle exactly once (%d)' % s.count(TR_ANCHOR))
            return 3
        i = s.index(TR_ANCHOR)
        j = s.index('\n', i) + 1
        s = s[:j] + TR_LINE + '\n' + s[j:]
    with open(path, 'w', encoding='utf8') as fh:
        fh.write(s)
    print('apply: the Watch later chip carries its state')
    return 0


if __name__ == '__main__':
    sys.exit(apply(sys.argv[1] if len(sys.argv) > 1 else 'app-1.715b047efa.js'))
