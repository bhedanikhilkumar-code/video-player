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

| tag | version | merge | why | day |
| --- | --- | --- | --- | --- |
| v477.2 | 477.2.0 | 3aa9363a | the landing was given v477.3 and the merge carries 477.2.0, so the version it was given never reached the commit | 2026-12-30 | w15 | 16682 |
| v479.6 | 479.6.0 | 29f96968 | the landing was given v479.8 and the merge carries 479.6.0, so the version it was given never reached the commit | 2026-12-30 | w16 | 16681 |
| v481.9 | 481.9.0 | 9d0be2a9 | the landing was given v482.0 and the merge carries 481.9.0, so the version it was given never reached the commit | 2026-12-30 | w6 | 16684 |
| v484.4 | 484.4.0 | 9b914336 | the landing was given v484.5 and the merge carries 484.4.0, so the version it was given never reached the commit | 2026-12-30 | w2 | 16689 |
| v485.5 | 485.5.0 | ccaa5686 | the landing was given v485.7 and the merge carries 485.5.0, so the version it was given never reached the commit | 2026-12-30 | w15 | 16692 |
| v486.6 | 486.6.0 | aadb39c9 | the landing was given v486.8 and the merge carries 486.6.0, so the version it was given never reached the commit | 2026-12-30 | w31 | 16671 |
| v487.7 | 487.7.0 | fb6e523d | the landing was given v487.8 and the merge carries 487.7.0, so the version it was given never reached the commit | 2026-12-30 | w27 | 16697 |
| v489.4 | 489.4.0 | 247e5423 | the landing was given v489.5 and the merge carries 489.4.0, so the version it was given never reached the commit | 2026-12-30 | w2 | 16698 |
| v490.6 | 490.6.0 | 5fb930cf | the landing was given v490.7 and the merge carries 490.6.0, so the version it was given never reached the commit | 2026-12-30 | downloader | 16695 |
| v492.1 | 492.1.0 | 21104161 | the landing was given v492.2 and the merge carries 492.1.0, so the version it was given never reached the commit | 2026-12-30 | w11 | 16696 |
| v492.7 | 492.7.0 | bb41760e | the landing was given v492.8 and the merge carries 492.7.0, so the version it was given never reached the commit | 2026-12-30 | w27 | 16702 |
| v495.8 | 495.8.0 | fc961f10 | the landing was given v495.9 and the merge carries 495.8.0, so the version it was given never reached the commit | 2026-12-30 | w6 | 16710 |
| v496.8 | 496.8.0 | 2301bab1 | the landing was given v497.1 and the merge carries 496.8.0, so the version it was given never reached the commit | 2026-12-30 | w22 | 16713 |
| v498.8 | 498.8.0 | d4068641 | the landing was given v499.2 and the merge carries 498.8.0, so the version it was given never reached the commit | 2026-12-30 | w3-storage | 16711 |
| v500.4 | 500.4.0 | 0ae42e4d | the landing was given v500.6 and the merge carries 500.4.0, so the version it was given never reached the commit | 2026-12-30 | w14 | 16593 |
| v503.3 | 503.3.0 | b58354e2 | the landing was given v503.4 and the merge carries 503.3.0, so the version it was given never reached the commit | 2026-12-30 | w9-notes | 16706 |
| v504.2 | 504.2.0 | 0d263e53 | the landing was given v504.7 and the merge carries 504.2.0, so the version it was given never reached the commit | 2026-12-30 | downloader | 16717 |
| v505.3 | 505.3.0 | a029df66 | the landing was given v505.7 and the merge carries 505.3.0, so the version it was given never reached the commit | 2026-12-30 | w2 | 16718 |
| v507.1 | 507.1.0 | 1e989b86 | the landing was given v507.2 and the merge carries 507.1.0, so the version it was given never reached the commit | 2026-12-30 | downloader | 16721 |
| v508.2 | 508.2.0 | c3442fdc | the landing was given v508.3 and the merge carries 508.2.0, so the version it was given never reached the commit | 2026-12-30 | w6 | 16730 |
| v508.8 | 508.8.0 | 0943721a | the landing was given v509.2 and the merge carries 508.8.0, so the version it was given never reached the commit | 2026-12-30 | w11 | 16719 |
| v509.8 | 509.8.0 | 228726aa | the landing was given v509.9 and the merge carries 509.8.0, so the version it was given never reached the commit | 2026-12-30 | w3-storage | 16725 |
| v510.5 | 510.5.0 | 3c7345d6 | the landing was given v510.6 and the merge carries 510.5.0, so the version it was given never reached the commit | 2026-12-30 | downloader | 16732 |
| v511.1 | 511.1.0 | 45f85681 | the landing was given v511.2 and the merge carries 511.1.0, so the version it was given never reached the commit | 2026-12-30 | downloader | 16735 |
| v512.7 | 512.7.0 | b40b5652 | the landing was given v512.8 and the merge carries 512.7.0, so the version it was given never reached the commit | 2026-12-30 | w2 | 16733 |
| v514.0 | 514.0.0 | f0059162 | the landing was given v514.1 and the merge carries 514.0.0, so the version it was given never reached the commit | 2026-12-30 | w9-notes | 16740 |
| v515.0 | 515.0.0 | 9113f0a8 | the landing was given v515.1 and the merge carries 515.0.0, so the version it was given never reached the commit | 2026-12-30 | w14 | 16551 |
| v516.8 | 516.8.0 | e9341c22 | the landing was given v516.9 and the merge carries 516.8.0, so the version it was given never reached the commit | 2026-12-30 | w14 | 16751 |
| v520.8 | 520.8.0 | 735bb0dd | the landing was given v520.9 and the merge carries 520.8.0, so the version it was given never reached the commit | 2026-12-30 | w14 | 16756 |
| v525.8 | 525.8.0 | eabf1cbc | the landing was given v525.9 and the merge carries 525.8.0, so the version it was given never reached the commit | 2026-12-30 | w14 | 16760 |
