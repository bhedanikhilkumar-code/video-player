const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5593-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.

// A text file renamed .mp4 is not a format problem: the user never encoded anything. The first
// bytes of the picked file say whether it is media at all, so both surfaces can say that
// instead of sending the user off to convert it. Round 5593.
const NOTMEDIA='This file is not a video or audio file. Choose a media file.';
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
await p.locator('#lpFile').setInputFiles({name:'notes.mp4',mimeType:'video/mp4',buffer:Buffer.from('just some text, not a video at all, renamed by mistake')});
await p.waitForFunction(()=>document.getElementById('lpVideo').error,null,{timeout:15000});
await p.waitForTimeout(800);
assert.equal(await msg(),await T(NOTMEDIA),'a picked file that is not media says so ('+JSON.stringify(await msg())+')');
assert.equal(await card(),await T(NOTMEDIA),'the card says it too');
assert.ok((await msg()).indexOf('format your browser supports')<0,'the format advice is gone for a file that is not media');
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
assert.equal(await msg(),await T(NOTMEDIA),'the line follows the language switch');
assert.notEqual(await msg(),NOTMEDIA,'and is no longer English');
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='gu'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.locator('#lpFile').setInputFiles({name:'cut.mp4',mimeType:'video/mp4',buffer:full.slice(0,200)});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error&&String(v.currentSrc).indexOf('blob:')===0;},null,{timeout:15000});
await p.waitForTimeout(700);
assert.ok((await msg()).indexOf('not a video or audio file')<0,'a real mp4 that will not decode keeps the format wording ('+JSON.stringify(await msg())+')');
assert.deepEqual(errors,[]);
console.log('PASS a picked file that is not media at all says so, and a real media file keeps the format wording');
});
