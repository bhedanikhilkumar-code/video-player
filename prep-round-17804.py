#!/usr/bin/env python3
"""Round 17804 (worker 21) prep: keep the language from a settings store the app cannot read.

Two insertions in the app-1 bundle index.html names:
  1. in the corrupt-store sweep, read "lang" out of the raw bytes of vp-prefs.v1 before the key is copied aside and dropped;
  2. after the defaults literal and before the saved-store merge, put that language back when the store really is gone.
The bundle is renamed to the sha1 of its own content and scripts/bundles.manifest follows it. No version bump.
"""
import hashlib, io, os, re, sys
os.chdir(os.path.dirname(os.path.abspath(__file__)))
html = io.open('index.html', encoding='utf-8', newline='').read()
m = re.search(r'app-1\.[0-9a-f]{10}\.js', html)
if not m:
    sys.exit('prep: index.html names no app-1 bundle')
b = m.group(0)
s = io.open(b, encoding='utf-8', newline='').read()
old1 = '''      if (!bad && k === "vp-prefs.v1" && (!parsed9388 || typeof parsed9388 !== "object" || Array.isArray(parsed9388))) bad = true;'''
new1 = old1 + '''
      /* Round 17804 (w21): a settings store the app cannot read takes the language with it - the page comes up in English
         and the sentence that says the store was reset is in English too, so the person who chose Hindi cannot read what
         happened. The language is the one fact worth keeping from damaged settings: it is read from the raw bytes here,
         before they are copied aside and dropped. */
      if (k === "vp-prefs.v1") { try { var mSalv17804 = /"lang"\\s*:\\s*"(en|hi|gu)"/.exec(raw); if (mSalv17804) window.__vpSalvagedLang17804 = mSalv17804[1]; } catch (eSalv17804) {} }'''
old2 = '''  try {
    var saved = JSON.parse(localStorage.getItem("vp-prefs.v1") || "null");'''
new2 = '''  /* Round 17804 (w21): the language kept from a damaged settings store is put back before anything is drawn - only when
     the store really is gone, so a readable store always wins. */
  try {
    if (window.__vpSalvagedLang17804 && !localStorage.getItem("vp-prefs.v1")) {
      if (prefs.lang !== "hi" && prefs.lang !== "gu") prefs.lang = window.__vpSalvagedLang17804;
    }
  } catch (eLang17804) {}
''' + old2
for name, old in (('sweep rule', old1), ('prefs merge', old2)):
    n = s.count(old)
    if n != 1:
        sys.exit('prep: %s matched %d times in %s - refusing' % (name, n, b))
s = s.replace(old1, new1, 1).replace(old2, new2, 1)
h = hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
nb = 'app-1.%s.js' % h
io.open(nb, 'w', encoding='utf-8', newline='').write(s)
os.remove(b)
io.open('index.html', 'w', encoding='utf-8', newline='').write(html.replace(b, nb))
man = io.open('scripts/bundles.manifest', encoding='utf-8', newline='').read()
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='').write(man.replace(b, nb))
print('prep: %s -> %s, manifest updated' % (b, nb))
