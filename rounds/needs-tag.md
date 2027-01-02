# Versions a landing merged without a tag

A row here is a merge whose version nothing named: the landing could not publish its tag. The tag is
cut later from this file rather than reconstructed from reports.

A row is only a row if the tag is really absent. Check `git tag -l <tag>` (or `git ls-remote --tags origin`) before
writing one: land.py records a row from the HTTPError of its tag POST, and a 422 there means the reference already exists,
not that the tag is missing. Round 16116 (w19) cleared the fifteen rows this file carried, because every one of those tags is
on origin and every one has a GitHub Release - the check was a per-tag `GET /releases/tags/<tag>`, not one releases
listing: this repository has 786 releases, so a single `per_page=100` listing answers "missing" for anything old.

Round 16652 (w4), 31 December 2026: every row this file carried was checked against origin, one tag at a time, and 116 of them were
false - the tag is there, so the landing published after all and the row was only the HTTPError of its tag POST. They
were dropped for that reason, not because the rule changed; the rule text above stands. The one row that was real, a
merge another lane tagged while this backfill ran, is gone from here the same way: its tag exists.

Round 16771 (w5), 31 December 2026: every row this file carried was checked against origin, one tag at a time, and all 30 were
false - the tag is published, so the landing published after all and the row was only the HTTPError of its tag POST.
They were dropped for that reason, not because the rule changed: v477.2, v479.6, v481.9, v484.4, v485.5, v486.6, v487.7, v489.4, v490.6, v492.1, v492.7, v495.8, v496.8, v498.8, v500.4, v503.3, v504.2, v505.3, v507.1, v508.2, v508.8, v509.8, v510.5, v511.1, v512.7, v514.0, v515.0, v516.8, v520.8, v525.8.
tests/round16771-needs-tag-rows-are-real.browser.cjs now fails the moment a false row is committed here.

Round 16850 (w27), 31 December 2026: 7 rows were dropped after checking each tag against origin - v528.7, v536.8, v537.6, v538.7, v539.9, v541.5, v543.0 all exist there, so the version each merge carries is tagged and nothing is owed. A row did record a real mismatch where one was written - the landing was given a later version than its merge carries - and that mismatch belongs to the lanes that saw it, not here: this file holds only a merge whose version nothing named, and a tag that exists names it.

Round 16984 (w5), 31 December 2026: every row this file carried was checked against origin, one tag at a time - whether origin
publishes the tag, the commit it points at, the merge the row names, and that merge's package.json - and 22 of them were false:
the tag is published, it points at the merge the row names, and the tree carries the tag's version. Their Releases were checked
the same way; the one that was missing, v551.3, was built after round 16982 read a merge subject that names its round with no
colon. Nothing is owed for these, so the rows are dropped: v543.8, v546.9, v549.0, v550.4, v551.3, v552.4, v555.8, v557.9, v560.2, v562.4, v563.6, v564.3, v566.2, v567.5, v568.5, v571.3, v573.3, v577.8, v578.7, v580.4, v582.4, v583.8. This file carries no row again.

| tag | version | merge | why | day |
| --- | --- | --- | --- | --- |
| v588.7 | 588.7.0 | 22a6f8d3 | the landing was given v588.8 and the merge carries 588.7.0, so the version it was given never reached the commit | 2026-12-31 | w14 | 16977 |
| v665.4.0 | 665.4.0 | 98663a49 | resolved 2027-01-02 (round 17743): duplicate version, not a tag - 665.4.0 is published as v665.4 by round 17326's merge, and this landing was given v666.8 while its merge carried 665.4.0, so the version it was given never reached the commit. A landing whose commit carries a version another merge published now stops before the merge. | 2027-01-01 | w4 | 17338 |
