"""Round <N> (w31): nothing blames the format or playback while a picked file's bytes are still unread.

Measured on the tip (kit68 landed, 390x844) with junk.mp4 (40 KB of 0x03) stepped onto in a batch: for a moment three
surfaces said three different things about one file - the player line "This file could not be played. Try a format your
browser supports or choose Previous file or Next file.", the recovery card "This source or format is not supported
here.", the file-error line "This file could not be played. It may be damaged, or in a format this browser cannot
open." - and only then did the byte sniff answer "This file is not a video or audio file. Choose a media file or
Previous file or Next file." on all three. Instrumented timeline: the media element's error fires first (~600 ms after
the step) and writes the card and the file-error line; the pick path's sniff block starts in the same tick and answers
about 200 ms later.

The app cannot know yet, so it should not claim. Three changes, five anchors:
 app-3 (local player):
  1. a picked file whose sniff will run is marked unsniffed, and the pick path does not paint the could-not-play
     sentence before the sniff answers;
  2. the sniff records the source it has answered for, and - when the bytes really are media and the element refused
     them - says the could-not-play sentence then;
  3. the file-error line stands down for a source the sniff has not answered for, and remembers that the element
     errored;
  4. the play() rejection stands down for the same reason.
 app-1 (the recovery card): the raw media-error text does not replace the card's sentence for an unsniffed picked file.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'unsniffedSaysNothingTODAY'
NUM = os.environ.get('VP_ROUND_NUMBER') or os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round' + str(NUM) + '-nothing-blames-the-format-before-the-bytes-are-read.browser.cjs'
TEMPLATE = 'scripts/w31-sniff-line-guard.tpl.cjs'

A_ONE = '''    setFailMsg5553(empty5548?window.__vpEmptyFileLine8660():notMedia5548?window.__vpNotMediaLine8660():stopped5562?window.__vpStoppedFileLine8661():window.__vpCouldNotPlayFile8669());'''

N_ONE = '''    /* Round {N} (w31): a picked file whose first bytes have not been read yet is not a file this browser refused - but
       the pick path painted the could-not-play sentence at once, and the media element's own error put the raw
       "format not supported" text on the card beside it, for as long as the sniff took. The sentence waits for the
       sniff: it answers with the not-media line, or - when the bytes really are media and the element refused them -
       with the could-not-play line. unsniffedSaysNothingTODAY */
    var sniffRuns{N} = !!(f5548 && !empty5548 && !notMedia5548 && !stopped5562);
    if (sniffRuns{N}) {{ try {{ delete vid.dataset.sniffed5548; }} catch (eSniffReset{N}) {{}} }}
    if (!sniffRuns{N}) setFailMsg5553(empty5548?window.__vpEmptyFileLine8660():notMedia5548?window.__vpNotMediaLine8660():stopped5562?window.__vpStoppedFileLine8661():window.__vpCouldNotPlayFile8669());'''.replace('{N}', NUM)

A_TWO = '''          if (isMedia) return;'''

N_TWO = '''          if (isMedia) {{
            /* Round {N} (w31): the bytes are media and the element refused them - now, and only now, the could-not-play
               sentence is the honest one. unsniffedSaysNothingTODAY */
            try {{ vid.dataset.sniffed5548 = src5551; }} catch (eSniffMedia{N}) {{}}
            if (vid.dataset.sniffErr5548) {{ delete vid.dataset.sniffErr5548; setFailMsg5553(window.__vpCouldNotPlayFile8669()); showFileError3436(true); }}
            return;
          }}'''.replace('{N}', NUM)

A_THREE = '''          var notMediaMsg5779 = window.__vpNotMediaLine8660();
          setFailMsg5553(notMediaMsg5779);'''

N_THREE = '''          var notMediaMsg5779 = window.__vpNotMediaLine8660();
          setFailMsg5553(notMediaMsg5779);
          try {{ delete vid.dataset.sniffErr5548; vid.dataset.sniffed5548 = src5551; }} catch (eSniffNotMedia{N}) {{}}'''.replace('{N}', NUM)

A_FOUR = '''    var el = $("lpFileErr"); if (!el) return;'''

N_FOUR = '''    var el = $("lpFileErr"); if (!el) return;
    /* Round {N} (w31): while the picked file's bytes are unread this line is not the answer either - it says the file may
       be damaged or in a format this browser cannot open, next to a card saying the same thing in other words, before
       anything has looked at the bytes. The error is remembered and said once the sniff has answered.
       unsniffedSaysNothingTODAY */
    if (show && vid && /^blob:/i.test(vid.currentSrc || vid.getAttribute("src") || "") && vid.dataset.sniffed5548 !== (vid.currentSrc || vid.getAttribute("src") || "")) {{ vid.dataset.sniffErr5548 = "1"; return; }}'''.replace('{N}', NUM)

A_FIVE = '''      if(vid.dataset.refuse5548&&vid.dataset.refuse5548===source){{delete vid.dataset.refuse5548;return;}}'''

N_FIVE = '''      if(vid.dataset.refuse5548&&vid.dataset.refuse5548===source){{delete vid.dataset.refuse5548;return;}}
      /* Round {N} (w31): the same rejection wrote the generic sentence over a picked file whose bytes were still being
         read. The rejection is remembered and the sniff decides. unsniffedSaysNothingTODAY */
      if(/^blob:/i.test(source||"")&&vid.dataset.sniffed5548!==source){{vid.dataset.sniffErr5548="1";return;}}'''.replace('{N}', NUM)

A_SIX = '''      if (!text && v.error && !empty5575) text = v.error.code === 2 ?'''

N_SIX = '''      /* Round {N} (w31): the raw media-error text is not the answer while the picked file's bytes are unread - it called
         a junk file a format problem for 150-300 ms, next to a player line that said something else.
         unsniffedSaysNothingTODAY */
      var sniffUnread{N} = /^blob:/i.test(src || "") && v.dataset.sniffed5548 !== (v.currentSrc || v.getAttribute("src") || "");
      if (!text && v.error && !empty5575 && !sniffUnread{N}) text = v.error.code === 2 ?'''.replace('{N}', NUM)


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_one(html_now, pattern, label, anchors, manifest_lines):
    named = re.search(pattern, html_now)
    if not named:
        raise SystemExit('round ' + str(NUM) + ': index.html names no ' + label + ' bundle')
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round ' + str(NUM) + ': index.html names ' + old + ' but the tree does not carry it')
    s = read(old)
    if ALREADY_MARKER in s:
        print('round ' + str(NUM) + ': ' + old + ' already carries this round - nothing to do')
        return html_now, old, old, manifest_lines
    for alabel, a, r in anchors:
        if s.count(a) != 1:
            raise SystemExit('round ' + str(NUM) + ': ' + alabel + ' anchor appears ' + str(s.count(a)) + ' times')
        s = s.replace(a, r, 1)
    data = s.encode('utf-8')
    name = old.split('.')[0] + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    open(name, 'wb').write(data)
    os.remove(old)
    out = []
    for line in manifest_lines:
        parts = line.split()
        out.append((name + ' ' + name.split('.')[1]) if parts and parts[0] == old else line)
    return html_now.replace('src="' + old + '"', 'src="' + name + '"'), old, name, out


def patch_bundles():
    html_now = read('index.html')
    man = [l for l in read('scripts/bundles.manifest').splitlines() if l.strip()]
    olds = []
    html_now, old3, new3, man = patch_one(html_now, r'src="(app-3\.[a-f0-9]+\.js)"', 'app-3',
                                          [('the pick sentence', A_ONE, N_ONE), ('the sniff verdict', A_TWO, N_TWO),
                                           ('the not-media verdict', A_THREE, N_THREE), ('the file-error line', A_FOUR, N_FOUR),
                                           ('the play rejection', A_FIVE, N_FIVE)], man)
    olds.append((old3, new3))
    html_now, old1, new1, man = patch_one(html_now, r'src="(app-1\.[a-f0-9]+\.js)"', 'app-1', [('the card fallback', A_SIX, N_SIX)], man)
    olds.append((old1, new1))
    write('index.html', html_now)
    write('scripts/bundles.manifest', '\n'.join(man) + '\n')
    return olds


if __name__ == '__main__':
    if not re.match(r'^\d+$', str(NUM)):
        raise SystemExit('round ' + str(NUM) + ': set VP_ROUND_NUMBER to the claimed number')
    olds = patch_bundles()
    write(GUARD, read(TEMPLATE).replace('%NUM%', str(NUM)))
    for old, new in olds:
        print('round ' + str(NUM) + ': ' + old + ' -> ' + new)
    print('round ' + str(NUM) + ': guard ' + GUARD)
