const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors,origin})=>{
// Round 9051: a failure on the last queued link offered "Choose another link", which reads as the next one in line -
// and nothing follows it, so the sentence told the person to pick something the queue does not have. What they can
// pick is the row above. That state has its own sentence now, on all three surfaces at once, and the single-row queue
// keeps "Add another link", which is true there.
// The boundary is the three states side by side: last row with earlier rows (its own sentence), a row with one after
// it (choose another link, and the pointer when the options are on), and the only row (add another link).
const LAST='This media link could not play. It was the last queued link; pick an earlier link.';
const CARDL='This queued link could not be played. It was the last queued link; pick an earlier link.';
const STOPPED='This media link stopped partway. It was the last queued link; pick an earlier link.';
const CHOOSE='This media link could not play. Choose another link.';
const ADD='This media link could not play. Add another link.';
const D=fs.mkdtempSync(path.join(os.tmpdir(),'vp-9051-')), f=path.join(D,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','5','-f','lavfi','-i','sine=frequency=440','-t','5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const bytes=fs.readFileSync(f);
const dead=u=>c.route('**/'+u,r=>r.fulfill({status:404,headers:{'content-type':'text/html','cache-control':'no-store'},body:'<html>no</html>'}));
await dead('__f1.mp4');await dead('__f2.mp4');
const good=u=>c.route('**/'+u,r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:bytes}));
await good('__g1.mp4');await good('__g2.mp4');
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
  return {line:t('lpSessionMsg'),box:t('mediaQueueMsg347'),card:t('recoveryMsg346'),rows:document.querySelectorAll('#mediaLinkQueueRows347 li').length};});
const setSettings=(a,s)=>p.evaluate(([a,s])=>{const A=document.getElementById('mediaQueueAuto347'),S=document.getElementById('mediaQueueSkip349');if(A.checked!==a)A.click();if(S.checked!==s)S.click();},[a,s]);
const add=async u=>{await p.evaluate(u=>{document.getElementById('lpLinkIn303').value=u;document.getElementById('mediaQueueAdd347').click();},u);await p.waitForTimeout(180);};
const play=async i=>p.evaluate(i=>{const li=document.querySelectorAll('#mediaLinkQueueRows347 li')[i];const b=li&&li.querySelector('button[data-media-action="play"]');if(b)b.click();return !!b;},i);
const waitLine=re=>p.waitForFunction(r=>new RegExp(r).test(document.getElementById('lpSessionMsg').textContent),re.source,{timeout:15000});
const clear=async()=>{await p.evaluate(()=>{const b=document.getElementById('mediaQueueClear347');if(b)b.click();});await p.waitForTimeout(400);};

// 1. the failing link is the last of three: all three surfaces say what is actually there
await add(origin+'/__g1.mp4');await add(origin+'/__g2.mp4');await add(origin+'/__f1.mp4');
await play(2);
await waitLine(/could not play/i);
await p.waitForTimeout(300);
let s=await st();
assert.equal(s.rows,3,'three links are queued and the failing one is the last ('+s.rows+')');
assert.equal(s.line,LAST,'the player line names the earlier links instead of a link that is not there ('+s.line+')');
assert.equal(s.box,LAST,'and the queue box says the same ('+s.box+')');
assert.equal(s.card,CARDL,'and so does the card, in its own words ('+s.card+')');
assert.doesNotMatch(s.line+' '+s.card,/Choose another link/,'nothing offers a link that is not there ('+s.line+' | '+s.card+')');
assert.doesNotMatch(s.line+' '+s.card,/Media queue recovery/,'and no pointer to a card that cannot act ('+s.line+' | '+s.card+')');
// the sentence is a key with a row, so the language switch rebuilds it
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',{timeout:30000});
await p.waitForTimeout(250);
const hiLine=await p.evaluate(()=>document.getElementById('lpSessionMsg').textContent.trim());
assert.equal(hiLine,'यह मीडिया लिंक नहीं चला. यह कतार की आखिरी लिंक थी; पिछली लिंक चुनें.','the last-row sentence is rebuilt in Hindi from the same key ('+hiLine+')');
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='gu'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',{timeout:30000});
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',{timeout:30000});
// 2. the same last-row state with both options on: the sentence does not change, because there is still nowhere to
// advance to - the last-row wording is not a settings state
await setSettings(true,true);
await clear();
await add(origin+'/__g1.mp4');await add(origin+'/__g2.mp4');await add(origin+'/__f2.mp4');
await play(2);
await waitLine(/could not play/i);
await p.waitForTimeout(300);
s=await st();
assert.equal(s.line,LAST,'with both options on the last-row sentence still stands ('+s.line+')');
// 3. the boundary: a failing link with a row after it keeps the ordinary sentence, and the pointer with the options on
await clear();
await add(origin+'/__f1.mp4');await add(origin+'/__g1.mp4');
await play(0);
await waitLine(/could not play/i);
await p.waitForTimeout(300);
s=await st();
assert.equal(s.line,'This media link could not play. Choose another link or use Media queue recovery.','a row with one after it keeps the ordinary sentence and the pointer ('+s.line+')');
// 4. and the only row is not this state: it says to add one, which is true there
await setSettings(false,false);
await clear();
await add(origin+'/__f1.mp4');
await play(0);
await waitLine(/could not play/i);
await p.waitForTimeout(300);
s=await st();
assert.equal(s.line,ADD,'the only row says to add one ('+s.line+')');
assert.equal(s.box,ADD,'on the box too ('+s.box+')');
// 5. the rows themselves: three of them, each cut from the row it mirrors, with no recovery named in either language
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
[LAST,STOPPED,CARDL].forEach(k=>{
  const row=html.split('\n').filter(l=>l.indexOf('"'+k+'": [')>=0);
  assert.equal(row.length,1,'the sentence is a row: '+k);
  assert.doesNotMatch(row[0],/Media queue recovery|मीडिया कतार की रिकवरी|મીડિયા કતારની રિકવરી/,'and names no recovery: '+k);
  assert.match(row[0],/पिछली लिंक चुनें/,'and carries its Hindi: '+k);
});
assert.match(html,/function lastRow9051\(\) \{ return ix\(\) >= 0 && ix\(\) === queue\.length - 1 && queue\.length > 1; \}/,'one reader decides it, and the single-row queue is not it');
console.log('round 9051 ok. last row:',LAST,'| only row:',ADD,'| console errors:',errors.length);
});
