const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8647: a link that played and then lost its transfer, and what happens to it afterwards. 8605 fixed the
// sentence for the drop itself; this drives the two things a person does next - remove the row, and open another
// link - and asks whether the dropped link's facts leak into the next source's surfaces.
// Measured first: the drop is described on all three surfaces (queue card, player line, recovery card), the card
// keeps "Last good position: 0:04" and the row is marked; removing the row leaves the card describing the source
// the player still holds; and a new link replaces every one of those facts with its own. So it is a pin.
// Falsified with: the position memory dropped when the row is removed - step 3 goes red, because the card would
// then say the source the player holds had never played.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8647-'));
const long=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15:duration=10','-f','lavfi','-i','sine=frequency=440:duration=10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',long]);
const buf=fs.readFileSync(long);
// The transfer ends before the file does: the browser plays what arrived, then raises a network error.
await c.route('**/stopped8647.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
await c.route('**/good8647.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf}));
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(400);};
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const v=document.getElementById('lpVideo'),box=document.getElementById('localRecovery346');
  return {queue:t('mediaQueueMsg347'),player:t('lpSessionMsg'),cardOpen:!!(box&&box.open),
    cardSrc:t('recoverySource346'),cardPos:t('recoveryPosition346'),cardMsg:t('recoveryMsg346'),
    err:v.error?v.error.code:null,hasplayed:v.dataset.hasplayed||null,
    rows:[...document.querySelectorAll('#mediaLinkQueueRows347 li')].map(li=>({mark:!!li.querySelector('.file-fail'),
      name:(li.querySelector('button[data-media-action="play"]')||{}).textContent||''}))};
});

// 1. A queued link that plays and then drops: every surface says it stopped partway, none says it could not play.
await add('https://q.test/stopped8647.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(1000);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(600);
const dropped=await st();
assert.equal(dropped.err,3,'the transfer really ended mid-playback (media error '+dropped.err+')');
assert.equal(dropped.hasplayed,'yes','and the link really played before it stopped');
assert.match(dropped.queue,/stopped partway/,'the queue card says it stopped partway ('+dropped.queue+')');
assert.match(dropped.player,/stopped partway/,'the player line says the same ('+dropped.player+')');
assert.match(dropped.cardPos,/Last good position: 0:0/,'the card keeps the position it reached ('+dropped.cardPos+')');
assert.equal(dropped.rows[0].mark,true,'and the row is marked ('+dropped.rows[0].name+')');
const reached=dropped.cardPos;

// 2. The row goes: the card keeps describing the source the player still holds, and says nothing about the queue.
await p.evaluate(()=>{const b=document.querySelector('#mediaLinkQueueRows347 button[data-media-action="remove"]');if(b)b.click();});
await p.waitForTimeout(1000);
const removed=await st();
assert.equal(removed.rows.length,0,'the row is gone ('+removed.rows.length+')');
assert.match(removed.queue,/player still holds it/,'the queue card says the player still holds it ('+removed.queue+')');
assert.equal(removed.cardPos,reached,'and the card still names the position it reached, because that source is still held ('+removed.cardPos+')');
assert.match(removed.cardMsg,/stopped partway/,'with the same explanation under it ('+removed.cardMsg+')');

// 3. A different link replaces it: none of the dropped link's facts survive on the surfaces a person reads.
await add('https://q.test/good8647.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(2500);
const played=await st();
assert.equal(played.err,null,'the new link has no error ('+played.err+')');
assert.match(played.player,/Playing this link/,'the player line is about the link that is playing ('+played.player+')');
assert.match(played.cardMsg,/Playing this source/,'and so is the card ('+played.cardMsg+')');
assert.doesNotMatch(played.cardMsg,/stopped partway/,'nothing from the dropped link is left in it');
assert.notEqual(played.cardPos,reached,'the position line is the new source\'s, not the one that stopped ('+played.cardPos+')');
assert.equal(played.rows[0].mark,false,'and the new row carries no mark from the old one ('+played.rows[0].name+')');
console.log('round 8647 ok, console errors:',errors.length);
});
