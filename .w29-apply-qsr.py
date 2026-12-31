#!/usr/bin/env python3
"""Round 10450 (w29): the queue's screen-reader line is said once, in the language the card was built in."""
import glob, os, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
path = os.path.join(cwd, sorted(glob.glob(os.path.join(cwd, 'app-2.*.js')))[0])
s = open(path, encoding='utf-8').read()

old_with = '''  function qSrWith(sentence, name) {
    var sN = String(sentence || "").replace(/[.\\u0964]+$/, "");
    qSr(sN + ": " + name);
  }'''
new_with = '''  function qSrWith(sentence, name) {
    /* Round 10450 (w29): the line was composed once, in the language the card was built in, and the sr-only span kept it
       after a switch - measured with a queue running: the card answered in Hindi and Gujarati while the live region still
       read "Downloading Fixture clip". The sentence is kept as the key it came from, so a switch says it again in the new
       language instead of leaving the old one behind. */
    var sN = String(T(sentence) || "").replace(/[.\\u0964]+$/, "");
    qSr(sN + ": " + name, function () { qSrWith(sentence, name); });
  }'''
assert s.count(old_with) == 1, ('qSrWith', s.count(old_with))
s = s.replace(old_with, new_with)

old_sig = '  function qSr(msg) {\n    if (!msg) return;'
new_sig = '  function qSr(msg, again) {\n    if (!msg) return;'
assert s.count(old_sig) == 1, ('qSr sig', s.count(old_sig))
s = s.replace(old_sig, new_sig)

old_tail = '    qSrEl.textContent = msg;\n  }'
new_tail = '''    qSrEl.textContent = msg;
    qSrAgain = typeof again === "function" ? again : null;
  }
  /* Round 10450 (w29): a language switch repaints the card, and the live region is part of the card. A line that still
     describes what is happening is said again in the new language; one that was a one-shot announcement has already been
     spoken, so it is cleared rather than left standing in a language the page no longer uses. */
  var qSrAgain = null;
  (window.__relang = window.__relang || []).push(function () {
    if (!qSrEl || !qSrEl.isConnected || !qSrEl.textContent) return;
    if (qSrAgain) qSrAgain(); else qSrEl.textContent = "";
  });'''
assert s.count(old_tail) == 1, ('tail', s.count(old_tail))
s = s.replace(old_tail, new_tail)

for old_call, new_call, n in [('qSrWith(T("Done"),', 'qSrWith("Done",', 2),
                              ('qSrWith(T("The download failed."),', 'qSrWith("The download failed.",', 1)]:
    assert s.count(old_call) == n, (old_call, s.count(old_call))
    s = s.replace(old_call, new_call)

open(path, 'w', encoding='utf-8', newline='\n').write(s)
print('patched ' + os.path.basename(path))
