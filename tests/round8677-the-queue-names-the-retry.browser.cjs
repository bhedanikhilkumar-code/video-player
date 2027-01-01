const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8677: the queue card's own line for a link that answered with no bytes said "Try another link or use Media
// queue recovery." Two things were wrong with it, and the parent split them. "Try another link" is real advice -
// picking another row in the queue is an action the person has. "Use Media queue recovery" was not: recovery's own
// line says it waits for both options and a failed queued link, so in this state it is idle, and the sentence sent a
// person to a card that would do nothing. And the sentence named neither of the two things that can act here - the
// Retry beside it, which 8676 made live for this exact state, and the other rows.
// So the line is now the app's own retry wording with the queue's noun: "Retry this source or try another link."
// A pointer that is conditional in the code has to be conditional in the words.
// The second half of this test is the parent's question: after a retry that fails again, the line becomes "The reload
// failed. This source is still not playable." - and the Retry must still be live there, because a press that failed
// once must not leave a dead control where the last working one was.
const D=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8677-')), f=path.join(D,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','5','-f','lavfi','-i','sine=frequency=440','-t','5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const bytes=fs.readFileSync(f);
await c.route('**/__q1.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:''}));
await c.route('**/__q2.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:bytes}));
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
  const h=id=>{const e=document.getElementById(id);return e?!!e.hidden:'(no el)'};
  const d=id=>{const e=document.getElementById(id);return e?!!e.disabled:'(no el)'};
  const v=document.getElementById('lpVideo');
  return {queue:t('mediaQueueMsg347'),line:t('lpSessionMsg'),card:t('recoveryMsg346'),recovery:t('mediaQueueRecoveryMsg349'),
    retryHidden:h('recoveryRetry346'),retryDisabled:d('recoveryRetry346'),rows:document.querySelectorAll('#mediaLinkQueueRows347 li').length,
    err:v.error?v.error.code:null};});
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__q1.mp4';document.getElementById('mediaQueueAdd347').click();});
await p.waitForTimeout(300);
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__q2.mp4';document.getElementById('mediaQueueAdd347').click();});
await p.waitForTimeout(300);
await p.evaluate(()=>{const b=document.querySelector('#mediaLinkQueueRows347 li button[data-media-action="play"]');if(b)b.click();});
await p.waitForFunction(()=>/came back empty/i.test(document.getElementById('mediaQueueMsg347').textContent),null,{timeout:15000});
await p.waitForTimeout(400);
let s=await st();
assert.equal(s.rows,2,'two links are queued ('+s.rows+')');
assert.equal(s.queue,'This media link came back empty (0 bytes). Retry this source or try another link.','the queue names the retry and the other rows ('+s.queue+')');
assert.match(s.queue,/retry this source/i,'in the app\'s own words for the button beside it ('+s.queue+')');
assert.doesNotMatch(s.queue,/Media queue recovery/,'and does not send the person to a card that is idle in this state ('+s.queue+')');
assert.equal(s.retryHidden,false,'the Retry it names is offered ('+s.retryHidden+')');
assert.equal(s.retryDisabled,false,'and is live ('+s.retryDisabled+')');
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/reload failed/i.test(document.getElementById('lpSessionMsg').textContent),null,{timeout:15000});
await p.waitForTimeout(400);
s=await st();
assert.equal(s.line,'The reload failed. This source is still not playable.','a retry that fails again says the reload failed ('+s.line+')');
assert.equal(s.retryHidden,false,'and the Retry is still offered after it ('+s.retryHidden+')');
assert.equal(s.retryDisabled,false,'still live, not a dead control where the working one was ('+s.retryDisabled+')');
assert.equal(errors.length,0,'no console errors on the way through ('+errors.join(' | ')+')');
console.log('round 8677 ok, console errors:',errors.length);
});
