# Versions a landing merged without a tag

A row here is a merge whose version nothing named: the landing could not publish its tag. The tag is
cut later from this file rather than reconstructed from reports.

A row is only a row if the tag is really absent. Check `git tag -l <tag>` (or `git ls-remote --tags origin`) before
writing one: land.py records a row from the HTTPError of its tag POST, and a 422 there means the reference already exists,
not that the tag is missing. Round 16116 (w19) cleared the fifteen rows this file carried, because every one of those tags is
on origin and every one has a GitHub Release - the check was a per-tag `GET /releases/tags/<tag>`, not one releases
listing: this repository has 786 releases, so a single `per_page=100` listing answers "missing" for anything old.

| tag | version | merge | why | day |
| --- | --- | --- | --- | --- |
| v206.9 | 206.9.0 | 735324fe | the tag could not be published (http 422) | 2026-12-29 | w4 | 16236 |
| v221.7 | 221.7.0 | 58823b3e | the tag v221.7 already points at f623539d, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v222.4 | 222.4.0 | 8682ba83 | the landing was given v222.5 and the merge carries 222.4.0, so the version it was given never reached the commit | 2026-12-29 | w3-storage | 16266 |
| v222.4 | 222.4.0 | 954fc182 | the tag v222.4 already points at 8682ba83, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v223.3 | 223.3.0 | 456f49eb | the landing was given v223.4 and the merge carries 223.3.0, so the version it was given never reached the commit | 2026-12-29 | w13 | 16269 |
| v223.3 | 223.3.0 | 36b41b19 | the tag v223.3 already points at 456f49eb, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v224.2 | 224.2.0 | f7fcb938 | the landing was given v224.3 and the merge carries 224.2.0, so the version it was given never reached the commit | 2026-12-29 | w5 | 16271 |
| v224.2 | 224.2.0 | 26392aa7 | the tag v224.2 already points at f7fcb938, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v225.1 | 225.1.0 | 453d9f08 | the landing was given v225.2 and the merge carries 225.1.0, so the version it was given never reached the commit | 2026-12-29 | w6 | 16275 |
| v225.1 | 225.1.0 | 2c955142 | the tag v225.1 already points at 453d9f08, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v226.1 | 226.1.0 | 4d20dd14 | the landing was given v226.2 and the merge carries 226.1.0, so the version it was given never reached the commit | 2026-12-29 | w9-notes | 16277 |
| v227.2 | 227.2.0 | 10dedd76 | the landing was given v227.3 and the merge carries 227.2.0, so the version it was given never reached the commit | 2026-12-29 | w3-storage | 16280 |
| v227.2 | 227.2.0 | c7437a84 | the tag v227.2 already points at 10dedd76, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v226.1 | 226.1.0 | 97c59f13 | the tag v226.1 already points at 4d20dd14, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v228.2 | 228.2.0 | 44f6260b | the landing was given v228.3 and the merge carries 228.2.0, so the version it was given never reached the commit | 2026-12-29 | w19 | 16281 |
| v228.2 | 228.2.0 | 968c426e | the tag v228.2 already points at 44f6260b, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v228.9 | 228.9.0 | e47ad3dc | the landing was given v229.0 and the merge carries 228.9.0, so the version it was given never reached the commit | 2026-12-29 | w4 | 16283 |
| v228.9 | 228.9.0 | 54fde444 | the tag v228.9 already points at e47ad3dc, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v229.9 | 229.9.0 | 7b953def | the landing was given v230.0 and the merge carries 229.9.0, so the version it was given never reached the commit | 2026-12-29 | w5 | 16278 |
| v229.9 | 229.9.0 | a9822b9f | the tag v229.9 already points at 7b953def, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v207.7 | 207.7.0 | 86e468fc | the tag v207.7 already points at cc78a9af, so this merge carries a version whose tag belongs to another merge | 2026-12-29 | w11 | 16233 |
| v230.6 | 230.6.0 | 79be63b6 | the tag v230.6 already points at a0abd629, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v231.3 | 231.3.0 | a1a41e0e | the landing was given v231.4 and the merge carries 231.3.0, so the version it was given never reached the commit | 2026-12-29 | w4 | 16286 |
| v231.3 | 231.3.0 | 444c6671 | the tag v231.3 already points at a1a41e0e, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v232.0 | 232.0.0 | 79a744b7 | the landing was given v232.1 and the merge carries 232.0.0, so the version it was given never reached the commit | 2026-12-29 | w2 | 16285 |
| v232.0 | 232.0.0 | 17d1f88f | the tag v232.0 already points at 79a744b7, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v232.8 | 232.8.0 | e95e4cf3 | the landing was given v232.9 and the merge carries 232.8.0, so the version it was given never reached the commit | 2026-12-29 | w2 | 16294 |
| v232.8 | 232.8.0 | 703c231c | the tag v232.8 already points at e95e4cf3, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v233.8 | 233.8.0 | 43dec86a | the landing was given v234.1 and the merge carries 233.8.0, so the version it was given never reached the commit | 2026-12-29 | w29 | 16202 |
| v233.8 | 233.8.0 | 14e00c49 | the tag v233.8 already points at 43dec86a, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v235.0 | 235.0.0 | 0f06f360 | the landing was given v235.1 and the merge carries 235.0.0, so the version it was given never reached the commit | 2026-12-29 | w16 | 16295 |
| v235.7 | 235.7.0 | a2efe772 | the landing was given v235.8 and the merge carries 235.7.0, so the version it was given never reached the commit | 2026-12-29 | w15 | 16302 |
| v236.3 | 236.3.0 | 67496a3e | the landing was given v236.4 and the merge carries 236.3.0, so the version it was given never reached the commit | 2026-12-29 | w27 | 16301 |
| v236.3 | 236.3.0 | 259ef823 | the tag v236.3 already points at 67496a3e, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v235.7 | 235.7.0 | 1d68794e | the tag v235.7 already points at a2efe772, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v235.0 | 235.0.0 | d81dd59a | the tag v235.0 already points at 0f06f360, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v237.6 | 237.6.0 | 7c49eff8 | the landing was given v237.7 and the merge carries 237.6.0, so the version it was given never reached the commit | 2026-12-29 | w5 | 16292 |
| v238.4 | 238.4.0 | 0f2cc77c | the landing was given v238.5 and the merge carries 238.4.0, so the version it was given never reached the commit | 2026-12-29 | w6 | 16238 |
| v238.4 | 238.4.0 | 54c1005b | the tag v238.4 already points at 0f2cc77c, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v237.6 | 237.6.0 | 6eff89b1 | the tag v237.6 already points at 7c49eff8, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v239.0 | 239.0.0 | 4bd77ec0 | the landing was given v239.1 and the merge carries 239.0.0, so the version it was given never reached the commit | 2026-12-29 | w2 | 16305 |
| v239.0 | 239.0.0 | f5c8ac42 | the tag v239.0 already points at 4bd77ec0, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v240.0 | 240.0.0 | 82a861a8 | the tag v240.0 already points at e5e71b16, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v249.0 | 249.0.0 | 2f526601 | the tag v249.0 already points at 755cc427, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v251.9 | 251.9.0 | 34246019 | the tag v251.9 already points at 855f4bcf, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v258.9 | 258.9.0 | 30635fe0 | the tag v258.9 already points at 847b0344, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v264.2 | 264.2.0 | 9af2aa38 | the tag v264.2 already points at 4602d50b, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v264.6 | 264.6.0 | 92258adc | the tag v264.6 already points at 5140dc43, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v265.1 | 265.1.0 | 8d20d84a | the tag v265.1 already points at bbc9aa87, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v266.3 | 266.3.0 | 9e2f1f18 | the tag v266.3 already points at 480a7985, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v267.2 | 267.2.0 | ba45c7b0 | the tag v267.2 already points at a7435ae8, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v268.2 | 268.2.0 | 68e8f8cf | the tag v268.2 already points at 3cd1bae9, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v271.7 | 271.7.0 | 5527e55b | the tag v271.7 already points at 3b2cfa38, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v272.5 | 272.5.0 | d8681875 | the tag v272.5 already points at 06ae93d6, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v272.6 | 272.6.0 | 72d9fac6 | the tag v272.6 already points at 493d3078, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v274.1 | 274.1.0 | c54a85a5 | the tag v274.1 already points at d59e97f0, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v275.6 | 275.6.0 | 3d907ab9 | the tag v275.6 already points at 882b2d6d, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v277.7 | 277.7.0 | 285256c4 | the tag v277.7 already points at be8f1884, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v278.3 | 278.3.0 | 45dc06f7 | the tag v278.3 already points at 44adca58, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v278.4 | 278.4.0 | 43a4358a | the tag v278.4 already points at 98ced757, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v282.5 | 282.5.0 | cae19047 | the tag v282.5 already points at e70c56e3, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v283.9 | 283.9.0 | d9e6d70f | the tag v283.9 already points at f7ea5215, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v285.0 | 285.0.0 | 4d9363c2 | the tag v285.0 already points at 27191a66, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v287.2 | 287.2.0 | e2c56beb | the tag v287.2 already points at 4da3dde0, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v288.9 | 288.9.0 | bb424022 | the tag v288.9 already points at d559bebc, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v290.9 | 290.9.0 | 9ff561b3 | the tag v290.9 already points at 968004ff, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v290.5 | 290.5.0 | 0f626a1f | the tag v290.5 already points at 99ec686f, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v293.4 | 293.4.0 | a2d6ed36 | the tag v293.4 already points at 4600df20, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v294.7 | 294.7.0 | 70997ea2 | the tag v294.7 already points at 337f9d78, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v296.7 | 296.7.0 | a6692097 | the tag v296.7 already points at bd5c122e, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v297.1 | 297.1.0 | 4ef53c7f | the tag v297.1 already points at 57c016c9, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v297.8 | 297.8.0 | 4b9a84c3 | the tag v297.8 already points at ce5f2571, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v307.2 | 307.2.0 | f0da39e9 | the tag v307.2 already points at f26c4cde, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v307.9 | 307.9.0 | a5e6bd39 | the tag v307.9 already points at 0f17f98a, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v308.9 | 308.9.0 | b991750f | the tag v308.9 already points at 352a541b, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v311.9 | 311.9.0 | e49048bf | the tag v311.9 already points at 7ba333e4, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v312.4 | 312.4.0 | 280f0144 | the tag v312.4 already points at ba41071d, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v314.2 | 314.2.0 | e7834993 | the tag v314.2 already points at 64ef8c34, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v318.2 | 318.2.0 | 4afa2abf | the tag could not be published (http 422) | 2026-12-29 | w11 | 16402 |
| v318.2 | 318.2.0 | 80b371c1 | the tag v318.2 already points at 4afa2abf, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v319.3 | 319.3.0 | 140c9b1f | the tag v319.3 already points at 95f13d60, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v320.1 | 320.1.0 | e2c85ef0 | the tag v320.1 already points at e4fb9642, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v322.7 | 322.7.0 | 47b92ac9 | the tag v322.7 already points at 1d49883e, so this merge carries a version whose tag belongs to another merge | 2026-12-29 |  |  |
| v361.6 | 361.6.0 | 6c79c1c3 | the tag could not be published (http 422) | 2026-12-30 |  |  |
| v377.5 | 377.5.0 | 993ce20b | the tag could not be published (http 422) | 2026-12-30 | w14 | 16494 |
| v378.1 | 378.1.0 | 9c55320e | the tag could not be published (http 422) | 2026-12-30 |  |  |
| v414.9 | 414.9.0 | 0856da63 | the landing was given v415.0 and the merge carries 414.9.0, so the version it was given never reached the commit | 2026-12-30 | w14 | 16519 |
| v416.6 | 416.6.0 | 7aa24165 | the landing was given v417.0 and the merge carries 416.6.0, so the version it was given never reached the commit | 2026-12-30 | w6 | 16550 |
| v418.5 | 418.5.0 | 1b6b1e20 | the landing was given v419.9 and the merge carries 418.5.0, so the version it was given never reached the commit | 2026-12-30 | w29 | 16560 |
| v420.5 | 420.5.0 | 9bac82f1 | the tag could not be published (http 404) | 2026-12-30 | w5 | 16545 |
| v423.9 | 423.9.0 | 209ec84a | the landing was given v424.0 and the merge carries 423.9.0, so the version it was given never reached the commit | 2026-12-30 | w2 | 16529 |
| v424.7 | 424.7.0 | f2a332be | the landing was given v424.8 and the merge carries 424.7.0, so the version it was given never reached the commit | 2026-12-30 | w3-storage | 16563 |
| v425.4 | 425.4.0 | e4c70374 | the landing was given v425.6 and the merge carries 425.4.0, so the version it was given never reached the commit | 2026-12-30 | w2 | 16562 |
| v428.9 | 428.9.0 | c24dbff3 | the landing was given v429.0 and the merge carries 428.9.0, so the version it was given never reached the commit | 2026-12-30 | w31 | 16568 |
| v430.1 | 430.1.0 | 92e69617 | the landing was given v430.2 and the merge carries 430.1.0, so the version it was given never reached the commit | 2026-12-30 | w2 | 16539 |
| v431.2 | 431.2.0 | ff8f93b8 | the landing was given v431.3 and the merge carries 431.2.0, so the version it was given never reached the commit | 2026-12-30 | downloader | 16572 |
| v433.8 | 433.8.0 | a0f44ddf | the landing was given v434.1 and the merge carries 433.8.0, so the version it was given never reached the commit | 2026-12-30 | w2 | 16576 |
| v437.3 | 437.3.0 | 2ffef23a | the landing was given v437.4 and the merge carries 437.3.0, so the version it was given never reached the commit | 2026-12-30 | w2 | 16580 |
| v438.4 | 438.4.0 | b8bf2f90 | the landing was given v438.5 and the merge carries 438.4.0, so the version it was given never reached the commit | 2026-12-30 | w6 | 16590 |
| v439.4 | 439.4.0 | 0268cdac | the landing was given v439.5 and the merge carries 439.4.0, so the version it was given never reached the commit | 2026-12-30 | w16 | 16579 |
| v441.1 | 441.1.0 | ae31dca7 | the landing was given v441.3 and the merge carries 441.1.0, so the version it was given never reached the commit | 2026-12-30 | downloader | 16573 |
| v441.6 | 441.6.0 | 8de2dbe3 | the landing was given v441.7 and the merge carries 441.6.0, so the version it was given never reached the commit | 2026-12-30 | w6 | 16610 |
| v442.7 | 442.7.0 | 3af98a63 | the landing was given v442.8 and the merge carries 442.7.0, so the version it was given never reached the commit | 2026-12-30 | downloader | 16595 |
| v445.5 | 445.5.0 | c10b0968 | the landing was given v445.6 and the merge carries 445.5.0, so the version it was given never reached the commit | 2026-12-30 | w9-notes | 16616 |
| v448.8 | 448.8.0 | a974ab4d | the landing was given v448.9 and the merge carries 448.8.0, so the version it was given never reached the commit | 2026-12-30 | w9-notes | 16620 |
| v450.0 | 450.0.0 | e552fc72 | the landing was given v450.1 and the merge carries 450.0.0, so the version it was given never reached the commit | 2026-12-30 | w16 | 16621 |
| v453.2 | 453.2.0 | a49ae20f | the landing was given v453.5 and the merge carries 453.2.0, so the version it was given never reached the commit | 2026-12-30 | w31 | 16624 |
| v453.2 | 453.2.0 | 138b88b6 | the landing was given v455.6 and the merge carries 453.2.0, so the version it was given never reached the commit | 2026-12-30 | w2 | 16626 |
| v460.3 | 460.3.0 | d5332b33 | the landing was given v460.6 and the merge carries 460.3.0, so the version it was given never reached the commit | 2026-12-30 | w27 | 16628 |
| v461.4 | 461.4.0 | 7e77ab56 | the landing was given v461.8 and the merge carries 461.4.0, so the version it was given never reached the commit | 2026-12-30 | w6 | 16640 |
| v462.1 | 462.1.0 | 409de109 | the landing was given v462.2 and the merge carries 462.1.0, so the version it was given never reached the commit | 2026-12-30 | w2 | 16631 |
| v465.9 | 465.9.0 | 2381a904 | the landing was given v466.0 and the merge carries 465.9.0, so the version it was given never reached the commit | 2026-12-30 | w8-16583-keyshortcut-pass | 16583 |
| v466.9 | 466.9.0 | 9dd656af | the landing was given v467.0 and the merge carries 466.9.0, so the version it was given never reached the commit | 2026-12-30 | w3-storage | 16648 |
| v468.8 | 468.8.0 | 0cca971e | the landing was given v468.9 and the merge carries 468.8.0, so the version it was given never reached the commit | 2026-12-30 | downloader | 16612 |
| v469.7 | 469.7.0 | f6e7cfac | the landing was given v469.8 and the merge carries 469.7.0, so the version it was given never reached the commit | 2026-12-30 | w6 | 16670 |
| v471.1 | 471.1.0 | 47d846f6 | the landing was given v471.3 and the merge carries 471.1.0, so the version it was given never reached the commit | 2026-12-30 | downloader | 16642 |
| v471.9 | 471.9.0 | 73078985 | the landing was given v472.0 and the merge carries 471.9.0, so the version it was given never reached the commit | 2026-12-30 | w11/round-16651-fresh | 16651 |
