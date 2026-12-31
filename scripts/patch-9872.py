# Round 9872 (w15): the library search's headline counted rows, and Continue watching is a second view of videos
# that are also in Recently watched - ten saved videos with six unfinished read "Showing 16 of 16". The headline
# counts distinct videos now; the per-list parts keep their own true row counts.
# Test: tests/round9872-the-headline-counts-videos-not-rows.browser.cjs
BASEFILE_0 = "index.html a0c5a42cbcd903214a58ea2fffa2585173a55f3c547e4b6a4f04d712d0ee3868"
WHOLEFILE_0 = "index.html a0c5a42cbcd903214a58ea2fffa2585173a55f3c547e4b6a4f04d712d0ee3868 bcd2914f90445c6b5014ce39df5aad3c9b13e8ce6bac900f05158af96c85a7db"
BASEFILE_1 = "app-1.5112cd6f3f.js 47ce8e8b22b8c72637ed570b4d2ba6b781fb57d6d8a4b435f4c5b96d8ef5976c"
WHOLEFILE_1 = "app-1.5112cd6f3f.js 47ce8e8b22b8c72637ed570b4d2ba6b781fb57d6d8a4b435f4c5b96d8ef5976c absent"
WHOLEFILE_2 = "app-1.b32b9e6e75.js absent d75ce3f962d575d83be4244cce24f05ec0474d4ca2ea0d97fcab5f7fa85a012f"
WHOLEFILE_3 = "tests/round9872-the-headline-counts-videos-not-rows.browser.cjs absent 8ba1440f23f4622a5833bb68978608a68a885b6d8d025a720b6c63a10790d076"
# The removal is the whole of app-1.5112cd6f3f.js, replaced by app-1.b32b9e6e75.js and the index.html line:
# <script src="app-1.5112cd6f3f.js"></script>

