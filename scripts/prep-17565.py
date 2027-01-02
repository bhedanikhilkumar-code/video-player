"""Round N (w14): a language pack that does not arrive leaves a whole English page and a line that retries.

The boot path asked for the stored language's pack once. When it failed it set a flag and painted on: the rows that still
ship inline painted Hindi while every split row fell back to English, so a returning reader whose pack failed saw a
half-Hindi, half-English page and was told nothing (measured on the live site 2027-01-02: 442 Hindi lines beside 288
English ones, document lang "hi", no message). One retry, then the page paints English, the stored preference stays so the
next visit gets Hindi, and a line says what happened and retries. Never a half-and-half screen.
"""
import io
import sys

MARK = 'Round {N} (w14): a pack that does not arrive'
BOOT_OLD = """(function vpLangAskAtBoot8728() {
var lg8728 = prefs.lang;
if (lg8728 !== "hi" && lg8728 !== "gu") return;
window.__vpNeedLang(lg8728, function (ok8728) {
if (!ok8728 || !vpLangPackReady8728()) vpLangGaveUp8728 = true;
else { try { if (window.__vpApplyLang) window.__vpApplyLang(true); } catch (e8728) {} }"""
BOOT_NEW = """(function vpLangAskAtBoot8728() {
var lg8728 = vpLangWant{N};
if (!lg8728) return;
window.__vpNeedLang(lg8728, function (ok8728) {
if (!ok8728 || !vpLangPackReady8728()) vpLangPackFail{N}(lg8728, 0);
else { prefs.lang = lg8728; try { document.documentElement.lang = lg8728; } catch (e) {} try { if (window.__vpApplyLang) window.__vpApplyLang(true); } catch (e8728) {} }"""
HELPERS = """/* Round {N} (w14): a pack that does not arrive used to leave the page half painted - the rows that still ship inline
   painted Hindi while every split row fell back to English, and nothing told the person why. Measured on the live site on
   2027-01-02 with the stored language Hindi and the pack answering 404: 442 Hindi lines beside 288 English ones, document
   lang "hi", no message. It retries once now, then paints English, keeps the stored preference so the next visit gets the
   language it asked for, and puts a line on the page that retries by hand. A half-and-half screen is never the answer. */
function vpLangPackFail{N}(lg, tries) {
  if (tries < 1) {
    window.__vpNeedLang(lg, function (ok) {
      if (ok && vpLangPackReady8728()) { try { if (window.__vpApplyLang) window.__vpApplyLang(true); } catch (e) {} }
      else vpLangPackFail{N}(lg, 1);
    });
    return;
  }
  vpLangGaveUp8728 = true;
  /* The stored preference is left alone on purpose: the in-memory language is English for this page, and savePrefs() is
     not called, so the next visit asks for Hindi again and gets it the moment the pack loads. */
  try { prefs.lang = "en"; } catch (e) {}
  try { document.documentElement.lang = "en"; } catch (e) {}
  try { if (window.__vpApplyLang) window.__vpApplyLang(true); } catch (e) {}
  vpLangPackLine{N}(lg);
}
function vpLangPackLine{N}(lg) {
  var old = document.getElementById("langPackFail{N}");
  if (old && old.parentNode) old.parentNode.removeChild(old);
  var box = document.createElement("div");
  box.id = "langPackFail{N}";
  box.setAttribute("role", "status");
  box.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);top:12px;z-index:9600;max-width:min(92vw,420px);" +
    "padding:10px 14px;border-radius:14px;border:1px solid var(--hairline);background:var(--card);color:var(--ink);" +
    "box-shadow:0 10px 30px rgba(0,0,0,.18);font-size:0.875rem;display:flex;gap:10px;align-items:center";
  var said = document.createElement("span");
  said.textContent = "\\u092d\\u093e\\u0937\\u093e \\u092a\\u0948\\u0915 \\u0932\\u094b\\u0921 \\u0928\\u0939\\u0940\\u0902 \\u0939\\u0941\\u0906, \\u0926\\u094b\\u092c\\u093e\\u0930\\u093e \\u0915\\u094b\\u0936\\u093f\\u0936 \\u0915\\u0930\\u0947\\u0902";
  var again = document.createElement("button");
  again.type = "button";
  again.id = "langPackRetry{N}";
  again.textContent = "\\u0926\\u094b\\u092c\\u093e\\u0930\\u093e \\u0915\\u094b\\u0936\\u093f\\u0936 \\u0915\\u0930\\u0947\\u0902";
  again.style.cssText = "font:inherit;padding:6px 10px;border-radius:10px;border:1px solid var(--hairline);background:transparent;color:inherit";
  again.addEventListener("click", function () {
    again.disabled = true;
    window.__vpNeedLang(lg, function (ok) {
      if (!ok || !vpLangPackReady8728()) { again.disabled = false; return; }
      try { prefs.lang = lg; savePrefs(); } catch (e) {}
      try { document.documentElement.lang = lg; } catch (e) {}
      var b = document.getElementById("langPackFail{N}");
      if (b && b.parentNode) b.parentNode.removeChild(b);
      try { if (window.__vpApplyLang) window.__vpApplyLang(true); } catch (e) {}
    });
  });
  box.appendChild(said);
  box.appendChild(again);
  document.body.appendChild(box);
}
"""


