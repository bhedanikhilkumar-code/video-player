#!/usr/bin/env python3
"""Round 17640 (lane w11): a favourites filter chip does not claim the whole list is showing. Bundle round: patch, then relink."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
os.chdir(cwd)
OLD_DECL = '  var favUnwBtn = $("favUnwBtn");'
NEW_DECL = '''  /* round-17640 (lane w11): each favourites filter chip answered "Showing all saved videos" when it was turned off,
     written as if it were the only filter on the card. Measured with Only rated and Only unwatched both on: turning
     Only unwatched off left four of eight favourites hidden behind Only rated and still said all were showing. The off
     answer is now whatever filter still narrows the card, built from the strings the chips already carry. */
  function favFilterSaid(allMsg) {
    if (prefs.favRated === true) return T("Showing only rated favourites.");
    if (prefs.favUnwatched === true) return T("Showing only unwatched videos.");
    if (prefs.favHideShorts === true) return T("Short clips hidden in favourites.");
    return T(allMsg);
  }
  var favUnwBtn = $("favUnwBtn");'''
OLD_UNW = 'toast(prefs.favUnwatched ? T("Showing only unwatched videos.") : T("Showing all saved videos."));'
NEW_UNW = 'toast(prefs.favUnwatched ? T("Showing only unwatched videos.") : favFilterSaid("Showing all saved videos."));'
OLD_RATED = 'toast(prefs.favRated ? T("Showing only rated favourites.") : T("Showing all saved videos."));'
NEW_RATED = 'toast(prefs.favRated ? T("Showing only rated favourites.") : favFilterSaid("Showing all saved videos."));'
OLD_SHORTS = 'toast(prefs.favHideShorts ? T("Short clips hidden in favourites.") : T("Showing all favourites."));'
NEW_SHORTS = 'toast(prefs.favHideShorts ? T("Short clips hidden in favourites.") : favFilterSaid("Showing all favourites."));'
html = open('index.html', encoding='utf-8', errors='surrogateescape').read()
m = re.search(r'app-1\.[0-9a-f]{10}\.js', html)
if not m:
    print('round 17640: index.html names no app-1 bundle'); sys.exit(5)
old_bundle = m.group(0)
text = open(old_bundle, encoding='utf-8', errors='surrogateescape').read()
if 'round-17640' in text:
    print('round 17640: already applied'); sys.exit(0)
pairs = [(OLD_DECL, NEW_DECL), (OLD_UNW, NEW_UNW), (OLD_RATED, NEW_RATED), (OLD_SHORTS, NEW_SHORTS)]
counts = [text.count(o) for o, n in pairs]
if counts != [1, 1, 1, 1]:
    print('round 17640: the favourites filter chips are not where this round left them (%s) - re-read them' % counts); sys.exit(5)
for o, n in pairs:
    text = text.replace(o, n)
open(old_bundle, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(text)
subprocess.run(['node', '--check', old_bundle], check=True)
subprocess.run(['node', 'scripts/vp-relink.cjs', old_bundle], check=True, capture_output=True, text=True)
new_html = open('index.html', encoding='utf-8', errors='surrogateescape').read()
print('round 17640: applied, %s -> %s' % (old_bundle, re.search(r'app-1\.[0-9a-f]{10}\.js', new_html).group(0)))
