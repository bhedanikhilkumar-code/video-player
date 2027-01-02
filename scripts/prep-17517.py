#!/usr/bin/env python3
"""Round 17517 (lane w11): the library search does not repaint marks that already answer the word.

applyLibSearch's mark pass cleared the marks in every row of every list and painted them again each time it ran, and it
runs more than once for one word (the favourites and Watch later folds re-enter it). Measured on a 40-row queue,
dispatching the same value a second time wrote 200 nodes inside the row titles while nothing on screen changed.

A row now remembers the word it was painted for and the text it was painted over, so a row whose marks already answer
this word is left alone; the clear is per row for the same reason, and the hit classes the clear used to remove from the
root are removed from the row itself.
"""
import os
import re
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
os.chdir(cwd)

OLD = '''var hlRoots5558 = [queueList, laterList, favList, histList, $("continueList"), $("archList388"), plList];
    hlRoots5558.forEach(libHlClear5558);
    if (q) {
      // Round 5560: the rows are walked even when the query has no plain word (tag:exam has
      // none), because the tag line still has to explain why the row is there. Round 5623:
      // the same walk in one helper, so a grouped row is marked like a plain row.
      hlRoots5558.forEach(function (ul) {
        if (!ul) return;
        Array.prototype.forEach.call(ul.children, function (li) {
          if (!li.querySelector || li.querySelector(".lib-empty")) return;
          if (li.style.display === "none") return;
          libHlRow5623(li, q);
        });
      });
    }
    '''

NEW = '''var hlRoots5558 = [queueList, laterList, favList, histList, $("continueList"), $("archList388"), plList];
    /* Round 17517 (lane w11): the marks were cleared in every row of every list and painted again on every pass,
       including a pass that runs for the word the rows already carry - measured on a 40-row queue, the same value
       dispatched twice wrote 200 nodes inside the row titles with nothing on screen to change, and typing runs the
       pass more than once (the fold flips re-enter it). A row remembers the word it was painted for and the text it was
       painted over, so a row whose marks are already what this word asks for is left alone. The clear is per row for the
       same reason, and the hit classes the clear used to remove from the root are removed from the row itself. */
    hlRoots5558.forEach(function (ul) {
      if (!ul) return;
      Array.prototype.forEach.call(ul.children, function (li) {
        if (!li.querySelector || li.querySelector(".lib-empty")) return;
        var tgtW5558 = libHlTarget5558(li);
        var txtW5558 = tgtW5558 ? (tgtW5558.textContent || "") : "";
        if (tgtW5558 && q && li.style.display !== "none" && li.__hlQ5558 === q && li.__hlT5558 === txtW5558) { li.__hlDone5558 = true; return; }
        li.__hlDone5558 = false;
        li.__hlQ5558 = ""; li.__hlT5558 = "";
        libHlClear5558(li);
        if (li.classList) { li.classList.remove("has-notehit5559"); li.classList.remove("has-chanhit5564"); li.classList.remove("has-taghit5560"); }
      });
    });
    if (q) {
      // Round 5560: the rows are walked even when the query has no plain word (tag:exam has
      // none), because the tag line still has to explain why the row is there. Round 5623:
      // the same walk in one helper, so a grouped row is marked like a plain row.
      hlRoots5558.forEach(function (ul) {
        if (!ul) return;
        Array.prototype.forEach.call(ul.children, function (li) {
          if (!li.querySelector || li.querySelector(".lib-empty")) return;
          if (li.style.display === "none") return;
          if (li.__hlDone5558) return;
          libHlRow5623(li, q);
          var tgtP5558 = libHlTarget5558(li);
          li.__hlQ5558 = q; li.__hlT5558 = tgtP5558 ? (tgtP5558.textContent || "") : "";
        });
      });
    }
    '''

html = open('index.html', encoding='utf-8', errors='surrogateescape').read()
m = re.search(r'app-1\.[0-9a-f]{10}\.js', html)
if not m:
    print('round 17517: index.html names no app-1 bundle - re-read the tree')
    sys.exit(5)
old_bundle = m.group(0)
text = open(old_bundle, encoding='utf-8', errors='surrogateescape').read()
if '__hlQ5558' in text:
    print('round 17517: already applied')
    sys.exit(0)
if text.count(OLD) != 1:
    print('round 17517: the mark pass is not where this round left it (%d matches, expected 1) - re-read it' % text.count(OLD))
    sys.exit(5)
open(old_bundle, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(text.replace(OLD, NEW))
subprocess.run(['node', '--check', old_bundle], check=True)
subprocess.run(['node', 'scripts/vp-relink.cjs', old_bundle], check=True, capture_output=True, text=True)
new_html = open('index.html', encoding='utf-8', errors='surrogateescape').read()
new_bundle = re.search(r'app-1\.[0-9a-f]{10}\.js', new_html).group(0)
print('round 17517: applied, %s -> %s' % (old_bundle, new_bundle))
