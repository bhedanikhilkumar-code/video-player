# The style order question, and why the merge does not ship

Measured on 2026-12-17/18 by worker 4. This note exists so the next reader finds a closed question rather than an
unfinished one.

## What was measured

w15 measured style recalculation at 1,145 ms of a 2,933 ms boot, with 406 stylesheets and 3,611 rules, 264 of them injected
by JS during boot, and found that 100 style blocks injected with a style pass after each cost 205 ms against 8 ms batched.

The obvious build-time move is to merge the blocks that are in the markup into one. Measured on this tree, booting both
trees normally against the same store sizes, merging the 141 static blocks into one at the first block's position:

| store size | recalc before | recalc after | load before | load after |
| --- | --- | --- | --- | --- |
| none | 1,407 ms | 1,222 ms | 3.2 s | 2.9 s |
| 200 videos | 2,076 ms | 1,274 ms | 4.4 s | 3.3 s |
| 800 videos | 1,953 ms | 1,349 ms | 4.3 s | 3.4 s |
| 2,000 videos | 2,202 ms | 1,237 ms | 4.5 s | 3.2 s |

Same 3,635 rules before and after; stylesheets down from 407 to 267.

## Why it does not ship

The merge is not cascade-neutral on this page. The guard that proves it boots the page and compares 81 sampled elements
across the document on 12 computed properties, plus the total rule count, against a baseline captured from the tree before
the merge.

- Merging only the runs of blocks with nothing but whitespace between them (113 of 141 blocks into 9) moves 284 of the 972
  sampled values. `#recentRow` goes from border-radius 0px to 13px, padding-top 2px to 8px, font-size 15px to 14px, and
  box-shadow none to an inset white edge; another div goes from radius 16px to 0px.
- Merging all 141 across the scripts between them (6 style elements left) does not boot at all.
- Even merging the page's own final order - capturing every sheet in document order at load and rebuilding it as one sheet
  in that same order - moves 314 of 972 values, with the rule count preserved exactly.

The page's own scripts inject 278 style elements into head where those scripts run, and the static blocks alternate with
them 14 times across the document. Moving a static block past an injecting script changes which rules come last.

## The closed question

The static blocks can be captured in the order the page ends up with, but that order is not shown to be faithfully
re-expressible as one sheet: 314 of 972 sampled values move with the rule count preserved, and the mechanism is not the
media attribute (wrapping each block back in its own media query did not change the number). Until that is explained, the
build-time merge is not a shippable change on this tree - the timing numbers above describe a tree that renders differently.

## What would reopen it

The injected blocks lifted as well, in the order they are injected, so the build emits one sheet in one order - which is a
rewrite of the injection sites (16 in index.html, 183 in the bundles), not a page edit. The proof to demand of it is the same
guard plus a visual diff at 390 and 1280.
