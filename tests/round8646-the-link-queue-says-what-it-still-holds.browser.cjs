const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8646: the link queue's empty state. 8640, 8641 and 8645 covered the local side leaving the screen; the link
// queue had its marks (8627) and its duplicates (8637) covered but not what it says when the last link goes.
// Measured first, and it is coherent for one reason worth pinning: the player keeps the source after the row is
// removed, and the queue card says exactly that - "This link was removed from the queue. The player still holds it."
// So the recovery card that goes on naming the source is not stale; it describes what the player holds, and the
// queue card is the surface that says the queue no longer holds it. The two agree.
// Falsified with: the removal line dropping the half that explains the card ("The player still holds it") - it goes
// red at step 2, which is the disagreement this pins against.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8646-'));
const f=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__ok8646.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
await c.route('**/__dead8646.mp4',r=>r.fulfill({status:404,body:'no'}));
const org=await p.evaluate(()=>location.origin);
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const box=document.getElementById('localRecovery346');
  return {qmsg:t('mediaQueueMsg347'),session:t('lpSessionMsg'),cardOpen:!!(box&&box.open),
    cardSrc:t('recoverySource346'),cardMsg:t('recoveryMsg346'),cardPos:t('recoveryPosition346'),
    rows:[...document.querySelectorAll('#mediaLinkQueueRows347 li')].map(li=>({mark:!!li.querySelector('.file-fail'),
      name:(li.querySelector('button[data-media-action="play"]')||{}).textContent||''}))};
});
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__dead8646.mp4',name:'dead clip'},{url:o+'/__ok8646.mp4',name:'good clip'}]),org);
await p.waitForTimeout(400);
const seeded=await st();
assert.deepEqual(seeded.rows.map(r=>r.name),['1. dead clip','2. good clip'],'both links are queued ('+seeded.rows.map(r=>r.name).join(', ')+')');

// 1. A queued link that cannot play is marked, and both surfaces say so.
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li button[data-media-action="play"]')[0].click());
await p.waitForTimeout(2500);
const dead=await st();
assert.equal(dead.rows[0].mark,true,'the link that could not play is marked ('+dead.rows[0].name+')');
assert.match(dead.qmsg,/could not play/,'the queue card says it could not play ('+dead.qmsg+')');
assert.equal(dead.cardOpen,true,'and the recovery card is open for it');
assert.ok(dead.cardSrc.length>0,'naming the source the player holds ('+dead.cardSrc+')');

// 2. Removing that row: the queue card must say the queue no longer holds it AND that the player still does, because
// the card beside it goes on describing that source.
await p.evaluate(()=>{const b=document.querySelector('#mediaLinkQueueRows347 li button[data-media-action="remove"]');if(b)b.click();});
await p.waitForTimeout(1200);
const removed=await st();
assert.deepEqual(removed.rows.map(r=>r.name),['1. good clip'],'the removed row is gone ('+removed.rows.map(r=>r.name).join(', ')+')');
assert.match(removed.qmsg,/removed from the queue/i,'the queue card says it was removed ('+removed.qmsg+')');
assert.match(removed.qmsg,/player still holds it/i,'and that the player still holds it, which is why the card beside it still describes that source ('+removed.qmsg+')');
assert.equal(removed.cardOpen,true,'the card stays open, describing the source the player holds');
assert.ok(removed.cardSrc.length>0,'and it still names that source ('+removed.cardSrc+')');

// 3. The last row goes: the queue is empty, and the queue card still explains what the player holds.
await p.evaluate(()=>{const b=document.querySelector('#mediaLinkQueueRows347 li button[data-media-action="remove"]');if(b)b.click();});
await p.waitForTimeout(1200);
const empty=await st();
assert.equal(empty.rows.length,0,'the queue is empty ('+empty.rows.length+')');
assert.match(empty.qmsg,/player still holds it/i,'and the queue card still says the player holds the source it is not listing ('+empty.qmsg+')');
assert.ok(empty.cardPos.length>0,'the card keeps its position line, which is about the source, not the queue ('+empty.cardPos+')');
console.log('round 8646 ok, console errors:',errors.length);
});
