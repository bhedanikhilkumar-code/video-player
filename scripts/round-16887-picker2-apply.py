#!/usr/bin/env python3
# 16887 (w11): the remembered-timing guard gives its file a stable identity.
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16887'
path = 'tests/round6006-subtitle-timing-remembered.browser.cjs'
OLD = "const loadVideo=async()=>{await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);};"
NEW = ("// Round " + NUM + " (w11): the language picker (#lp360) is a real modal and it was still on screen in this guard, so the\n"
       "// sync chips did nothing; and setInputFiles builds a fresh File on every call, so the second load carried a new\n"
       "// last-modified and the app saw a different file - its identity is name + size + last-modified by design (round 6074).\n"
       "// The picker is dismissed the way a person dismisses it, and the file is built once with a fixed last-modified so both\n"
       "// loads are the same file.\n"
       "const fx" + NUM + "=require('./round799-sqrt-fixture.cjs')();\n"
       "const bytes" + NUM + "=[...fx" + NUM + ".buffer];\n"
       "const dismissPicker" + NUM + "=async()=>{await p.evaluate(()=>{const b=document.querySelector('#lp360 .lp360-pick[data-lg=\"en\"]');if(b&&b.getClientRects().length)b.click();});await p.waitForTimeout(400);};\n"
       "const loadVideo=async()=>{await dismissPicker" + NUM + "();await p.evaluate(({bytes,name,type})=>{const f=new File([new Uint8Array(bytes)],name,{type:type,lastModified:1700000000000});const dt=new DataTransfer();dt.items.add(f);const inp=document.getElementById('lpFile');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));},{bytes:bytes" + NUM + ",name:fx" + NUM + ".name,type:fx" + NUM + ".mimeType});await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);};")
b = io.open(path, encoding='utf8').read()
if ('fx' + NUM) in b:
    print('apply: the guard already gives its file a stable identity')
elif b.count(OLD) != 1:
    print('apply: REFUSED - the loadVideo line is in %d places' % b.count(OLD)); sys.exit(3)
else:
    io.open(path, 'w', encoding='utf8', newline='\n').write(b.replace(OLD, NEW))
    print('apply: the guard dismisses the picker and keeps one file identity')
sys.exit(0)
