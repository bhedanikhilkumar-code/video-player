const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8611: the queue card rebuilds its row list on every change (paint() empties the <ol> and re-creates
// every button), and the countdown fires through the same path. A keyboard user sitting on a row button when
// that happens would be dropped to the top of the document if the rebuild did not put focus back - the same
// "visible but not reachable" shape as round 8610, one step later. Pinned with the states tried, so a future
// change that rebuilds the rows without restoring focus goes red here instead of quietly stranding someone.
//
// States tried, all on the real page with the queue card open:
//   a row's "Move up" focused while the countdown runs, then the countdown fires - focus stays on that button;
//   the only row's "Remove" pressed by keyboard - focus lands on "Add the direct link above", the next thing
//   to do, not on the document body;
//   the last of two rows' "Remove" pressed by keyboard - focus moves to the remaining row's Remove.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8611-'));
const f=path.join(dir,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/gone.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'<html>no</html>'}));
await c.route('**/good.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none'},body:buf}));
const setOpt=(id,on)=>p.evaluate(([id,on])=>{const b=document.getElementById(id);if(b&&b.checked!==on){b.checked=on;b.dispatchEvent(new Event('change'));}},[id,on]);
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(350);};
const focus=()=>p.evaluate(()=>{const a=document.activeElement,li=a.closest('li[data-media-url]');return {id:a.id||null,tag:a.tagName,action:a.dataset?a.dataset.mediaAction:null,row:li?li.dataset.mediaUrl.split('/').pop():null,onBody:a===document.body};});
await p.evaluate(()=>{document.getElementById('mediaLinkQueue347').open=true;});
await setOpt('mediaQueueSkip349',true); await setOpt('mediaQueueAuto347',true);
await add('https://q.test/gone.mp4'); await add('https://q.test/good.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>/Next media link in/.test(document.getElementById('mediaQueueRecoveryMsg349').textContent),null,{timeout:20000});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="up"]')[1].focus());
const before=await focus();
assert.equal(before.row,'good.mp4','the second row takes focus while the countdown runs ('+JSON.stringify(before)+')');
await p.waitForTimeout(9500);
const after=await focus();
assert.equal(after.row,'good.mp4','the countdown fires and rebuilds the list, and focus is still on that row ('+JSON.stringify(after)+')');
assert.equal(after.action,'up','on the same control, not just the same row');
assert.equal(after.onBody,false,'and never on the document body');
await p.evaluate(()=>document.getElementById('mediaQueueClear347').click());
await p.waitForTimeout(300);
await add('https://q.test/one.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="remove"]')[0].focus());
await p.keyboard.press('Enter');
await p.waitForTimeout(500);
const emptied=await focus();
assert.equal(await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li').length),0,'the queue is empty');
assert.equal(emptied.id,'mediaQueueAdd347','focus lands on the control that adds the next link ('+JSON.stringify(emptied)+')');
assert.equal(emptied.onBody,false,'and not on the document body');
await add('https://q.test/a.mp4'); await add('https://q.test/b.mp4');
await p.evaluate(()=>{const bs=document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="remove"]');bs[bs.length-1].focus();});
await p.keyboard.press('Enter');
await p.waitForTimeout(500);
const left=await focus();
assert.equal(left.row,'a.mp4','focus moves to the row that is left ('+JSON.stringify(left)+')');
assert.equal(left.action,'remove','on the same kind of control');
console.log('round 8611 ok, console errors:',errors.length);
});
