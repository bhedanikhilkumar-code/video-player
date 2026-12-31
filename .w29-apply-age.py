#!/usr/bin/env python3
"""Round 17210 (w29): the save-link sentence under a finished row answers in the chosen language."""
import glob, os, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
path = os.path.join(cwd, sorted(glob.glob(os.path.join(cwd, 'app-2.*.js')))[0])
s = open(path, encoding='utf-8').read()
old_age = 'var age = document.createElement("span"); it._saveAge8878 = age;'
new_age = 'var age = document.createElement("span"); it._saveAge8878 = age; age.className = "save-age8878";'
assert s.count(old_age) == 1, ('age', s.count(old_age))
s = s.replace(old_age, new_age)
old_reg = '  window.addEventListener("focus", saveAgePaint8878);\n  document.addEventListener("visibilitychange", saveAgePaint8878);'
new_reg = '''  window.addEventListener("focus", saveAgePaint8878);
  document.addEventListener("visibilitychange", saveAgePaint8878);
  /* Round 17210 (w29): the sentence under a finished row is written when the row is built, and a language chosen
     afterwards left it in English - measured: "The server keeps the last 8 files for 15 minutes, so save each one before
     then." in Hindi and in Gujarati while every other line of the card answered. The row is not rebuilt on a switch, so
     the line is repainted from the page it is on. */
  (window.__relang = window.__relang || []).push(function () {
    var keep8878 = String(DL_KEEP_N16215);
    var line8878 = " " + T("The server keeps the last {n} files for 15 minutes, so save each one before then.").replace("{n}", keep8878);
    Array.prototype.forEach.call(document.querySelectorAll("#dlQ .save-age8878"), function (n) { n.textContent = line8878; });
  });'''
assert s.count(old_reg) == 1, ('reg', s.count(old_reg))
open(path, 'w', encoding='utf-8', newline='\n').write(s.replace(old_reg, new_reg))
print('patched ' + os.path.basename(path))
