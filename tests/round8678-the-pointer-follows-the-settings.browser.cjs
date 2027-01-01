const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors,origin})=>{
// Round 8678: seven sentences about a media link that would not play ended with "or use Media queue recovery", and
// recovery only acts when Automatic next AND Skip failed links are both on - its own line says it waits otherwise.
// So in the states where the card was idle the sentence sent a person to it, and in the states where it could act the
// sentence said the same thing as when it could not. The ruling was to make the pointer conditional in the words: each
// sentence has two complete versions, one with the pointer and one without, and the one printed is the one that is true
// of the settings at that moment. Whole sentences rather than a clause glued on, because the order the parts belong in
// is not the order English puts them and a translator cannot repair a join they cannot see.
const PTR=' or use Media queue recovery.';
const COULD='This media link could not play. Choose another link';
const D=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8678-')), f=path.join(D,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','5','-f','lavfi','-i','sine=frequency=440','-t','5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const bytes=fs.readFileSync(f);
const empty=u=>c.route('**/'+u,r=>r.fulfill({status:404,headers:{'content-type':'text/html','cache-control':'no-store'},body:'<html>no</html>'}));
await empty('__f1.mp4');await empty('__f2.mp4');await empty('__f3.mp4');
await c.route('**/__g1.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:bytes}));
// Round 9051: a failure on the last queued row now has its own sentence, so each failing link in this test is queued
// with a good link behind it - this test is about the pointer and the settings, not about the last-row state.
await c.route('**/__g2.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:bytes}));
await c.route('**/__g3.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:bytes}));
// a host that takes twelve seconds to answer: the ten second line has to show, and has to step aside when the bytes
// finally arrive - which only happens if the line's id is recognised in the version the settings printed
await c.route('**/__hang.mp4',async r=>{await new Promise(x=>setTimeout(x,12000));await r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:bytes});});
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
  const on=id=>{const e=document.getElementById(id);return e?!!e.checked:'(no el)'};
  return {queue:t('mediaQueueMsg347'),line:t('lpSessionMsg'),card:t('recoveryMsg346'),
    auto:on('mediaQueueAuto347'),skip:on('mediaQueueSkip349')};});
const setSettings=(a,s)=>p.evaluate(([a,s])=>{const A=document.getElementById('mediaQueueAuto347'),S=document.getElementById('mediaQueueSkip349');if(A.checked!==a)A.click();if(S.checked!==s)S.click();},[a,s]);
const add=async u=>{await p.evaluate(u=>{document.getElementById('lpLinkIn303').value=u;document.getElementById('mediaQueueAdd347').click();},u);await p.waitForTimeout(200);};
// rows are numbered "1. localhost" and carry no file name, so a row is picked by its place in the queue
const play=async i=>p.evaluate(i=>{const li=document.querySelectorAll('#mediaLinkQueueRows347 li')[i];const b=li&&li.querySelector('button[data-media-action="play"]');if(b)b.click();return !!b;},i);
// the player's own line is the surface that carries this sentence in every state: with both options on the recovery
// card takes the queue box over with its countdown, so the box cannot be read there
const waitLine=re=>p.waitForFunction(r=>new RegExp(r).test(document.getElementById('lpSessionMsg').textContent),re.source,{timeout:15000});

