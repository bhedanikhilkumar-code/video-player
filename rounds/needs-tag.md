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

| tag | version | merge | why | day |
| --- | --- | --- | --- | --- |
| v543.8 | 543.8.0 | f4d65749 | the landing was given v543.9 and the merge carries 543.8.0, so the version it was given never reached the commit | 2026-12-31 | downloader | 16848 |
| v546.9 | 546.9.0 | ce952282 | the landing was given v547.0 and the merge carries 546.9.0, so the version it was given never reached the commit | 2026-12-31 | w5 | 16868 |
| v549.0 | 549.0.0 | b5ad9993 | the landing was given v549.3 and the merge carries 549.0.0, so the version it was given never reached the commit | 2026-12-31 | w16 | 16757 |
| v550.4 | 550.4.0 | fe1d32a8 | the landing was given v550.5 and the merge carries 550.4.0, so the version it was given never reached the commit | 2026-12-31 | w5 | 16871 |
| v551.3 | 551.3.0 | 5c990815 | the landing was given v551.5 and the merge carries 551.3.0, so the version it was given never reached the commit | 2026-12-31 | w2 | 16874 |
| v552.4 | 552.4.0 | fc6367af | the landing was given v552.5 and the merge carries 552.4.0, so the version it was given never reached the commit | 2026-12-31 | downloader | 16865 |
| v555.8 | 555.8.0 | ad9a9b8b | the landing was given v556.0 and the merge carries 555.8.0, so the version it was given never reached the commit | 2026-12-31 | w27 | 16885 |
| v557.9 | 557.9.0 | 3ba4df6d | the landing was given v558.4 and the merge carries 557.9.0, so the version it was given never reached the commit | 2026-12-31 | w5 | 16897 |
| v560.2 | 560.2.0 | f68f5794 | the landing was given v560.3 and the merge carries 560.2.0, so the version it was given never reached the commit | 2026-12-31 | w16 | 16895 |
| v562.4 | 562.4.0 | 1b11842d | the landing was given v562.6 and the merge carries 562.4.0, so the version it was given never reached the commit | 2026-12-31 | w15 | 16902 |
| v563.6 | 563.6.0 | 3e6ac08c | the landing was given v563.7 and the merge carries 563.6.0, so the version it was given never reached the commit | 2026-12-31 | downloader | 16913 |
| v564.3 | 564.3.0 | 8f05823b | the landing was given v564.4 and the merge carries 564.3.0, so the version it was given never reached the commit | 2026-12-31 | w5 | 16907 |
| v566.2 | 566.2.0 | da5114be | the landing was given v566.3 and the merge carries 566.2.0, so the version it was given never reached the commit | 2026-12-31 | downloader | 16926 |
| v567.5 | 567.5.0 | 0bbbb071 | the landing was given v567.7 and the merge carries 567.5.0, so the version it was given never reached the commit | 2026-12-31 | w5 | 16922 |
| v568.5 | 568.5.0 | f40cae85 | the landing was given v568.6 and the merge carries 568.5.0, so the version it was given never reached the commit | 2026-12-31 | w5 | 16932 |
| v571.3 | 571.3.0 | fed32a13 | the landing was given v571.6 and the merge carries 571.3.0, so the version it was given never reached the commit | 2026-12-31 | downloader | 16949 |
| v573.3 | 573.3.0 | bc248628 | the landing was given v573.7 and the merge carries 573.3.0, so the version it was given never reached the commit | 2026-12-31 | w5 | 16950 |
| v577.8 | 577.8.0 | 9496b926 | the landing was given v577.9 and the merge carries 577.8.0, so the version it was given never reached the commit | 2026-12-31 | w5 | 16941 |
| v578.7 | 578.7.0 | 8f1f1db9 | the landing was given v578.8 and the merge carries 578.7.0, so the version it was given never reached the commit | 2026-12-31 | w16 | 16933 |
| v580.4 | 580.4.0 | f832f5fe | the landing was given v580.5 and the merge carries 580.4.0, so the version it was given never reached the commit | 2026-12-31 | w16 | 16968 |
| v582.4 | 582.4.0 | b67df8ca | the landing was given v582.8 and the merge carries 582.4.0, so the version it was given never reached the commit | 2026-12-31 | w5 | 16965 |
| v583.8 | 583.8.0 | f5b7f797 | the landing was given v584.3 and the merge carries 583.8.0, so the version it was given never reached the commit | 2026-12-31 | w6 | 16971 |