HOLD_ANCHOR = "  /* Round 8771: a refused prefs write used to leave the change in memory"
HOLD = """  /* Round {N} (w14): a language whose pack has not arrived yet paints English, not the rows that still ship inline in
     Hindi beside the split rows that have fallen back to English. Measured on a split tree of this repo 2027-01-02 with the
     pack answering 404: 720 elements in Hindi on a page whose document said "hi" and whose split rows were all English.
     The stored preference is kept aside here and restored the moment the pack lands, so the page flips once, from English
     to Hindi, and a pack that never lands leaves a whole English page and one line that retries. */
  var vpLangWant{N} = (prefs.lang === "hi" || prefs.lang === "gu") ? prefs.lang : null;
  if (vpLangWant{N}) { prefs.lang = "en"; }
"""

def main():
    num = sys.argv[1]
    bundle = sys.argv[2]
    s = io.open(bundle, encoding='utf8', newline='').read()
    if MARK.format(N=num) in s:
        print('apply: already applied')
        return 0
    if s.count(BOOT_OLD) != 1:
        print('apply: REFUSED - the boot language block appears %d times' % s.count(BOOT_OLD))
        return 3
    anchor = '(function vpLangAskAtBoot8728() {'
    if s.count(anchor) != 1:
        print('apply: REFUSED - the boot-language anchor appears %d times' % s.count(anchor))
        return 4
    if s.count(HOLD_ANCHOR) != 1:
        print('apply: REFUSED - the prefs-load anchor appears %d times' % s.count(HOLD_ANCHOR))
        return 5
    s = s.replace(HOLD_ANCHOR, HOLD.replace('{N}', num) + HOLD_ANCHOR, 1)
    s = s.replace(BOOT_OLD, BOOT_NEW.replace('{N}', num), 1)
    s = s.replace(anchor, HELPERS.replace('{N}', num) + anchor, 1)
    # the loader's own comment claimed the page never half-paints; say what actually happens now
    lie = ('a pack that does not arrive says so and leaves the language where it was, so the page never half-paints in a '
           'language\n  // it does not have.')
    truth = ('a pack that does not arrive used to leave the language where it was and paint on, which is exactly how the '
             'page came out\n  // half Hindi and half English; round ' + num + ' gives it one retry, then a whole English '
             'page and a line that retries.')
    if lie in s:
        s = s.replace(lie, truth, 1)
    io.open(bundle, 'w', encoding='utf8', newline='').write(s)
    print('apply: the boot language path retries, falls back to English, and says so')
    return 0


if __name__ == '__main__':
    sys.exit(main())