// 1. both options on: recovery can act, so the sentence keeps its pointer
await setSettings(true,true);
await add(origin+'/__f1.mp4');await add(origin+'/__g1.mp4');
await play(0);
await waitLine(/could not play/i);
await p.waitForTimeout(250);
let s=await st();
assert.equal(s.auto,true,'Automatic next is on ('+s.auto+')');
assert.equal(s.skip,true,'Skip failed links is on ('+s.skip+')');
assert.equal(s.line,COULD+PTR,'so the sentence keeps the pointer ('+s.line+')');
assert.equal(s.card,'This queued link could not be played. Choose another link or use Media queue recovery.','and the card that is counting down says the same ('+s.card+')');
const cardWhileOn=s.card;
// 2. both off: recovery cannot act, so the sentence drops the pointer and says only what is there
await setSettings(false,false);
await add(origin+'/__f2.mp4');await add(origin+'/__g2.mp4');
await play(2);
await waitLine(/could not play/i);
await p.waitForTimeout(250);
s=await st();
assert.equal(s.line,COULD+'.','with both options off the sentence drops the pointer and keeps its own full stop ('+s.line+')');
assert.doesNotMatch(s.line,/Media queue recovery/,'nothing sends the person to a card that is idle in this state ('+s.line+')');
assert.equal(s.queue,COULD+'.','and the queue box, which no countdown is taking over here, says the same ('+s.queue+')');
assert.doesNotMatch(s.card,/Media queue recovery/,'the card agrees with the line in this state too ('+s.card+')');
// the line is a builder over a key, so a language switch rebuilds it - in Hindi it is the Hindi twin, whole
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.waitForTimeout(250);
const hiLine=await p.evaluate(()=>document.getElementById('lpSessionMsg').textContent.trim());
assert.equal(hiLine,'यह मीडिया लिंक नहीं चला. दूसरा लिंक चुनें.','the line is rebuilt in Hindi from the same key ('+hiLine+')');
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='gu'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
// 3. only one of the two options: still cannot act, because recovery needs both
await setSettings(true,false);
await add(origin+'/__f3.mp4');await add(origin+'/__g3.mp4');
await play(4);
await waitLine(/could not play/i);
await p.waitForTimeout(250);
s=await st();
assert.doesNotMatch(s.line,/Media queue recovery/,'one option on is not enough, so the sentence still does not point at it ('+s.line+')');
// 4. the queue emptied under the failure: the 8667 reword path runs through the same reader. Round 8679 added the
// following-row term, so with the queue emptied there is no row to advance to and the pointer goes with it - and what
// is left is a whole sentence rather than a stem with a clause added
await setSettings(true,true);
await p.evaluate(()=>{const b=document.getElementById('mediaQueueClear347');if(b)b.click();});
await p.waitForFunction(()=>/could not play/.test(document.getElementById('lpSessionMsg').textContent),null,{timeout:8000}).catch((e) => { throw new Error('round8678: the session line never said the link could not play, so the sentence read below is not the one this guard compares: ' + e.message); });
await p.waitForTimeout(300);
s=await st();
assert.match(s.line,/^This media link could not play\. (Choose|Add) another link/,'the reworded line is the app\'s own failure sentence ('+s.line+')');
assert.doesNotMatch(s.line,/Media queue recovery/,'and with no row left to advance to the pointer goes too, 8679 ('+s.line+')');
// 5. the ten second line: printed without the pointer, and still cleared when the bytes arrive
await setSettings(false,false);
// Round 9052: the ten second line follows the state now, so this fixture queues a good link behind the silent one -
// this phase is about the pointer, not about the only-row wording.
await add(origin+'/__hang.mp4');await add(origin+'/__g1.mp4');
await play(0);
await p.waitForFunction(()=>/has not sent any media yet/.test(document.getElementById('lpSessionMsg').textContent),null,{timeout:20000});
s=await st();
assert.equal(s.line,'This queued link has not sent any media yet. The host may be slow or blocking it. Choose another link.','the wait line drops the pointer too ('+s.line+')');
await p.waitForFunction(()=>!/has not sent any media yet/.test(document.getElementById('lpSessionMsg').textContent),null,{timeout:15000});
s=await st();
assert.doesNotMatch(s.line,/has not sent any media yet/,'and it steps aside when the bytes arrive, in either version ('+s.line+')');
// 6. the words are decided by one reader both closures can see, and it reads the two settings that make recovery act
const reader=await p.evaluate(()=>typeof window.__vpRecoveryActs8678==='function'?window.__vpRecoveryActs8678():'(none)');
assert.equal(reader,false,'the reader both closures use says recovery cannot act here ('+reader+')');
// 7. every pointer sentence in the document has a pointer-free twin cut from its own row, and the wait line is
// recognised in both versions - the trap here is a twin that prints but is never cleared
const html=require('./page-source.cjs')();
const rows=html.split('\n').filter(l=>/^\s*"This [^"]*use Media queue recovery\.": \[/.test(l));
assert.equal(rows.length,7,'seven sentences carry the pointer ('+rows.length+')');
rows.forEach(l=>{
  const key=l.slice(l.indexOf('"')+1,l.indexOf('": ['));
  const plain=key.replace(PTR,'')+'.';
  const twin=html.split('\n').filter(x=>x.indexOf('"'+plain+'": [')>=0);
  assert.equal(twin.length,1,'a pointer-free twin row exists for: '+plain);
  assert.doesNotMatch(twin[0],/Media queue recovery|मीडिया कतार की रिकवरी|મીડિયા કતારની રિકવરી/,'the twin names no recovery: '+plain);
  assert.match(twin[0],/दूसरा लिंक चुनें|दूसरी लिंक चुनें|नया लिंक जोड़ें|दूसरी लिंक जोड़ें/,'and it is a whole sentence in Hindi, cut from its own row: '+plain);
});
// 8679 added the following-row term to the same reader, and its own test pins the whole expression; here the reader
// only has to be built on the two settings that make recovery act at all
assert.match(html,/function recoveryActs8678\(\) \{ return !!\(auto && skipFailed/,'the reader is built on the two settings that make recovery act');
assert.match(html,/window\.__vpPickRecovery8678=pickRecovery8678/,'and both closures reach it through the window');
assert.match(html,/failMsg5553\.id === QUEUEDWAIT5766 \|\| failMsg5553\.id === QUEUEDWAITPLAIN8678/,'the ten second line is recognised whichever version the settings chose');
assert.doesNotMatch(html,/\+ *PTR|PTR *\+/,'no site appends the pointer to a sentence at run time');
console.log('round 8678 ok. recovery card while both options were on:',cardWhileOn,'| final line:',s.line,'| console errors:',errors.length);
});
