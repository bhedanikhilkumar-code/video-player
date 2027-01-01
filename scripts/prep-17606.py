#!/usr/bin/env python3
"""Round 17606 (lane w11): the A-B chip does not repaint itself. Bundle round: patch, then relink."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
os.chdir(cwd)
NEW = '''function miniAbPaint324() {
        var active = abEnabled && abA != null && abB != null;
        var armed = abA != null && abB == null;
        /* round-17606 (lane w11): this runs from a 2 s interval as well as from a click, and it wrote the pressed state,
           the label, the text and the title every time. The text is the one that costs: the emoji-to-SVG sweep turns the
           chip's "\\u{1F501}" into an icon span, and the next pass wrote the emoji back over it, so the sweep converted it
           again - measured on a settled page, six childList writes on #miniAb324 in six seconds for a chip that was not
           changing. The pass remembers the value it last wrote and compares against that, not against the DOM, so a sweep
           conversion does not look like a change; the three attributes are written only when they would change. */
        var pressedW = active ? "true" : "false";
        var labelW = T("A-B loop from the mini player") + ": " +
          (active ? T("Looping {a} - {b}").replace("{a}", fmt(abA)).replace("{b}", fmt(abB))
                  : armed ? T("A set at {t} - tap again where the loop should end.").replace("{t}", fmt(abA))
                          : T("off")) + ".";
        var textW = active ? "\\u{1F501} " + fmt(abA) + "-" + fmt(abB) : armed ? "\\u{1F501} A " + fmt(abA) + "\\u2026" : "\\u{1F501}";
        if (miniAb324.getAttribute("aria-pressed") !== pressedW) miniAb324.setAttribute("aria-pressed", pressedW);
        if (miniAb324.getAttribute("aria-label") !== labelW) miniAb324.setAttribute("aria-label", labelW);
        if (miniAb324.__abText324 !== textW) { miniAb324.textContent = textW; miniAb324.__abText324 = textW; }
        if (miniAb324.title !== labelW) miniAb324.title = labelW;
      }
      '''
html = open('index.html', encoding='utf-8', errors='surrogateescape').read()
m = re.search(r'app-1\.[0-9a-f]{10}\.js', html)
if not m:
    print('round 17606: index.html names no app-1 bundle'); sys.exit(5)
old_bundle = m.group(0)
text = open(old_bundle, encoding='utf-8', errors='surrogateescape').read()
if '__abText324' in text:
    print('round 17606: already applied'); sys.exit(0)
i = text.find('function miniAbPaint324() {')
j = text.find('miniAb324.addEventListener("click"', i)
if i < 0 or j < 0:
    print('round 17606: the A-B paint is not where this round left it'); sys.exit(5)
open(old_bundle, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(text[:i] + NEW + text[j:])
subprocess.run(['node', '--check', old_bundle], check=True)
subprocess.run(['node', 'scripts/vp-relink.cjs', old_bundle], check=True, capture_output=True, text=True)
new_html = open('index.html', encoding='utf-8', errors='surrogateescape').read()
print('round 17606: applied, %s -> %s' % (old_bundle, re.search(r'app-1\.[0-9a-f]{10}\.js', new_html).group(0)))
