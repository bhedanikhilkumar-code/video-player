const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 9055: a queued link that came back empty got one fixed sentence on the queue box - "Retry this source or
// try another link" - whatever the queue held. On the last row, and on a queue of one, there is no other link to
// try: the player line and the card beside it say only "check the address, then retry this source", so the box was
// the one surface sending the person to a row that is not there. Rounds 9051, 9053 and 9054 made the same offer
// true for the could-not-play and stopped-partway families; the empty family kept its fixed string.
// The three states are driven because the box is the only surface whose sentence was decided once and never
// re-read, so each shape of queue has to be seen: one row (nothing to choose, nothing to go back to), the last of
// two (an earlier row exists), and the middle of three (both directions exist, and the sentence that was already
// true there must not change).
const st=()=>p.evaluate(()=>{
  const v=document.getElementById('lpVideo');
  return {src:(v.currentSrc||v.src||'').split('/').pop(),
    line:(document.getElementById('lpSessionMsg')||{}).textContent||'',
    lcard:(document.getElementById('recoveryMsg346')||{}).textContent||'',
    qmsg:(document.getElementById('mediaQueueMsg347')||{}).textContent||'',
    rows:document.querySelectorAll('#mediaLinkQueueRows347 li').length,
    empty:v.dataset.empty8608||'',err:v.error?v.error.code:null};});
const empty200=r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','content-length':'0','cache-control':'no-store'},body:''});
await c.route('**/emptyA.mp4',empty200);
await c.route('**/emptyB.mp4',empty200);
await c.route('**/emptyC.mp4',empty200);
async function queue(urls){
  await p.evaluate(()=>{const b=document.getElementById('mediaQueueClear347');if(b)b.click();});
  await p.waitForTimeout(250);
  for(const u of urls){await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(200);}
}
async function playRow(i){
  await p.evaluate(n=>{document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[n].click();},i);
  await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
  await p.waitForTimeout(1400);
}
// A: a queue of one - nothing to choose, nothing to go back to.
await queue(['https://q.test/emptyA.mp4']);
await playRow(0);
const only=await st();
assert.equal(only.rows,1,'one row is queued ('+JSON.stringify(only)+')');
assert.equal(only.empty,'1','the app knows the body came back empty');
assert.match(only.line,/came back empty/,'the player line names the empty body ('+only.line+')');
assert.match(only.qmsg,/came back empty/,'the box names it in the same words ('+only.qmsg+')');
assert.doesNotMatch(only.qmsg,/try another link/,'the box does not offer another link when this is the only row ('+only.qmsg+')');
assert.doesNotMatch(only.qmsg,/earlier link/,'and it does not send the person back to a row that is not there ('+only.qmsg+')');
assert.match(only.qmsg,/add another link/,'it says the next row is one the person has to add ('+only.qmsg+')');
assert.doesNotMatch(only.qmsg,/could not play/,'and it does not call an empty body a link that could not play ('+only.qmsg+')');
// B: the last of two - an earlier row is there, and only one direction reaches it.
await queue(['https://q.test/neighbourB.mp4','https://q.test/emptyB.mp4']);
await playRow(1);
const last=await st();
assert.equal(last.rows,2,'two rows are queued ('+JSON.stringify(last)+')');
assert.match(last.line,/came back empty/,'the player line still names the empty body ('+last.line+')');
assert.doesNotMatch(last.qmsg,/try another link/,'the box does not offer "another link" from the last row ('+last.qmsg+')');
assert.doesNotMatch(last.qmsg,/add another link/,'nor does it ask for a row while one sits above it ('+last.qmsg+')');
assert.match(last.qmsg,/earlier link/,'it names the row that is actually there ('+last.qmsg+')');
// C: the middle of three - the sentence that was already true stays.
await queue(['https://q.test/n1.mp4','https://q.test/emptyC.mp4','https://q.test/n2.mp4']);
await playRow(1);
const mid=await st();
assert.equal(mid.rows,3,'three rows are queued ('+JSON.stringify(mid)+')');
assert.match(mid.qmsg,/try another link/,'a row with neighbours on both sides still offers another link ('+mid.qmsg+')');
assert.doesNotMatch(mid.qmsg,/earlier link|add another link/,'and the offer is not narrowed to one direction ('+mid.qmsg+')');
assert.match(mid.line,/came back empty/,'the player line agrees with it about the fact ('+mid.line+')');
console.log('round 9055 ok, console errors:',errors.length);
});
