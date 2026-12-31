#!/usr/bin/env python3
# 16792 (w11): the subshift save guard reads its download.
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16792'
path = 'tests/round5531-subshift-negative-cues.browser.cjs'
OLD = " const wait=p.waitForEvent('download');await p.locator('#lpSubSaveBtn').click();const d=await wait,text=fs.readFileSync(await d.path(),'utf8');\n"
NEW = (" const wait=p.waitForEvent('download');await p.locator('#lpSubSaveBtn').click();const d=await wait;\n"
       " // Round " + NUM + " (w11): this guard read the saved file through d.path(), and against this box's browser that throws\n"
       " // \"Path is not available when connecting remotely. Use saveAs() to save a local copy.\" - so the guard went red on\n"
       " // every tree before it checked a single cue. The download is saved to a local path first, which is what a remote\n"
       " // connection supports, and the assertions below are unchanged.\n"
       " const saved" + NUM + "='/tmp/r5531-'+Date.now()+'.vtt';await d.saveAs(saved" + NUM + ");const text=fs.readFileSync(saved" + NUM + ",'utf8');\n")
b = io.open(path, encoding='utf8').read()
if ('saved' + NUM) in b:
    print('apply: the guard already saves its download')
elif OLD not in b:
    print('apply: REFUSED - the download line is not in the guard as expected')
    sys.exit(3)
else:
    io.open(path, 'w', encoding='utf8', newline='\n').write(b.replace(OLD, NEW))
    print('apply: the guard saves its download to a local path')
sys.exit(0)
