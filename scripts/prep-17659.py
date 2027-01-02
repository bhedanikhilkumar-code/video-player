#!/usr/bin/env python3
"""Round 17659: the two cards built after the language sweep name English in their own language."""
import io, os, re, subprocess, sys

MARK = 'eW16langparts4'

def main():
    # --- index.html: the title card is swept when it appears, and its marked runs stay marked
    p = 'index.html'
    s = io.open(p, encoding='utf-8').read()
    i = s.find(MARK); assert i > 0, 'marker not found'
    j = s.find('</script>', i)
    blk = s[i:j]; n = 0

    a1 = '  function sweep() {\n    hosts().forEach(function (root) {\n      if (!root) return;'
    b1 = '  function sweep(only) {\n    (Array.isArray(only) ? only : hosts()).forEach(function (root) {\n      if (!root) return;'
    assert blk.count(a1) == 1, 'sweep anchor %d' % blk.count(a1)
    blk = blk.replace(a1, b1); n += 1

    a3 = '  function unwrapTranslatable(root) {\n    if (typeof window.T !== "function") return 0;'
    b3 = ('  /* Round 17659 (w9-notes): #titleTidyCard shows English names as examples - "(Lyrics)" is a tag the card removes,\n'
          '     not a word the app should translate - so the runs this hook marks stay marked in it, and an English page takes\n'
          '     the marking off again. */\n'
          '  var KEEPEN = ["titleTidyCard"];\n'
          '  function unwrapTranslatable(root) {\n'
          '    if (pageLang() === "en") {\n'
          '      var ss = root.querySelectorAll(\'span[lang="en"]\');\n'
          '      for (var si = 0; si < ss.length; si++) { var sn = document.createTextNode(ss[si].textContent); ss[si].parentNode.replaceChild(sn, ss[si]); }\n'
          '      return 0;\n'
          '    }\n'
          '    if (root && KEEPEN.indexOf(root.id) >= 0) return 0;\n'
          '    if (typeof window.T !== "function") return 0;')
    assert blk.count(a3) == 1, 'unwrap anchor %d' % blk.count(a3)
    blk = blk.replace(a3, b3); n += 1

    a4 = '  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sweep); else sweep();'
    b4 = ('  /* Round 17659 (w9-notes): #titleTidyCard is built after the first sweep ran, so nothing ever wrapped its English\n'
          '     runs - measured in Hindi and in Gujarati: "Lyrics" stayed bare. A host that appears later is swept when it appears. */\n'
          '  function sweepLate() {\n'
          '    var late = HOSTS.filter(function (id) { var el = document.getElementById(id); return el && !el.__vpLangParts; });\n'
          '    if (!late.length) return;\n'
          '    sweep(late.map(function (id) { return document.getElementById(id); }));\n'
          '  }\n'
          '  if (window.MutationObserver && document.body) {\n'
          '    var lateKick = false;\n'
          '    new MutationObserver(function () {\n'
          '      if (lateKick) return;\n'
          '      lateKick = true;\n'
          '      setTimeout(function () { lateKick = false; sweepLate(); }, 150);\n'
          '    }).observe(document.body, { childList: true, subtree: true });\n'
          '  }\n' + a4)
    assert blk.count(a4) == 1, 'domready anchor %d' % blk.count(a4)
    blk = blk.replace(a4, b4); n += 1

    a5 = ('      var runT = t.trim();\n'
          '      if (runT.length >= 3 && typeof window.T === "function") { try { var trT = window.T(runT); if (trT && trT !== runT) return; } catch (eT) {} }\n'
          '      if (!HI.test(t) && !GU.test(t) && runT.split(/\\s+/).length > 4) return;')
    b5 = ('      /* Round 17659 (w9-notes): in a card that teaches English names, the examples stay English even when the app has a\n'
          '         translation row for the word - "(Lyrics)" is a tag the card removes, not a word to translate. */\n'
          '      if (KEEPEN.indexOf(root.id) < 0) {\n'
          + ''.join('  ' + ln + '\n' for ln in a5.split('\n')) +
          '      }')
    assert blk.count(a5) == 1, 'rule anchor %d' % blk.count(a5)
    blk = blk.replace(a5, b5.rstrip('\n')); n += 1

    s = s[:i] + blk + s[j:]
    io.open(p, 'w', encoding='utf-8', newline='').write(s)

    # --- the bundle: an OPTION holds text, not elements, so the option itself carries the language
    old = None
    for name in sorted(os.listdir('.')):
        if re.match(r'app-1\.[a-z0-9]+\.js$', name):
            old = name; break
    b = io.open(old, encoding='utf-8').read()
    k = b.find("card.id='wavSamples555'"); assert k > 0, 'sample card not found'
    e = b.find('host.prepend(card)', k); assert e > k, 'sample card end not found'
    tpl = b[k:e]
    fixed = 0
    def add_lang(m):
        nonlocal fixed
        tag, label = m.group(1), m.group(2)
        if 'lang=' in tag: return m.group(0)
        if not re.search(r'[A-Za-z]', label) or re.search(r'[\u0900-\u097F\u0A80-\u0AFF]', label): return m.group(0)
        fixed += 1
        return '<option' + tag + ' lang="en">' + label + '</option>'
    tpl2 = re.sub(r'<option([^>]*)>([^<]*)</option>', add_lang, tpl)
    assert fixed == 5, 'options marked %d' % fixed
    b = b[:k] + tpl2 + b[e:]
    io.open(old, 'w', encoding='utf-8', newline='').write(b)

    out = subprocess.run(['node', 'scripts/vp-relink.cjs', old], capture_output=True, text=True)
    sys.stderr.write((out.stdout or '')[-200:] + (out.stderr or '')[-300:])
    if out.returncode != 0:
        sys.exit('relink failed rc=%d' % out.returncode)
    new = None
    for name in sorted(os.listdir('.')):
        if re.match(r'app-1\.[a-z0-9]+\.js$', name) and name != old:
            new = name
    print('index.html edits %d; bundle %s -> %s, options marked %d' % (n, old, new or old, fixed))

main()
