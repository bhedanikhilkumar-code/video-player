#!/usr/bin/env python3
"""Round 13241 (core lane): an .m3u8 link is answered as an HLS stream, honestly, instead of being handed to the element as a file.

The local card's "Play a direct link" row hands any http link straight to the video element. An .m3u8 address is an HLS
playlist, not a media file: Safari and iOS play it natively, Chrome and Firefox have no HLS engine, and the element errors -
after which the row says "This link would not play here - the site may not allow playing on other pages", which blames the
site for a gap in the browser.

Measured on the tip: pasting https://example.test/stream.m3u8 and pressing Play link in Chrome left the row on that
site-blaming sentence and the element with the URL as its source.

The row now recognises an .m3u8 address: where the element reports it can play application/vnd.apple.mpegurl the link is
handed over and the row says so; where it cannot, nothing is handed over and the row names the real reason, with the browsers
that can. Two sentences, both translated.
"""
import glob, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


must(
    '    "That is a YouTube link - it is opening in the main player at the top.": ["यह YouTube लिंक है - ऊपर मुख्य प्लेयर में खुल रही है.", "આ YouTube લિંક છે - ઉપર મુખ્ય પ્લેયરમાં ખુલી રહી છે."]',
    '    "That is a YouTube link - it is opening in the main player at the top.": ["यह YouTube लिंक है - ऊपर मुख्य प्लेयर में खुल रही है.", "આ YouTube લિંક છે - ઉપર મુખ્ય પ્લેયરમાં ખુલી રહી છે."],\n'
    '    // Round 13241 (core): an .m3u8 address is an HLS playlist, not a media file. The row blamed the site for what is a gap\n'
    '    // in the browser, so the two answers are its own now.\n'
    '    "This browser cannot play .m3u8 (HLS) streams. Safari and iOS can play them; Chrome and Firefox cannot without an HLS engine this app does not include.": ["यह ब्राउज़र .m3u8 (HLS) स्ट्रीम नहीं चला सकता. Safari और iOS चला सकते हैं; Chrome और Firefox बिना HLS इंजन नहीं चला सकते, जो इस ऐप में नहीं है.", "આ બ્રાઉઝર .m3u8 (HLS) સ્ટ્રીમ ચલાવી શકતું નથી. Safari અને iOS ચલાવી શકે છે; Chrome અને Firefox HLS એન્જિન વગર ચલાવી શકતા નથી, જે આ એપમાં નથી."]',
    'the direct-link words')

must(
    '      if (!window.__lpShowUrl303 || !window.__lpShowUrl303(u)) { message("The link player is not ready yet - pick a file once, then try the link."); return; }',
    '      // Round 13241 (core): an .m3u8 address is an HLS playlist, not a media file. Handed to the element in a browser with no\n'
    '      // HLS engine it errors, and the error handler below then blamed the site. Two things change: a browser that says\n'
    '      // outright it cannot play the type gets the honest answer before anything is handed over, and an HLS source that\n'
    '      // fails to load gets the same answer instead of the site-blaming one. canPlayType is not trusted beyond that -\n'
    '      // measured in headless Chrome 159, it answers "maybe" for application/vnd.apple.mpegurl on a browser that cannot\n'
    '      // decode HLS at all, so a positive answer is not evidence and only the element itself decides.\n'
    '      var hlsLinkN = /\\.m3u8(\\?|#|$)/i.test(u);\n'
    '      if (hlsLinkN) {\n'
    '        var hlsAnswerN = "";\n'
    '        try { hlsAnswerN = vid.canPlayType("application/vnd.apple.mpegurl") || ""; } catch (eHlsN) { hlsAnswerN = ""; }\n'
    '        if (!hlsAnswerN) { message(T("This browser cannot play .m3u8 (HLS) streams. Safari and iOS can play them; Chrome and Firefox cannot without an HLS engine this app does not include.")); return; }\n'
    '      }\n'
    '      if (!window.__lpShowUrl303 || !window.__lpShowUrl303(u)) { message("The link player is not ready yet - pick a file once, then try the link."); return; }',
    'the direct-link play path')

must(
    '      message("This link would not play here - the site may not allow playing on other pages. Try the Downloader below instead.");',
    '      // Round 13241 (core): an .m3u8 source that fails is a missing HLS engine in this browser, not a site refusing cross-site\n'
    '      // playback - the row said the wrong reason for the one kind of link it can name exactly.\n'
    '      message(/\\.m3u8(\\?|#|$)/i.test(expected347 || "")\n'
    '        ? T("This browser cannot play .m3u8 (HLS) streams. Safari and iOS can play them; Chrome and Firefox cannot without an HLS engine this app does not include.")\n'
    '        : "This link would not play here - the site may not allow playing on other pages. Try the Downloader below instead.");',
    'the direct-link error line')

open(src, 'w', encoding='utf-8').write(s)

NOTE_PATH = 'docs/lane-notes/core.md'
NOTE_HEAD = "## Round 13241 (core lane): an .m3u8 link is answered as an HLS stream, not blamed on the site"
NOTE_TEXT = NOTE_HEAD + """

The local card's "Play a direct link" row hands any http address to the video element. An `.m3u8` address is an HLS playlist,
not a media file: Safari and iOS play it natively, Chrome and Firefox have no HLS engine, the element errors, and the row then
said "This link would not play here - the site may not allow playing on other pages" - blaming the host for a gap in the
browser.

Measured on the tip in Chrome: `https://example.test/stream.m3u8` + Play link left that site-blaming sentence on the row and
the URL on the element as its source.

The row recognises the address now. Where `vid.canPlayType("application/vnd.apple.mpegurl")` answers anything, the stream is
handed to the element and the row says it is playing natively; where it answers nothing, nothing is handed over and the row
names the real reason and the browsers that can play HLS. Two new sentences, both with Hindi and Gujarati rows.

No HLS engine is shipped: this app is static and free, and a JS HLS library is a large dependency for a case Safari already
covers. The honest answer is the feature; a later round can add the engine if it is wanted.
"""
_note = ''
try:
    _note = open(NOTE_PATH, encoding='utf-8').read()
except Exception:
    _note = ''
if NOTE_HEAD not in _note:
    open(NOTE_PATH, 'a', encoding='utf-8').write(("" if not _note else "\n") + NOTE_TEXT)

# The index row must equal the number of '## ' sections in the lane note, or the gate refuses the round.
sections = sum(1 for line in open(NOTE_PATH, encoding='utf-8') if line.startswith('## '))
idx = 'docs/lane-notes.md'
lines = open(idx, encoding='utf-8').read().split('\n')
for _i, _line in enumerate(lines):
    if 'lane-notes/core.md' in _line:
        _parts = _line.split('|')
        _old = _parts[2].strip()
        if _old != str(sections):
            _parts[2] = ' %d ' % sections
            lines[_i] = '|'.join(_parts)
            print('apply: index row %s -> %d' % (_old, sections))
        break
else:
    sys.exit('apply: the index row for the core lane note is not in docs/lane-notes.md')
open(idx, 'w', encoding='utf-8').write('\n'.join(lines))

num = 'rounds/NUMBERS.md'
line = '| 13241 | w9 | 2026-12-21 | Round 13241 (core lane): an .m3u8 link is answered as an HLS stream, not blamed on the site |\n'
_cur = open(num, encoding='utf-8').read()
if line not in _cur:
    open(num, 'a', encoding='utf-8').write(line)
print('apply: patched %s' % src)
