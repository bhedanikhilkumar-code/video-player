# Round 8786 (w6): the two Watch later empty sentences now say their own list.
# The Watch later list said "Nothing saved for later yet. Load a video and tap Watch later." while the "Watch by dates"
# card in the same library said "Nothing parked in Watch later yet." for the same empty store - one list described two
# ways. The dates card now speaks about dates: "No dates to watch by yet - Watch later is empty.", with hi and gu
# written for this round. The list sentence is unchanged, because it was already true of the list.
# Test: tests/round8786-the-two-watch-later-empty-sentences-say-their-own-list.browser.cjs
WHOLEFILE_0 = "app-1.c6a6457d64.js b16762a87fe2961b25820bf1997053097fe078f722e57e458628cfc15a2ab283 35d8df6d8942a526219a5ddf8e4d7bba777a7f6a74d35ae6c35e7e42daf53108"
BASEFILE_0 = "app-1.c6a6457d64.js b16762a87fe2961b25820bf1997053097fe078f722e57e458628cfc15a2ab283"
# Removed lines, verbatim:
#       "Nothing parked in Watch later yet.": ["बाद में देखें में अभी कुछ नहीं रखा.", "પછી જુઓમાં હજી કંઈ નથી."],
#       if(!items.length){var p=document.createElement('p');p.className='hint';p.textContent=T('Nothing parked in Watch later yet.');L.appendChild(p);return;}
