const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5831: selecting a YouTube video does not fire a media event on the local element, so the local
// recovery card stayed open on screen naming the file that had failed and telling the reader to choose a
// media file - while the app's source was a YouTube video. The card closes when the source is no longer
// the local file, so the sentence goes away instead of describing a source nobody is watching.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-close5831-'));
const bad=path.join(dir,'broken.mp4');
fs.writeFileSync(bad,'not media\n');
// A closed <details> keeps its children's layout boxes in Chromium, so "is it on screen" is asked the
// way a person would: what is painted at the message's own centre.
const state=()=>p.evaluate(async()=>{const b=document.getElementById('localRecovery346'),m=document.getElementById('recoveryMsg346');b.scrollIntoView({block:'center'});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const r=m.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {open:b.open,msg:m.textContent.trim().slice(0,40),msgPainted:!!hit&&(hit===m||m.contains(hit)),boxHeight:Math.round(b.getBoundingClientRect().height),yt:window.__yt||0};});
await p.evaluate(()=>{window.__yt=0;document.addEventListener('vp-youtube-selected',()=>{window.__yt++;});});
await p.setInputFiles('#lpFile',[bad]);
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:15000});
await p.waitForTimeout(400);
const a=await state();
assert.equal(a.open,true,'a failed file opens the card');
assert.equal(a.msgPainted,true,'and its sentence is painted on screen');
await p.fill('#linkInput','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
await p.evaluate(()=>document.getElementById('loadBtn').click());
await p.waitForFunction(()=>{const f=document.querySelector('#frameBox iframe');return !!f&&/youtube-nocookie\.com\/embed\//.test(f.src);},null,{timeout:15000});
await p.waitForTimeout(600);
const b=await state();
assert.equal(b.yt,1,'the real selection flow ran');
assert.equal(b.open,false,'selecting a YouTube video closes the local recovery card');
assert.equal(b.msgPainted,false,'the file sentence is no longer painted on screen');
assert.ok(b.boxHeight<100,'the card is back to its closed summary ('+b.boxHeight+'px)');
});
