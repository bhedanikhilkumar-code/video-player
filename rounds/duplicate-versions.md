# Versions two merges carry

A row here is a version that two merges on main carry, because the second landing declared no package.json and merged the
version its base already had. The tag names the first merge, so the first merge's Release is that version's; the second
merge's work has no Release of its own and ships with the next version cut after it.

Nothing in this file is a plan to rewrite history. The numbers, the tags and the Release bodies are published and stay as
they are; this is the record of which work went where, so a round's work can be found later without reading two merges.

| version | tag | published by | carried again by | where the second one's work went |
| --- | --- | --- | --- | --- |
| 143.7.0 | v143.7 | merge 427504a857 (Round 15133) | merge 35e13867b (Round 15145) | no Release of its own: it is on main and ships with the next Release cut after 15145 |
| 143.9.0 | v143.9 | merge 63a263e0f1 (Round 15135) | merge e73bfde60 (Round 15147) | no Release of its own: it is on main and ships with the next Release cut after 15147 |
| 147.0.0 | v147.0 | merge a0a7a3d3f2 (Round 15171) | merge 5437e029b (Round 15180) | no Release of its own: it is on main and ships with the next Release cut after 15180 |

## The route is closed

A landing that declares no package.json and takes no version of its own now stops when the version its base carries is
already published, and a round that carries app code takes a number of its own before the merge. So a second merge can no
longer carry a version that already has a tag: the check runs after the allocation, where the number exists.
