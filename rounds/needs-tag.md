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

| tag | version | merge | why | day |
| --- | --- | --- | --- | --- |
| v528.7 | 528.7.0 | c6ff7302 | the landing was given v528.9 and the merge carries 528.7.0, so the version it was given never reached the commit | 2026-12-30 | w5 | 16778 |
| v536.8 | 536.8.0 | 727a766c | the landing was given v536.9 and the merge carries 536.8.0, so the version it was given never reached the commit | 2026-12-30 | w19 | 16780 |
| v537.6 | 537.6.0 | 89d49acc | the landing was given v537.7 and the merge carries 537.6.0, so the version it was given never reached the commit | 2026-12-30 | w9-notes | 16772 |
| v538.7 | 538.7.0 | a80be431 | the landing was given v539.0 and the merge carries 538.7.0, so the version it was given never reached the commit | 2026-12-30 | w6 | 16820 |
| v539.9 | 539.9.0 | b2e94b6b | the landing was given v540.0 and the merge carries 539.9.0, so the version it was given never reached the commit | 2026-12-30 | w3-storage | 16813 |
| v541.5 | 541.5.0 | 2c08341d | the landing was given v541.6 and the merge carries 541.5.0, so the version it was given never reached the commit | 2026-12-30 | w6 | 16830 |
| v543.0 | 543.0.0 | b7a3bf09 | the landing was given v543.1 and the merge carries 543.0.0, so the version it was given never reached the commit | 2026-12-31 | w3-storage | 16831 |
