#!/usr/bin/env python3
# 15495 (w11): the Skip parts card says skip parts are for YouTube videos when a local file is open.
import glob, hashlib, io, os, re, sys

NUM = sys.argv[1]
ANCHOR = 'card.querySelector(".r239-desc").textContent = T("Mark parts of this video to skip - an ad read, a recap, a slow stretch. They are skipped by themselves every time it plays.");'
INSERT = (ANCHOR + '\n'
          '      /* Round ' + NUM + ' (w11): with a file from this device open the card offered to mark parts on it - the list said\n'
          '         "No skip parts for this video yet." and the description promised the parts would be skipped every time it plays -\n'
          '         while the chip refused with "Play a YouTube video first, then mark a part to skip." One card, two answers. A\n'
          '         file cannot hold skip parts (they live on the video id), so the card says that once and stops offering. */\n'
          '      if (!curId) {\n'
          '        $("spStart").hidden = true; $("spStart").textContent = T("Start skip here"); $("spCancel").hidden = true;\n'
          '        var ul0 = $("spList"); ul0.textContent = "";\n'
          '        var p0 = document.createElement("li"); p0.className = "hint";\n'
          '        p0.textContent = T("Skip parts are for YouTube videos - this file cannot have any.");\n'
          '        ul0.appendChild(p0);\n'
          '        $("spMsg").textContent = ""; $("spTotal").textContent = "";\n'
          '        return;\n'
          '      }\n'
          '      $("spStart").hidden = false;')
TR_ANCHOR = '(function () {\n    var card = mkCard("skipPartsCard"'
TR_NEW = ('Object.assign(TR_MSG, {\n'
          '  "Skip parts are for YouTube videos - this file cannot have any.": ["हिस्से छोड़ना YouTube वीडियो के लिए है - इस फ़ाइल में कोई हिस्सा नहीं छूट सकता.", "ભાગ છોડવા YouTube વિડિયો માટે છે - આ ફાઇલમાં કોઈ ભાગ છૂટી શકતો નથી."]\n'
          '});\n  ' + TR_ANCHOR)
MARK = 'Skip parts are for YouTube videos'


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
    if not hit:
        hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(ANCHOR) == 1]
    print('apply: the skip-parts card is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the skip-parts card in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if MARK in b:
        print('apply: the card already says skip parts are for YouTube videos')
    else:
        if b.count(ANCHOR) != 1 or b.count(TR_ANCHOR) != 1:
            print('apply: REFUSED - anchors found %d and %d times' % (b.count(ANCHOR), b.count(TR_ANCHOR)))
            return 4
        b = b.replace(ANCHOR, INSERT).replace(TR_ANCHOR, TR_NEW)
        io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    data = open(path, 'rb').read()
    num = path.split('.')[0].split('-')[1]
    newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != path:
        os.rename(path, newname)
        html = io.open('index.html', encoding='utf8').read().replace(path, newname)
        io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
        mf = 'scripts/bundles.manifest'
        try:
            m = io.open(mf, encoding='utf8').read()
            oldline = path + ' ' + path.split('.')[1]
            newline = newname + ' ' + newname.split('.')[1]
            if oldline in m:
                m = m.replace(oldline, newline)
            else:
                m = '\n'.join([l for l in m.split('\n') if not l.startswith(path + ' ')])
                m = newline + '\n' + m if m.strip() else newline + '\n'
            io.open(mf, 'w', encoding='utf8', newline='\n').write(m)
            print('apply: manifest names ' + newname)
        except IOError:
            print('apply: no manifest to update')
        print('apply: bundle renamed to ' + newname)
    else:
        print('apply: bundle name unchanged')
    ln = 'docs/lane-notes/w11.md'
    try:
        cur = io.open(ln, encoding='utf8').read()
    except IOError:
        cur = ''
    if 'Round %s' % NUM not in cur:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(
            "\n## %s (w11): the Skip parts card says skip parts are for YouTube videos when a local file is open.\n\n"
            "With a file from this device open, the card's list said \"No skip parts for this video yet.\" and its description\n"
            "promised the parts would be skipped every time it plays, while the Start chip refused with \"Play a YouTube\n"
            "video first, then mark a part to skip.\" One card, two answers about the same video. Skip parts live on the\n"
            "video id, so a file cannot hold any: the card now says that once, hides the chip and the total, and leaves the\n"
            "YouTube path exactly as it was.\n"
            "Red first: a real clip loaded through the file picker, the list read \"No skip parts for this video yet.\" and the\n"
            "chip was there and refused. The guard holds both halves - the sentence and the hidden chip.\n" % NUM)
        print('apply: lane note written')
    md = 'docs/lane-notes.md'
    try:
        row = io.open(md, encoding='utf8').read()
        total = len(re.findall(r'^## ', io.open(ln, encoding='utf8').read(), re.M))
        new_row, n = re.subn(r'(\| \[w11\.md\]\(lane-notes/w11\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(total) + m.group(2), row, count=1)
        if n == 1 and new_row != row:
            io.open(md, 'w', encoding='utf8', newline='\n').write(new_row)
            print('apply: lane-notes.md row set to %d sections' % total)
        else:
            print('apply: lane-notes.md row already at %d sections' % total)
    except IOError:
        print('apply: no docs/lane-notes.md to update')
    print('apply: done')
    return 0


if __name__ == '__main__':
    sys.exit(main())
