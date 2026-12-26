#!/usr/bin/env python3
# 14491 (w11): the video of the day a person chose with "Another" survives the reload.
#
# The daily-pick card says "One pick a day from your Favourites and Watch later, the same all day." Its pick is
# (dayNum() + off) into the candidate pool, and "Another" moved `off` in memory only: measured on the base, pressing
# Another twice moved the card from "Pick four" to "Pick two", and a reload put "Pick four" back. The sentence promises the
# pick is the same all day, so the offset is kept for the day it was chosen on, in a store of its own, written through the
# answered writer so a refused write says so instead of pretending the swap was kept.
import glob, hashlib, os, subprocess, sys

DECL = 'if(!host)return;var off=0;'
DECL_NEW = ('if(!host)return;var off=0;\n'
            '  /* Round 14491 (w11): the pick is the day plus this offset, and the offset lived in memory only - so a person who\n'
            '     pressed Another got a different video back on the next visit, while the card says "the same all day". The offset\n'
            '     is kept for the day it was chosen on, in its own store, so the swap is the pick the rest of the day shows. */\n'
            '  try{var dpSaved14491=JSON.parse(localStorage.getItem("vp-dp.v1")||"null");\n'
            '    if(dpSaved14491&&dpSaved14491.d===dayNum()&&typeof dpSaved14491.o==="number"&&isFinite(dpSaved14491.o))\n'
            '      off=Math.max(0,Math.round(dpSaved14491.o));}catch(e){}')

ANOTHER = "if(pool.length>1)ab('Another',function(){off+=1;paint();});"
ANOTHER_NEW = ("if(pool.length>1)ab('Another',function(){off+=1;dpSave14491();paint();});")

SAVE = ('\n  function dpSave14491(){var v=JSON.stringify({d:dayNum(),o:off});\n'
        '    if(typeof vpSafeSet475==="function"){vpSafeSet475("vp-dp.v1",v);return;}\n'
        '    try{localStorage.setItem("vp-dp.v1",v);}catch(e){if(typeof storageWarn==="function")storageWarn();}}\n'
        '  window.__vpDpSave14491=dpSave14491;\n')

KEYS_OLD = 'var KEYS = ["vp-prefs.v1",'
KEYS_NEW = 'var KEYS = ["vp-prefs.v1", "vp-dp.v1",'

STORES_ANCHOR = '| `vp-errlog.v1` |'
STORES_ROW = ('| `vp-dp.v1` | device only | the day and the offset of the video-of-the-day pick this device is showing, '
              'measured against this device\'s clock - round 14491 |\n')


def main():
    html = open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    texts = {n: open(n, encoding='utf8').read() for n in bundles}
    changed = []

    card = [n for n in bundles if texts[n].count(DECL) == 1 and texts[n].count(ANOTHER) == 1]
    print('apply: the daily-pick card is in ' + str(card))
    if len(card) != 1:
        print('apply: REFUSED - expected the card anchors in exactly one bundle')
        return 3
    keys = [n for n in bundles if texts[n].count(KEYS_OLD) == 1]
    keys_inline = html.count(KEYS_OLD) == 1
    print('apply: the reset list is in ' + str(keys) + (' and in index.html' if keys_inline else ''))
    if len(keys) + (1 if keys_inline else 0) != 1:
        print('apply: REFUSED - expected the reset list in exactly one place')
        return 7

    if 'dpSave14491' in texts[card[0]]:
        print('apply: the card already keeps its offset')
    else:
        b = texts[card[0]].replace(DECL, DECL_NEW).replace(ANOTHER, ANOTHER_NEW)
        b = b.replace(DECL_NEW, DECL_NEW + SAVE, 1)
        open(card[0], 'w', encoding='utf8').write(b)
        changed.append(card[0])

    if keys_inline:
        if KEYS_NEW in html:
            print('apply: Reset to default already clears the days pick')
        else:
            open('index.html', 'w', encoding='utf8').write(html.replace(KEYS_OLD, KEYS_NEW))
            html = open('index.html', encoding='utf8').read()
            print("apply: Reset to default clears the day's pick (inline list)")
    elif KEYS_NEW in texts[keys[0]]:
        print('apply: Reset to default already clears the days pick')
    else:
        k = texts[keys[0]].replace(KEYS_OLD, KEYS_NEW)
        open(keys[0], 'w', encoding='utf8').write(k)
        changed.append(keys[0])
        print("apply: Reset to default clears the day's pick")

    stores = 'docs/store-classification.md'
    st = open(stores, encoding='utf8').read()
    if '`vp-dp.v1`' not in st:
        if st.count(STORES_ANCHOR) != 1:
            print('apply: REFUSED - the store table has no single vp-errlog.v1 row to insert beside')
            return 4
        st = st.replace(STORES_ANCHOR, STORES_ROW + STORES_ANCHOR)
        open(stores, 'w', encoding='utf8').write(st)
        print('apply: the store table carries vp-dp.v1')

    html = open('index.html', encoding='utf8').read()
    for path in changed:
        data = open(path, 'rb').read()
        num = path.split('.')[0].split('-')[1]
        newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
        if newname == path:
            continue
        os.rename(path, newname)
        html = open('index.html', encoding='utf8').read()
        if path not in html:
            print('apply: index.html does not name ' + path)
            return 5
        open('index.html', 'w', encoding='utf8').write(html.replace(path, newname))
        print('apply: relinked ' + path + ' -> ' + newname)
    for cmd in (['sh', 'scripts/check-bundles.sh', '--write'], ['sh', 'scripts/check-bundles.sh']):
        p = subprocess.run(cmd, capture_output=True, text=True)
        if p.returncode != 0:
            print('apply: ' + ' '.join(cmd) + ' failed: ' + (p.stdout + p.stderr).strip())
            return 6
    print('apply: the days pick keeps the one a person chose, and a reset clears it')
    return 0


if __name__ == '__main__':
    sys.exit(main())
