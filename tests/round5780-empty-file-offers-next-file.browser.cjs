const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5780: an empty file says "This file is empty (0 bytes). Choose another file." even when a
// good file is queued behind it and Next file is enabled. Round 5779 fixed the same over-promise
// for the not-media message and round 5574 for the decode failure; the empty-file line was left.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-empty5780-'));
const good=path.join(dir,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',good]);
const empty=path.join(dir,'empty.mp4'); fs.writeFileSync(empty,Buffer.alloc(0));
const PLAIN='This file is empty (0 bytes). Choose another file.';
const WITHNEXT='This file is empty (0 bytes). Choose another file or Next file.';
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent.trim());
const cardText=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent.trim());
const T=k=>p.evaluate(k=>T(k),k);
await p.setInputFiles('#lpFile',empty);
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error;},null,{timeout:15000});
await p.waitForTimeout(500);
assert.equal(await msg(),await T(PLAIN),'with one file the line offers no next file ('+JSON.stringify(await msg())+')');
assert.equal(await cardText(),await T(PLAIN),'and the card agrees ('+JSON.stringify(await cardText())+')');
await p.setInputFiles('#lpFile',[empty,good]);
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error;},null,{timeout:15000});
await p.waitForTimeout(600);
assert.equal(await msg(),await T(WITHNEXT),'with a next file the line offers it ('+JSON.stringify(await msg())+')');
assert.equal(await cardText(),await T(WITHNEXT),'and the card agrees ('+JSON.stringify(await cardText())+')');
await p.evaluate(()=>document.getElementById('lpNext').click());
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:20000});
await p.waitForTimeout(700);
assert.ok(/good\.mp4/.test(await msg()),'the next file is named ('+JSON.stringify(await msg())+')');
assert.ok((await cardText()).indexOf('empty')<0,'the card no longer talks about the empty file ('+JSON.stringify(await cardText())+')');
assert.deepEqual(errors,[]);
console.log('PASS the empty-file message offers Next file only when there is one');
});
