const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors,origin})=>{
// Round 8679: 8678 made the pointer to Media queue recovery follow the two options, which was one term short. The card
// cancels itself the moment the failing link is the last row in the queue - its own sentence is "No following media
// link. Choose a link to continue." - so in that state the failure sentence was still naming a card that had just
// refused to do anything: the person was sent to a place that tells them there is nowhere to go. A following row is
// part of "can act" now, and a source the queue no longer holds (no active row) gets the same answer.
// The boundary is the pair: the last row gets no pointer, a failing link with a row after it keeps it.
const PTR=' or use Media queue recovery.';
const COULD='This media link could not play. Choose another link';
// Round 9051: this state has its own sentence now - the last row does not offer a link that is not there - so the
// words this test sees changed while the rule it pins (no pointer when the card cannot act) did not.
const LAST='This media link could not play. It was the last queued link; pick an earlier link.';
const CARDL='This queued link could not be played. It was the last queued link; pick an earlier link.';
const D=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8679-')), f=path.join(D,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','5','-f','lavfi','-i','sine=frequency=440','-t','5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const bytes=fs.readFileSync(f);
const dead=u=>c.route('**/'+u,r=>r.fulfill({status:404,headers:{'content-type':'text/html','cache-control':'no-store'},body:'<html>no</html>'}));
await dead('__f1.mp4');await dead('__f2.mp4');
await c.route('**/__g1.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:bytes}));
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
  return {line:t('lpSessionMsg'),queue:t('mediaQueueMsg347'),card:t('recoveryMsg346'),rows:document.querySelectorAll('#mediaLinkQueueRows347 li').length,
    auto:document.getElementById('mediaQueueAuto347').checked,skip:document.getElementById('mediaQueueSkip349').checked};});
const setSettings=(a,s)=>p.evaluate(([a,s])=>{const A=document.getElementById('mediaQueueAuto347'),S=document.getElementById('mediaQueueSkip349');if(A.checked!==a)A.click();if(S.checked!==s)S.click();},[a,s]);
const add=async u=>{await p.evaluate(u=>{document.getElementById('lpLinkIn303').value=u;document.getElementById('mediaQueueAdd347').click();},u);await p.waitForTimeout(200);};
const play=async i=>p.evaluate(i=>{const li=document.querySelectorAll('#mediaLinkQueueRows347 li')[i];const b=li&&li.querySelector('button[data-media-action="play"]');if(b)b.click();return !!b;},i);
const waitLine=re=>p.waitForFunction(r=>new RegExp(r).test(document.getElementById('lpSessionMsg').textContent),re.source,{timeout:15000});
const clear=async()=>{await p.evaluate(()=>{const b=document.getElementById('mediaQueueClear347');if(b)b.click();});await p.waitForTimeout(400);};

// 1. the failing link is the last row: the card has already said there is no following link, so the sentence must not
// point at it. Both options are on - this is not the settings case, it is the no-following-row case.
await setSettings(true,true);
await add(origin+'/__g1.mp4');await add(origin+'/__f1.mp4');
await play(1);
await waitLine(/could not play/i);
await p.waitForTimeout(300);
let s=await st();
assert.equal(s.auto,true,'Automatic next is on ('+s.auto+')');
assert.equal(s.skip,true,'Skip failed links is on ('+s.skip+')');
assert.equal(s.rows,2,'two links are queued and the failing one is the last ('+s.rows+')');
assert.equal(s.line,LAST,'with no following row the sentence says so instead of offering another link ('+s.line+')');
assert.doesNotMatch(s.line,/Media queue recovery/,'and does not name a card that has refused to act ('+s.line+')');
assert.equal(s.card,CARDL,'and the card beside it says the same thing, without the pointer ('+s.card+')');
assert.doesNotMatch(s.card,/Media queue recovery/,'the card does not name itself either ('+s.card+')');
const cardLastRow=s.card;
// 2. the boundary: the same failure with a row after it keeps the pointer, because now the card can act
await clear();
await add(origin+'/__f1.mp4');await add(origin+'/__g1.mp4');
await play(0);
await waitLine(/could not play/i);
await p.waitForTimeout(300);
s=await st();
assert.equal(s.line,COULD+PTR,'with a following row the sentence keeps the pointer ('+s.line+')');
// 3. the reader itself says both things: the two options and a following row
const reader=await p.evaluate(()=>typeof window.__vpRecoveryActs8678==='function'?window.__vpRecoveryActs8678():'(none)');
assert.equal(reader,true,'the reader says recovery can act here ('+reader+')');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
assert.match(html,/function recoveryActs8678\(\) \{ return !!\(auto && skipFailed && ix\(\) >= 0 && ix\(\) < queue\.length - 1\); \}/,'the reader carries the following-row term, not just the two options');
console.log('round 8679 ok. last-row card:',cardLastRow,'| with a following row:',s.line,'| console errors:',errors.length);
});
