const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8651: the queue card follows the active link. 8648, 8649 and 8650 made the queued-or-direct question ask the
// player; this is the queue card's own message when a link that is still in the queue stops being the active one.
// Measured first, and it is coherent: while a good link plays the card is neutral and the row is marked active; when a
// second link fails the card says what went wrong and that row becomes the active one; going back to the good link
// returns the card to neutral while the failed row keeps its mark and loses the active flag. So it is a pin: nothing
// here describes a queue relationship that no longer exists.
// Falsified with: every row painted as active - step 1 goes red, because then two rows claim to be the one playing.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8651-'));
const f=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=5','-f','lavfi','-i','sine=frequency=440:duration=5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__ok8651.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
await c.route('**/__dead8651.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'no'}));
const org=await p.evaluate(()=>location.origin);
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  return {qmsg:t('mediaQueueMsg347'),session:t('lpSessionMsg'),card:t('recoveryMsg346'),
    rows:[...document.querySelectorAll('#mediaLinkQueueRows347 li')].map(li=>({mark:!!li.querySelector('.file-fail'),
      active:!!li.querySelector('[aria-current="true"]'),name:(li.querySelector('button[data-media-action="play"]')||{}).textContent||''}))};
});
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__ok8651.mp4',name:'good'},{url:o+'/__dead8651.mp4',name:'dead'}]),org);
await p.waitForTimeout(400);
// 1. A good link plays: the card is neutral, the playing row is the active one, nothing is marked.
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li button[data-media-action="play"]')[0].click());
await p.waitForTimeout(2000);
const playing=await st();
assert.match(playing.session,/Playing this link/,'the line says the link is playing ('+playing.session+')');
assert.doesNotMatch(playing.qmsg,/could not play/,'the queue card carries no failure while a good link plays ('+playing.qmsg+')');
assert.deepEqual(playing.rows.map(r=>r.active),[true,false],'only the playing row is active ('+JSON.stringify(playing.rows.map(r=>r.active))+')');
assert.deepEqual(playing.rows.map(r=>r.mark),[false,false],'and nothing is marked');
// 2. A second link fails: the card says what happened and that row becomes the active one.
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li button[data-media-action="play"]')[1].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(600);
const failed=await st();
assert.match(failed.qmsg,/could not play/,'the queue card says the link could not play ('+failed.qmsg+')');
assert.deepEqual(failed.rows.map(r=>r.active),[false,true],'the failed row is the active one now ('+JSON.stringify(failed.rows.map(r=>r.active))+')');
assert.deepEqual(failed.rows.map(r=>r.mark),[false,true],'and only it is marked');
// 3. Back to the good link: the card returns to neutral, the failed row keeps its mark but stops being active.
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li button[data-media-action="play"]')[0].click());
await p.waitForTimeout(2000);
const back=await st();
assert.match(back.session,/Playing this link/,'the line is about the link that is playing ('+back.session+')');
assert.doesNotMatch(back.qmsg,/could not play/,'the queue card no longer describes the failure of a link that is not playing ('+back.qmsg+')');
assert.deepEqual(back.rows.map(r=>r.active),[true,false],'the active row moved back with the player ('+JSON.stringify(back.rows.map(r=>r.active))+')');
assert.deepEqual(back.rows.map(r=>r.mark),[false,true],'and the failed row keeps its own mark ('+JSON.stringify(back.rows.map(r=>r.mark))+')');
console.log('round 8651 ok, console errors:',errors.length);
});
