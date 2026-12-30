#!/usr/bin/env python3
# 15205 (w11): the activity log's empty line stops claiming nothing was ever logged while a chip is hiding entries.
#
# The Activity log card paints "Nothing logged yet - changes to your queue, Watch later and Favourites show up here."
# whenever no row is on screen, without asking whether the log has entries at all. Press the Queue chip on a log that
# holds three favourites changes and the card tells the person nothing has ever been logged - a claim about the whole
# log, made over a filter that only hid rows. The bin (14687) and the dust card (14686) already say the filtered thing;
# this is the same sentence one card over. The count in it is the log's own length, so it cannot drift from the store.
import glob, hashlib, io, os, re, sys

NUM = sys.argv[1]
OLD = '$("alEmpty").hidden = shown > 0; $("alEmpty").textContent = T("Nothing logged yet - changes to your queue, Watch later and Favourites show up here.");'
NEW = ('$("alEmpty").hidden = shown > 0; $("alEmpty").textContent = (filt !== "all" && log.length) ? '
       'T("Nothing logged for {list} yet - the other lists have {n} entries.").replace("{list}", T(NAMES[filt])).replace("{n}", String(log.length)) : '
       'T("Nothing logged yet - changes to your queue, Watch later and Favourites show up here.");')
TR_OLD = 'card = mkCard("activityCard"'
TR_NEW = ('Object.assign(TR_MSG, {\n'
          '  "Nothing logged for {list} yet - the other lists have {n} entries.": ["{list} के लिए अभी कुछ दर्ज नहीं - बाकी सूचियों में {n} प्रविष्टियाँ हैं.", "{list} માટે હજી કંઈ નોંધાયું નથી - બાકીની યાદીઓમાં {n} એન્ટ્રીઓ છે."]\n'
          '});\n    card = mkCard("activityCard"')
MARK = 'Nothing logged for {list} yet'


def main():
    html = io.open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = [n for n in bundles if MARK in io.open(n, encoding='utf8').read()]
    if not hit:
        hit = [n for n in bundles if io.open(n, encoding='utf8').read().count(OLD) == 1]
    print('apply: the activity log is in ' + str(hit))
    if len(hit) != 1:
        print('apply: REFUSED - expected the activity log in exactly one bundle')
        return 3
    path = hit[0]
    b = io.open(path, encoding='utf8').read()
    if MARK in b:
        print('apply: the activity log already names the filtered case')
    else:
        if b.count(OLD) != 1:
            print('apply: REFUSED - the empty line is in %d places' % b.count(OLD))
            return 4
        if b.count(TR_OLD) != 1:
            print('apply: REFUSED - the activity card build is in %d places' % b.count(TR_OLD))
            return 5
        b = b.replace(OLD, NEW).replace(TR_OLD, TR_NEW)
        io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    data = open(path, 'rb').read()
    num = path.split('.')[0].split('-')[1]
    newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != path:
        os.rename(path, newname)
        html = html.replace(path, newname)
        io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
        # The manifest names every bundle and its hash, so a renamed bundle is a manifest change too. This
        # script authors that line, otherwise the gate refuses the removal as unauthored.
        mf = 'scripts/bundles.manifest'
        try:
            m = io.open(mf, encoding='utf8').read()
            oldline = path + ' ' + path.split('.')[2]
            newline = newname + ' ' + newname.split('.')[2]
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
            "\n## 15205 (w11): the activity log's empty line stops claiming nothing was ever logged while a chip is hiding entries.\n\n"
            "The Activity log card paints \"Nothing logged yet - changes to your queue, Watch later and Favourites show up here.\"\n"
            "whenever no row is on screen, without asking whether the log has entries. Press the Queue chip on a log that holds\n"
            "three favourites changes and the card tells the person nothing has ever been logged - a claim about the whole log,\n"
            "made over a filter that only hid rows. The bin (14687) and the dust card (14686) already say the filtered thing;\n"
            "this is the same sentence one card over. The line now names the chip and how many entries the other lists hold,\n"
            "with the count read from the log's own length so it cannot drift from the store.\n"
            "Red first: the guard seeds three favourites changes, presses the Queue chip and finds the whole-log sentence over\n"
            "zero rows; it also holds the other side - a log with only queue changes under the Queue chip still shows its row,\n"
            "and the Favourites chip there names itself and the one entry the other list holds.\n")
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
