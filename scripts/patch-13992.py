# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "docs/landing-recipe.md aa7926225e86a4bff6b2f12aa0d26bdddc539f81fcee2992260c1d7bdf7cf089"
HUNKS_0 = "docs/landing-recipe.md 1 2261"
HUNK_0 = r"""
diff --git a/docs/landing-recipe.md b/docs/landing-recipe.md
index cd701159f..b3a6c568b 100644
--- a/docs/landing-recipe.md
+++ b/docs/landing-recipe.md
@@ -505,3 +505,26 @@ last one - and the landing allocates the number under the lock. A tooling stack
   what runs out.
 
 The measured shape to size a window against: two tooling rounds, 380 s; one land.py round alone, 400-800 s depending on the lock.
+
+## Before you edit a bundle: assert the target is in the file you read
+
+The app ships five bundles, `app-1` to `app-5`, and the thing you are fixing can live in a different one than the page's
+handler suggests. w13 lost three rounds to exactly that: the clear that ran was in `app-3`'s play-event handler, not in
+`app-1`'s media-session sync, so the fix was right and landed in a module that never held it, and the guard stayed red
+because the app was already fine. Three rounds, a red guard, and none of it was the app's fault.
+
+So the prep asserts its target before it writes anything, and refuses when the target is not in the file it read:
+
+- Take the file from git, not from a name you reasoned to: `git ls-files 'app-1.*.js'` and require exactly one.
+- Read the target out of that file - the sentence, the key, the function, the selector - and fail the prep if it is not
+  there. Never edit a bundle you have not confirmed holds the thing.
+- Print where it was found, with the file and the line, so the prep names the module itself:
+  `prep: found at app-1.5a9d69d54e.js:8789` and then `prep: app-1.0e3ca0b5d8.js -> app-1.5a9d69d54e.js`. A prep that says
+  which file and which line it is editing cannot quietly edit the other one.
+- When a fix does not move the guard, find the call site from the stack rather than assuming another module. A guard's red
+  can be the instrument's mistake, but the stack is where the call actually came from.
+
+Round 13987's prep is the worked example: it took the one tracked `app-1.*.js`, asserted the Settings hint row was in that
+file, wrote the page paragraph, the I18N row and the Gujarati map into the file it had just read, and rebuilt the bundle.
+Had the row lived in `app-3`, the prep would have refused instead of landing a plausible change in a bundle that never held
+the sentence.
"""

BASEFILE_1 = "rounds/NUMBERS.md 4fda24b7cf54011035bd0d56739cebffefda7c7efafce5b69c898118f0861231"
WHOLEFILE_1 = "rounds/NUMBERS.md 4fda24b7cf54011035bd0d56739cebffefda7c7efafce5b69c898118f0861231 4fda24b7cf54011035bd0d56739cebffefda7c7efafce5b69c898118f0861231"
