const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors,origin})=>{
// Round 9052: the ten second line for a queued link that has sent nothing said "Choose another link" in every state it
// can appear in - including the only row, which has no other link, and the last row, which has none after it. That is
// the same defect 9051 fixed in the failure family, one sentence family over. The line follows the state now, through
// the same reader: the only row says to add one, the last row names the earlier ones, and a link with a row behind it
// keeps "Choose another link".
// The trap is the same one 8678 found: this line's text doubles as its own id and is compared against that id when the
// bytes finally arrive, so a version that prints but is not recognised would leave the wait line on screen under a
// link that is playing.
const HEAD='This queued link has not sent any media yet. The host may be slow or blocking it.';
const ADD=HEAD+' Add another link.';
const LAST=HEAD+' It was the last queued link; pick an earlier link.';
const CHOOSE=HEAD+' Choose another link.';
const D=fs.mkdtempSync(path.join(os.tmpdir(),'vp-9052-')), f=path.join(D,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','5','-f','lavfi','-i','sine=frequency=440','-t','5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const bytes=fs.readFileSync(f);
// a host that answers after twelve seconds: the ten second line has to show, and then step aside when the bytes arrive
const slow=u=>c.route('**/'+u,async r=>{await new Promise(x=>setTimeout(x,12000));await r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:bytes});});
await slow('__hangA.mp4');await slow('__hangB.mp4');await slow('__hangC.mp4');
await c.route('**/__g1.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'cache-control':'no-store'},body:bytes}));
const line=()=>p.evaluate(()=>document.getElementById('lpSessionMsg').textContent.trim());
const card=()=>p.evaluate(()=>document.getElementById('recoveryMsg346').textContent.trim());
const add=async u=>{await p.evaluate(u=>{document.getElementById('lpLinkIn303').value=u;document.getElementById('mediaQueueAdd347').click();},u);await p.waitForTimeout(180);};
const play=async i=>p.evaluate(i=>{const li=document.querySelectorAll('#mediaLinkQueueRows347 li')[i];const b=li&&li.querySelector('button[data-media-action="play"]');if(b)b.click();return !!b;},i);
const clear=async()=>{await p.evaluate(()=>{const b=document.getElementById('mediaQueueClear347');if(b)b.click();});await p.waitForTimeout(400);};
const waitFor=re=>p.waitForFunction(r=>new RegExp(r).test(document.getElementById('lpSessionMsg').textContent),re.source,{timeout:20000});

// 1. the only row: nothing else to choose, so the line says to add one - and it steps aside when the bytes arrive
await add(origin+'/__hangA.mp4');
await play(0);
await waitFor(/has not sent any media yet/);
assert.equal(await line(),ADD,'the only row says to add one ('+await line()+')');
assert.equal(await card(),ADD,'and the recovery card says the same, not the sentence it used to have ('+await card()+')');
assert.doesNotMatch(await line(),/Choose another link/,'and does not offer a row that is not there');
await p.waitForFunction(()=>!/has not sent any media yet/.test(document.getElementById('lpSessionMsg').textContent),null,{timeout:15000});
// 2. the last row of two: names the earlier one, and is recognised when the bytes arrive
await clear();
await add(origin+'/__g1.mp4');await add(origin+'/__hangB.mp4');
await play(1);
await waitFor(/has not sent any media yet/);
assert.equal(await line(),LAST,'the last row names the earlier links ('+await line()+')');
assert.equal(await card(),LAST,'and the card agrees ('+await card()+')');
await p.waitForFunction(()=>!/has not sent any media yet/.test(document.getElementById('lpSessionMsg').textContent),null,{timeout:15000});
// 3. the boundary: a link with a row behind it keeps the ordinary wording
await clear();
await add(origin+'/__hangC.mp4');await add(origin+'/__g1.mp4');
await play(0);
await waitFor(/has not sent any media yet/);
assert.equal(await line(),CHOOSE,'a link with a row behind it keeps "Choose another link" ('+await line()+')');
assert.equal(await card(),CHOOSE,'on the card too ('+await card()+')');
// 4. the two new sentences are rows, with Hindi cut from the row they mirror, and every version of the line is
// recognised where the bytes arriving take it back
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
[ADD,LAST].forEach(k=>{
  const row=html.split('\n').filter(l=>l.indexOf('"'+k+'": [')>=0);
  assert.equal(row.length,1,'the sentence is a row: '+k);
  assert.match(row[0],/इस क्यू की लिंक से अभी तक कोई मीडिया नहीं आया\. होस्ट धीमा हो सकता है या इसे रोक रहा हो सकता है\./,'and carries the whole Hindi, not a cut-down clause: '+k);
});
['QUEUEDWAIT5766','QUEUEDWAITPLAIN8678','QUEUEDWAITADD9052','QUEUEDWAITLAST9052'].forEach(c=>{
  assert.match(html,new RegExp('failMsg5553\\.id === '+c),'the line is recognised as '+c+' when the bytes arrive');
});
console.log('round 9052 ok. only row:',ADD,'| last row:',LAST,'| console errors:',errors.length);
});
