const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors,origin})=>{
// Round 9053: when the recovery card cannot advance it says so with "No following media link. Choose a link to
// continue." - in every state that has no following link, including the queue that holds only this one, where there is
// nothing to choose and nothing to continue to. That is the same defect 9052 fixed in the wait line, on the card's own
// cancel sentence. It names what is actually there now: another link to add, or an earlier one to pick.
// The boundary is the queue that CAN advance, where the card shows the countdown instead of a cancel message.
const ADD='No following media link. Add a link to continue.';
const LAST='No following media link. Pick an earlier link to continue.';
const D=fs.mkdtempSync(path.join(os.tmpdir(),'vp-9053-')), f=path.join(D,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','5','-f','lavfi','-i','sine=frequency=440','-t','5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const bytes=fs.readFileSync(f);
const dead=u=>c.route('**/'+u,r=>r.fulfill({status:404,headers:{'content-type':'text/html','cache-control':'no-store'},body:'<html>no</html>'}));
await dead('__f1.mp4');await dead('__f2.mp4');
const good=u=>c.route('**/'+u,r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:bytes}));
await good('__g1.mp4');
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
  return {line:t('lpSessionMsg'),box:t('mediaQueueMsg347'),cardLine:t('mediaQueueRecoveryMsg349'),rows:document.querySelectorAll('#mediaLinkQueueRows347 li').length};});
const setOn=()=>p.evaluate(()=>{const A=document.getElementById('mediaQueueAuto347'),S=document.getElementById('mediaQueueSkip349');if(!A.checked)A.click();if(!S.checked)S.click();});
const add=async u=>{await p.evaluate(u=>{document.getElementById('lpLinkIn303').value=u;document.getElementById('mediaQueueAdd347').click();},u);await p.waitForTimeout(180);};
const play=async i=>p.evaluate(i=>{const li=document.querySelectorAll('#mediaLinkQueueRows347 li')[i];const b=li&&li.querySelector('button[data-media-action="play"]');if(b)b.click();return !!b;},i);
const waitLine=re=>p.waitForFunction(r=>new RegExp(r).test(document.getElementById('lpSessionMsg').textContent),re.source,{timeout:15000});
const clear=async()=>{await p.evaluate(()=>{const b=document.getElementById('mediaQueueClear347');if(b)b.click();});await p.waitForTimeout(400);};

// 1. the only queued link fails with both options on: nothing to advance to, and nothing to choose either
await setOn();
await add(origin+'/__f1.mp4');
await play(0);
await waitLine(/could not play/i);
await p.waitForTimeout(300);
let s=await st();
assert.equal(s.rows,1,'the queue holds only the link that failed ('+s.rows+')');
assert.equal(s.cardLine,ADD,'the card says there is no following link and to add one ('+s.cardLine+')');
assert.doesNotMatch(s.cardLine,/Choose a link/,'and does not offer a link the queue does not have ('+s.cardLine+')');
// 2. the last row of two: there is an earlier link, and that is what the card names
await clear();
await add(origin+'/__g1.mp4');await add(origin+'/__f2.mp4');
await play(1);
await waitLine(/could not play/i);
await p.waitForTimeout(300);
s=await st();
assert.equal(s.rows,2,'two links are queued and the failing one is the last ('+s.rows+')');
assert.equal(s.cardLine,LAST,'the card names the earlier link ('+s.cardLine+')');
// 3. the boundary: a link with a row behind it gets the countdown, not a cancel message
await clear();
await add(origin+'/__f1.mp4');await add(origin+'/__g1.mp4');
await play(0);
await waitLine(/could not play/i);
await p.waitForTimeout(400);
s=await st();
assert.match(s.cardLine,/^Next media link in \d+s: /,'with a row behind it the card counts down instead ('+s.cardLine+')');
// 4. the two sentences are rows, cut from the row they mirror, and one reader chooses between them and the original
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
[ADD,LAST].forEach(k=>{
  const row=html.split('\n').filter(l=>l.indexOf('"'+k+'": [')>=0);
  assert.equal(row.length,1,'the sentence is a row: '+k);
  assert.match(row[0],/कोई अगला मीडिया लिंक नहीं\./,'and keeps the first clause of the row it was cut from: '+k);
  assert.doesNotMatch(row[0],/Media queue recovery|मीडिया कतार की रिकवरी|મીડિયા કતારની રિકવરી/,'and names no recovery: '+k);
});
assert.match(html,/function noFollowLine9053\(\) \{/,'one reader chooses the sentence');
assert.doesNotMatch(html,/cancelRecovery349\("No following media link\. Choose a link to continue\."\)/,'no site still prints the state-blind sentence directly');
console.log('round 9053 ok. only row:',ADD,'| last row:',LAST,'| console errors:',errors.length);
});
