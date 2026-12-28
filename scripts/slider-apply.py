#!/usr/bin/env python3
"""Round w17 (sliders): a slider says what its number means. Appends one self-contained pass to the bundle."""
import glob
import sys

MARK = 'w17SliderSay'
BLOCK = '''
/* Round w17: a slider says what its number means. The player's own volume slider already carries "80%" and the picture
   sliders carry "100%", but five percentage sliders and the difference multiplier announced a bare number: #miniVol,
   #ambVol270, #ambMixVol283, #wipePosition448 and #acMix448 said "50" where the page beside them says "50%", and
   #fdGain446 said "2" where its own output says the multiplier. Measured: 33 range sliders, 13 with aria-valuetext,
   and these six the only ones whose visible text carries a unit the accessible value drops. The pass paints on load,
   on every input, and once more when a card is opened, because these sliders are built when their card is. */
(function () {
  var FMT = { miniVol: "%", ambVol270: "%", ambMixVol283: "%", wipePosition448: "%", acMix448: "%", fdGain446: "x" };
  function say(el) {
    if (!el || el.type !== "range" || !FMT.hasOwnProperty(el.id)) return;
    var txt = el.value + FMT[el.id];
    if (el.getAttribute("aria-valuetext") !== txt) el.setAttribute("aria-valuetext", txt);
  }
  function all() { for (var id in FMT) say(document.getElementById(id)); }
  document.addEventListener("input", function (e) { say(e.target); }, true);
  document.addEventListener("click", function () { setTimeout(all, 0); setTimeout(all, 250); }, true);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", all); else all();
  setTimeout(all, 500); setTimeout(all, 2000);
})();
'''


def main():
    files = [f for f in glob.glob('app-1.*.js') if MARK not in open(f, encoding='utf-8', errors='replace').read()]
    if len(files) != 1:
        sys.exit('slider-apply: expected one app-1 bundle without the fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    if not text.rstrip().endswith(';') and not text.rstrip().endswith('}'):
        print('slider-apply: note - the bundle does not end with a statement terminator')
    open(path, 'w', encoding='utf-8').write(text + BLOCK)
    print('slider-apply: appended the pass to ' + path)


if __name__ == '__main__':
    main()
