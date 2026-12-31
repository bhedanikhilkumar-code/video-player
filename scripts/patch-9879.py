# Round 9879 (w15): the Video of the day card built its pool by calling cands() once per item, and cands() walks every
# favourite with a findIn over the history - so a big favourites list made the card's paint quadratic, at boot, whether
# or not the card was opened. 2,000 favourites: 27,460 ms to boot became 5,441 ms; the card's own paint 0 ms.
# Test: tests/round9879-the-daily-pick-does-not-walk-every-favourite.browser.cjs
BASEFILE_0 = "index.html e11b3bde59a1c514df54cc7072169084265c4b4d29c5c2988ee17e490f581161"
WHOLEFILE_0 = "index.html e11b3bde59a1c514df54cc7072169084265c4b4d29c5c2988ee17e490f581161 880ec0dad761fb24c5cbbf49570cc0bcc69f8670f32c66388788e17ea7b51565"
WHOLEFILE_1 = "tests/round9879-the-daily-pick-does-not-walk-every-favourite.browser.cjs absent 1c66e5e5c5f19ea373ece228829e2e5c7e7819afd3206125c98339a1368b4188"
WHOLEFILE_2 = "app-1.8af9e37d58.js 551cf46f6a6566e4d0ab6030d652f426ce3e0013642ffce7304f15940a4d8e51 absent"
WHOLEFILE_3 = "app-1.91a6f9290e.js absent 31fbc2b29579cc494e6c3092f43d19b07ac1a41dc786a3fa8180a1e0a80063a5"
# Removed lines, verbatim (plus the whole of app-1.8af9e37d58.js, replaced by app-1.91a6f9290e.js):
# var pool=c.filter(function(x,i){return i<(c.length-(c.length-cands().filter(function(y){var h=findIn(lib.hist,y.id);return !(h>=0&&lib.hist[h].done);}).length));});if(!pool.length)pool=c;

