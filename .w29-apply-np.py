#!/usr/bin/env python3
"""Round 17090 (w29): the local player's Now playing line answers in the language the page is in."""
import glob, os, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
path = os.path.join(cwd, sorted(glob.glob(os.path.join(cwd, 'app-3.*.js')))[0])
s = open(path, encoding='utf-8').read()
old = '''  function nameNowPlaying5512(name) {
    var live5512 = document.getElementById("lpNowName5512");
    if (!live5512) return;
    var line5512 = name ? T("Now playing: {t}").replace("{t}", name) : "";
    if (live5512.textContent !== line5512) live5512.textContent = line5512;
  }'''
new = '''  function nameNowPlaying5512(name) {
    var live5512 = document.getElementById("lpNowName5512");
    if (!live5512) return;
    /* Round 17090 (w29): the line is written when a file becomes current, and a language chosen afterwards left it in the
       language it was written in - measured with a file loaded: it read "Now playing: clip20.webm" in Hindi and in
       Gujarati while the rest of the player answered. The name it was said for is kept, so a switch says it again. */
    live5512.setAttribute("data-name5512", name || "");
    var line5512 = name ? T("Now playing: {t}").replace("{t}", name) : "";
    if (live5512.textContent !== line5512) live5512.textContent = line5512;
  }
  (window.__relang = window.__relang || []).push(function () {
    var live5512 = document.getElementById("lpNowName5512");
    if (live5512) nameNowPlaying5512(live5512.getAttribute("data-name5512") || "");
  });'''
assert s.count(old) == 1, s.count(old)
open(path, 'w', encoding='utf-8', newline='\n').write(s.replace(old, new))
print('patched ' + os.path.basename(path))
