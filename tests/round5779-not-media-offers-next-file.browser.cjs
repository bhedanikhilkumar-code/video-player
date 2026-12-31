const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5779: a picked file whose bytes are not media says "This file is not a video or audio
// file. Choose a media file." - even when a good file is already queued behind it and the Next
// file button is right there. Round 5574 made the same correction for the decode failure; this is
// the sniff's own message.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-next5779-'));
const f=path.join(dir,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const junk=path.join(dir,'junk.mp4'); fs.writeFileSync(junk,Buffer.from('this is not a video at all, just text bytes padding padding padding'));
const PLAIN='This file is not a video or audio file. Choose a media file.';
const WITHNEXT='This file is not a video or audio file. Choose a media file or Next file.';
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent.trim());
const cardText=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent.trim());
const T=k=>p.evaluate(k=>T(k),k);
await p.setInputFiles('#lpFile',junk);
await p.waitForFunction(()=>document.getElementById('lpVideo').dataset.notMedia5737==='1',null,{timeout:15000});
await p.waitForTimeout(500);
assert.equal(await msg(),await T(PLAIN),'with one file the line offers no next file ('+JSON.stringify(await msg())+')');
assert.equal(await cardText(),await T(PLAIN),'and the card agrees ('+JSON.stringify(await cardText())+')');
await p.setInputFiles('#lpFile',[junk,f]);
await p.waitForFunction(()=>document.getElementById('lpVideo').dataset.notMedia5737==='1',null,{timeout:15000});
await p.waitForTimeout(600);
assert.equal(await msg(),await T(WITHNEXT),'with a next file the line offers it ('+JSON.stringify(await msg())+')');
assert.equal(await cardText(),await T(WITHNEXT),'and the card agrees ('+JSON.stringify(await cardText())+')');
assert.deepEqual(errors,[]);
console.log('PASS the not-media message offers Next file only when there is one');
});
