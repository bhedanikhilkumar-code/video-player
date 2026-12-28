#!/usr/bin/env python3
# 15481 (w11): the privacy answer names the lyrics library the app actually calls.
import glob, hashlib, io, os, re, sys

NUM = sys.argv[1]
EN_OLD = "This app shows no ads of its own and has no trackers."
EN_ADD = " When you tap Auto lyrics, the video's title and channel go to the free LRCLIB lyrics library (lrclib.net)."
HI_OLD = "इस ऐप में अपने कोई विज्ञापन नहीं हैं और कोई ट्रैकर नहीं है."
HI_ADD = " जब आप ऑटो लिरिक्स दबाते हैं, वीडियो का शीर्षक और चैनल मुफ़्त LRCLIB लिरिक्स लाइब्रेरी (lrclib.net) को जाते हैं."
GU_OLD = "આ એપમાં પોતાની કોઈ જાહેરાત નથી અને કોઈ ટ્રેકર નથી."
GU_ADD = " જ્યારે તમે ઓટો લિરિક્સ દબાવો છો, ત્યારે વિડિયોનું શીર્ષક અને ચેનલ મફત LRCLIB લિરિક્સ લાઇબ્રેરી (lrclib.net) પર જાય છે."
MARK = 'free LRCLIB lyrics library'


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
    if not hit:
        hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(EN_OLD) == 1]
    print('apply: the privacy answer is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the privacy answer in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if MARK in b:
        print('apply: the answer already names the lyrics library')
    else:
        for what, needle in (('English sentence', EN_OLD), ('Hindi sentence', HI_OLD), ('Gujarati sentence', GU_OLD)):
            if b.count(needle) != 1:
                print('apply: REFUSED - the %s is in %d places' % (what, b.count(needle)))
                return 4
        b = b.replace(EN_OLD, EN_OLD + EN_ADD).replace(HI_OLD, HI_OLD + HI_ADD).replace(GU_OLD, GU_OLD + GU_ADD)
        io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    if html.count(EN_OLD) != 1:
        print('apply: REFUSED - the static answer carries the English sentence in %d places' % html.count(EN_OLD))
        return 5
    if MARK not in html:
        html = html.replace(EN_OLD, EN_OLD + EN_ADD)
        io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
        print('apply: the static answer names the lyrics library too')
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
            "\n## %s (w11): the privacy answer names the lyrics library the app actually calls.\n\n"
            "The FAQ's \"What is sent anywhere?\" answer listed four outbound paths - YouTube for the video, title and\n"
            "picture, SponsorBlock for chapters and sponsor skips, Return YouTube Dislike for like counts, and the\n"
            "download server for the link you ask it to fetch - and said the app has no ads and no trackers. It never\n"
            "mentioned lyrics, yet Auto lyrics fetches https://lrclib.net/api/search with the video's title and channel.\n"
            "A person reading the one answer that says what leaves their device was told an incomplete list.\n"
            "The sentence now names the lyrics lookup, in the English answer and both translated rows, and the static\n"
            "copy in index.html carries the same words.\n"
            "Red first: the rendered answer held 570 characters with no mention of a lyrics library, while the lyrics\n"
            "path sends the title and channel to lrclib.net. The guard reads the answer in all three languages.\n" % NUM)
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
