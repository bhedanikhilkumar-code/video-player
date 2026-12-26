#!/usr/bin/env python3
"""Round 13480 (w9): the download panel's refusal lands in a status line, so a screen reader hears it.

round10012 caught this on main and nobody had run it: "The list could not be loaded. Your link may still work - try it."
was written into #dlSitesCount, a plain <p class="hint"> with no live region above it, so a screen reader said nothing at
all. The app's own vocabulary for this is role="status" - index.html carries 77 of them and the bundles carry more - so the
panel's status line becomes one. It carries the count and the refusal, which is what a status line is for.
"""
import sys

BUNDLE = sys.argv[1] if len(sys.argv) > 1 else 'app-2.5d0764e7ce.js'
OLD = 'sitesCount = document.createElement("p"); sitesCount.className = "hint"; sitesCount.id = "dlSitesCount";'
NEW = ('// Round 13480 (w9): this paragraph carries the refusal as well as the count ("The list could not be loaded. Your link\n'
       '    // may still work - try it."), and round10012 found it silent: a plain hint paragraph is not a live region, so a\n'
       '    // screen reader never said it. role="status" is the app\'s own word for a line that speaks - index.html carries 77\n'
       '    // of them - and a polite status is right for a count as well as for a refusal.\n'
       '    sitesCount = document.createElement("p"); sitesCount.className = "hint"; sitesCount.id = "dlSitesCount";\n'
       '    sitesCount.setAttribute("role", "status");')

s = open(BUNDLE, encoding='utf-8').read()
if s.count(OLD) != 1:
    sys.exit('apply: the status paragraph is not where this round expects it in %s (%d matches)' % (BUNDLE, s.count(OLD)))
open(BUNDLE, 'w', encoding='utf-8').write(s.replace(OLD, NEW, 1))
print('apply: the download panel status line is a live region')
