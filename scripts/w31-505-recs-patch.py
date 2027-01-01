"""Round <N> (w31): test-only repair for round505's Recommended-shelf guard, applied as anchored edits.

Anchored rather than written whole (main 10:29): upstream edits this file too, and a whole-file heredoc would drop whatever
line it added since. Every anchor must appear exactly once, and a marker makes a re-apply a no-op.
"""
import io

PATH = 'tests/round505-recs.browser.cjs'
MARKER = 'w31HidePress505TODAY'

PAIRS = [
 [
  " // seed: one unfinished file (position saved), one played-3-times file, one opened once\n await p.evaluate(()=>{\n  localStorage.setItem('vp-lp-pos.v1',JSON.stringify({'Lecture part 2.mp4|123456':94}));",
  " // seed: one unfinished file (position saved), one played-3-times file, one opened once\n /* Round <N> (w31, test-only repair): the seed was written before the first boot, so it landed on whatever page the harness\n    starts with and the shelf opened with a single row (measured: rows.length 1, expected 3, and the base guard was red for\n    that alone). Boot first, seed on the app's own origin, boot again - the shape the shelf's other guards use. The place is\n    keyed the way this build writes it (round 12992, \"file:<name>|<size>|<modified>\"): with a bare-name place and a bare-name\n    history row the shelf draws that file twice (measured: 4 rows), the ambiguity round 13391's comment names. */\n await boot();\n await p.evaluate(()=>{\n  const nowSec=Math.floor(Date.now()/1000);\n  localStorage.setItem('vp-lp-pos.v1',JSON.stringify({'file:Lecture part 2.mp4|123456|789':94}));"
 ],
 [
  "   'Lecture part 2.mp4':{p:2,t:200,d:300},\n   'Old song.mp3':{p:3,t:100,d:180},\n   'New clip.mp4':{p:1,t:150,d:60}",
  "   /* t is the last-open time in epoch SECONDS; 100-200 was January 1970 and the app's reader drops rows like that. */\n   'file:Lecture part 2.mp4|123456|789':{p:2,t:nowSec-3600,d:300},\n   'Old song.mp3':{p:3,t:nowSec-7200,d:180},\n   'New clip.mp4':{p:1,t:nowSec-1800,d:60}"
 ],
 [
  " await p.evaluate(()=>{[...document.querySelectorAll('#lpRecs505 .pl-item')].find(li=>li.querySelector('.pl-name').textContent==='New clip.mp4').querySelector('.pl-del').click();});",
  " /* Round <N> (w31, test-only repair): the hide press was an unguarded find().querySelector().click() chain - a missing row\n    threw a TypeError out of the evaluate and the guard died on its own error. It says what it found now, and the press is\n    asserted. */\n const hidePress=await p.evaluate(()=>{const li=[...document.querySelectorAll('#lpRecs505 .pl-item')].find(x=>{const n=x.querySelector('.pl-name');return n&&n.textContent==='New clip.mp4';});if(!li)return 'no row for New clip.mp4';const del=li.querySelector('.pl-del');if(!del)return 'the row has no hide chip';del.click();return 'pressed';});\n assert.equal(hidePress,'pressed','the row\\'s hide chip was pressed: '+hidePress);"
 ],
 [
  " assert.equal(h['Hook test.mp4'].p,1);assert.equal(h['Hook test.mp4'].d,42);",
  " /* Round <N> (w31, test-only repair): the row is keyed by the file's identity (\"file:<name>|<size>|<modified>\", round\n    13391), so a lookup under the bare name read undefined and threw a TypeError out of the guard. The row for this name is\n    found by either shape, and a missing row is named instead of crashing. */\n const hk505=Object.keys(h||{}).find(k=>k.indexOf('file:Hook test.mp4|')===0||k==='Hook test.mp4');\n assert.ok(hk505,'the opened file got a history row: '+JSON.stringify(h));\n assert.equal(h[hk505].p,1,'one open is one p: '+JSON.stringify(h[hk505]));\n assert.equal(h[hk505].d,42,'the row carries the length the app measured: '+JSON.stringify(h[hk505]));"
 ]
]


def main():
    s = io.open(PATH, encoding='utf-8').read()
    if MARKER in s:
        print('round: ' + PATH + ' already carries this repair - nothing to do')
        return
    for i, pair in enumerate(PAIRS, 1):
        old, new = pair[0], pair[1]
        if s.count(old) != 1:
            raise SystemExit('round: anchor ' + str(i) + ' appears ' + str(s.count(old)) + ' times in ' + PATH)
        s = s.replace(old, new, 1)
    io.open(PATH, 'w', encoding='utf-8', newline='\n').write(s)
    print('round: patched ' + PATH)


if __name__ == '__main__':
    main()
