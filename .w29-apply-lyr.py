#!/usr/bin/env python3
"""Round 17042 (w29): the lyrics hint answers in the language the page is in.

Two files carry the sentence: the bundle's lyrHintFit() caches the sentence it goes back to, and the inline fix in
index.html caches the same sentence in one slot for the non-English page. Both kept a sentence from an earlier language,
so a second language switch left the hint in the first one.
"""
import glob, os, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())

bundle = os.path.join(cwd, sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))[0])
s = open(bundle, encoding='utf-8').read()
old = '''    var h = $("lyricsHint"); if (!h) return;
    var base = h.getAttribute("data-base");
    if (base === null) { base = h.textContent; h.setAttribute("data-base", base); }'''
new = '''    var h = $("lyricsHint"); if (!h) return;
    var base = h.getAttribute("data-base");
    if (base === null) { base = h.textContent; h.setAttribute("data-base", base); }
    else if (h.getAttribute("data-lang") !== (document.documentElement.lang || "en") ||
             (h.textContent && h.textContent !== base && h.textContent !== (h.getAttribute("data-said") || ""))) {
      /* Round 17042 (w29): the sentence the hint goes back to was captured once, in the language the card was built in,
         so a language switch wrote that sentence back over the translated one - measured with a video loaded: the hint
         stayed English in Hindi and Gujarati while the card around it answered. The hint adopts whatever the page now
         says as its own sentence, so the extras are added to the sentence in the language on screen. */
      base = h.textContent; h.setAttribute("data-base", base); h.setAttribute("data-lang", document.documentElement.lang || "en");
    }'''
assert s.count(old) == 1, ('bundle head', s.count(old))
s = s.replace(old, new)
old_tail = '''    h.textContent = extra ? base + extra : base;
  }'''
new_tail = '''    h.textContent = extra ? base + extra : base;
    h.setAttribute("data-said", h.textContent);
  }'''
assert s.count(old_tail) == 1, ('bundle tail', s.count(old_tail))
s = s.replace(old_tail, new_tail)
open(bundle, 'w', encoding='utf-8', newline='\n').write(s)

page = os.path.join(cwd, 'index.html')
p = open(page, encoding='utf-8').read()
old_i = '    if (!hiBase) { h.setAttribute("data-hi15309", t); return; }'
new_i = '''    /* Round 17042 (w29): the slot held one non-English sentence, so a page in a third language got the second one
       written back over it - measured with a video loaded: after choosing Gujarati the lyrics hint read Hindi while the
       card around it read Gujarati. Whatever sentence is on screen now is the one to keep, so a new language replaces
       the slot instead of being overwritten by it. */
    if (!hiBase || t.indexOf(hiBase) !== 0) { h.setAttribute("data-hi15309", t); return; }
    /* Round 17056 (w29): this script used to write the sentence back itself, from a cache it filled in whatever language
       was on screen when it first ran - so on a page in a third language the second one was written back over it, and the
       result depended on whether this ran before or after the app's own paint. The app owns the sentence (lyrHintFit
       re-reads it whenever the page's language changes), so this script only keeps its own note and never writes text. */
    return;'''
assert p.count(old_i) == 1, ('index', p.count(old_i))
p = p.replace(old_i, new_i)
open(page, 'w', encoding='utf-8', newline='\n').write(p)
print('patched ' + os.path.basename(bundle) + ' and index.html')
