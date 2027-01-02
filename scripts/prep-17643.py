#!/usr/bin/env python3
"""Round 17643 (lane w11): the Watch later and Recently watched filter chips do not claim the whole list is showing. Bundle round: patch, then relink."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
os.chdir(cwd)
PAIRS = []
PAIRS.append((
 '  var laterUnwBtn = $("laterUnwBtn");',
 '''  /* round-17643 (lane w11): each Watch later filter chip answered "Showing all saved videos" when it was turned off,
     written as if it were the only filter on the card. Measured with Only rated and Only unwatched both on: turning
     Only unwatched off left four of eight rows hidden behind Only rated and still said all were showing. The off
     answer is now whatever filter still narrows the card, from the strings the chips already carry. */
  function laterFilterSaid(allMsg) {
    if (prefs.laterRated333 === true) return T("Showing only rated Watch later videos.");
    if (prefs.laterUnwatched === true) return T("Showing only unwatched videos.");
    if (prefs.laterHideShorts330 === true) return T("Short clips hidden in Watch later.");
    return T(allMsg);
  }
  var laterUnwBtn = $("laterUnwBtn");'''))
PAIRS.append((
 '    if (typeof libSay === "function") libSay(prefs.laterUnwatched ? T("Showing only unwatched videos.") : T("Showing all saved videos."));\n    toast(prefs.laterUnwatched ? T("Showing only unwatched videos.") : T("Showing all saved videos."));',
 '''    if (typeof libSay === "function") libSay(prefs.laterUnwatched ? T("Showing only unwatched videos.") : laterFilterSaid("Showing all saved videos."));
    toast(prefs.laterUnwatched ? T("Showing only unwatched videos.") : laterFilterSaid("Showing all saved videos."));'''))
PAIRS.append((
 'toast(on333() ? T("Showing only rated Watch later videos.") : T("Showing all saved videos."));',
 'toast(on333() ? T("Showing only rated Watch later videos.") : laterFilterSaid("Showing all saved videos."));'))
PAIRS.append((
 'toast(prefs.laterHideShorts330 ? T("Short clips hidden in Watch later.") : T("Showing all of Watch later."));',
 'toast(prefs.laterHideShorts330 ? T("Short clips hidden in Watch later.") : laterFilterSaid("Showing all of Watch later."));'))
PAIRS.append((
 '  var histUnwBtn = $("histUnwBtn");',
 '''  /* round-17643 (lane w11): the same lie on the Recently watched card - turning one filter off said the whole list
     was showing while another filter still hid rows. The off answer names the filter that is still on. */
  function histFilterSaid(allMsg) {
    if (prefs.histRated333 === true) return T("Showing only rated Recently watched videos.");
    if (prefs.histUnwatched === true) return T("Showing only unwatched history.");
    if (prefs.histHideShorts === true) return T("Short clips hidden in history.");
    return T(allMsg);
  }
  var histUnwBtn = $("histUnwBtn");'''))
PAIRS.append((
 'toast(prefs.histUnwatched ? T("Showing only unwatched history.") : T("Showing all history."));',
 'toast(prefs.histUnwatched ? T("Showing only unwatched history.") : histFilterSaid("Showing all history."));'))
PAIRS.append((
 'toast(on333() ? T("Showing only rated Recently watched videos.") : T("Showing all saved videos."));',
 'toast(on333() ? T("Showing only rated Recently watched videos.") : histFilterSaid("Showing all saved videos."));'))
PAIRS.append((
 'toast(prefs.histHideShorts ? T("Short clips hidden in history.") : T("Showing all history."));',
 'toast(prefs.histHideShorts ? T("Short clips hidden in history.") : histFilterSaid("Showing all history."));'))
html = open('index.html', encoding='utf-8', errors='surrogateescape').read()
m = re.search(r'app-1\.[0-9a-f]{10}\.js', html)
if not m:
    print('round 17643: index.html names no app-1 bundle'); sys.exit(5)
old_bundle = m.group(0)
text = open(old_bundle, encoding='utf-8', errors='surrogateescape').read()
if 'round-17643' in text:
    print('round 17643: already applied'); sys.exit(0)
counts = [text.count(o) for o, n in PAIRS]
if counts != [1] * len(PAIRS):
    print('round 17643: the Watch later and Recently watched chips are not where this round left them (%s) - re-read them' % counts); sys.exit(5)
for o, n in PAIRS:
    text = text.replace(o, n)
open(old_bundle, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(text)
subprocess.run(['node', '--check', old_bundle], check=True)
subprocess.run(['node', 'scripts/vp-relink.cjs', old_bundle], check=True, capture_output=True, text=True)
new_html = open('index.html', encoding='utf-8', errors='surrogateescape').read()
print('round 17643: applied, %s -> %s' % (old_bundle, re.search(r'app-1\.[0-9a-f]{10}\.js', new_html).group(0)))
