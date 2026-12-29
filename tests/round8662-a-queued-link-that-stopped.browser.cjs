const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,boot,errors})=>{
// Round 8662: a QUEUED link that stops partway. Three surfaces describe that one event: the queue box, the player's
// line and the recovery card. The queue box has named the neighbour since 5562 ("Choose another link", or "Add another
// link" when there is none), but the player's line and the card both said only "retry this source" - so the two
// surfaces a person is actually watching left out the choice the third one offered. That is the finding.
// 8605's transfer clause stays: it says why the link stopped and it is true. The offer is appended to it, and only
// when this source came from the queue AND the queue holds another row - a direct link whose bytes went away is not a
// link to go and choose a different one of, which is why the alone state below must keep the old sentence.
// Driven: the same truncated transfer in four states (alone, first of two, last of two, middle of three), asserting
// the player's line, the card and the queue box in each; then the last-of-two state re-read in Hindi.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8662-'));
const f=path.join(dir,'g.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
const serve=(name,body,extra)=>c.route('**/'+name,r=>r.fulfill(Object.assign({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body},extra||{})));
await serve('__ok8662.mp4',full);
await serve('__ok2-8662.mp4',full);
await serve('__cut8662.mp4',full.subarray(0,Math.floor(full.length*0.35)),{headers:{'Accept-Ranges':'bytes','Content-Length':String(full.length)}});
const origin=await p.evaluate(()=>location.origin);
const OLD_S='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const NEW_S='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source or choose another link.';
const OLD_C='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
const NEW_C='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source or choose another link.';
const LAST_S='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source or pick an earlier link.';
const LAST_C='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source or pick an earlier link.';
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const v=document.getElementById('lpVideo');
  return {session:t('lpSessionMsg'),card:t('recoveryMsg346'),queue:t('mediaQueueMsg347'),
    err:v.error?v.error.code:null,played:v.dataset.hasplayed||null,
    prevDisabled:document.getElementById('mediaQueuePrev347').disabled,nextDisabled:document.getElementById('mediaQueueNext347').disabled};});
const seed=async l=>{await p.evaluate(o=>window.__vpMediaQueue349.replace(o.list),{list:l.map(n=>({url:origin+'/__'+n+'.mp4',name:n}))});await p.waitForTimeout(300);};
const play=async i=>{
  await p.evaluate(n=>document.querySelectorAll('#mediaLinkQueueRows347 li button[data-media-action="play"]')[n].click(),i);
  await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!(v.error&&v.dataset.hasplayed==='yes');},null,{timeout:25000});
  await p.waitForTimeout(600);return st();};
const shape=async(list,idx)=>{await seed([]);await seed(list);return play(idx);};

let s=await shape(['cut8662'],0);
assert.equal(s.err,3,'the transfer really ended (error '+s.err+')');
assert.equal(s.played,'yes','and it had played before it ended ('+s.played+')');
assert.equal(s.prevDisabled&&s.nextDisabled,true,'nothing else in the queue ('+s.prevDisabled+'/'+s.nextDisabled+')');
assert.equal(s.session,OLD_S,'alone: the player line keeps 8605s sentence and offers nothing ('+s.session+')');
assert.equal(s.card,OLD_C,'alone: the card does too ('+s.card+')');
assert.match(s.queue,/Add another link/,'alone: the queue box says to add one ('+s.queue+')');

s=await shape(['cut8662','ok8662'],0);
assert.equal(s.nextDisabled,false,'first of two: Next offered ('+s.nextDisabled+')');
assert.equal(s.session,NEW_S,'first of two: the player line names the choice ('+s.session+')');
assert.equal(s.card,NEW_C,'and so does the card ('+s.card+')');
assert.match(s.queue,/Choose another link/,'the queue box agrees ('+s.queue+')');

s=await shape(['ok8662','cut8662'],1);
assert.equal(s.prevDisabled,false,'last of two: Prev offered ('+s.prevDisabled+')');
assert.equal(s.session,LAST_S,'last of two: the player line names the choice ('+s.session+')');
assert.equal(s.card,LAST_C,'and so does the card ('+s.card+')');

s=await shape(['ok8662','cut8662','ok2-8662'],1);
assert.equal(s.prevDisabled,false,'middle of three: Prev offered ('+s.prevDisabled+')');
assert.equal(s.nextDisabled,false,'and Next too ('+s.nextDisabled+')');
assert.equal(s.session,NEW_S,'middle of three: the player line names the choice ('+s.session+')');
assert.equal(s.card,NEW_C,'and so does the card ('+s.card+')');
// The rows are wired: the last-of-two state reads in Hindi.
await p.evaluate(()=>{const k=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');k.lang='hi';localStorage.setItem('vp-prefs.v1',JSON.stringify(k));});
await boot();
s=await shape(['ok8662','cut8662'],1);
assert.match(s.session,/पिछली लिंक चुनें/,'the offer reaches the person in Hindi, and names an earlier link ('+s.session+')');
assert.doesNotMatch(s.session,/choose another link/,'and not in English ('+s.session+')');
console.log('round 8662 ok, console errors:',errors.length);
});
