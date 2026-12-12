const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 9058: a guard for the sentences this lane has been rewriting. Rounds 9051, 9053, 9054, 9055 and 9057 changed
// what the failure lines say, and each of those tests asserts the English text; only 8678 checked a Hindi twin. A new
// sentence that ships without a row still reads in English under a Hindi or Gujarati screen, and nothing fails.
// This pins the other direction: take the English sentence a surface actually shows, switch the language, and require
// the surface to show exactly that sentence's row from index.html - for the stopped-partway family and for the empty
// family, on the player line, the card and the queue box.
// Nothing here is false on main today: it is a pin, not a fix. What it protects is the next round that edits one of
// these sentences and forgets the row.
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
function row(en, which){
  const m=html.match(new RegExp('"'+en.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'": \\["([^"]*)", "([^"]*)"\\]'));
  assert.ok(m,'index.html has a translation row for: '+en);
  return which==='gu'?m[2]:m[1];
}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-9058-'));
const f=path.join(dir,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','5','-f','lavfi','-i','sine=frequency=440','-t','5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart',f]);
const buf=fs.readFileSync(f);
const full={'content-type':'video/mp4','content-length':String(buf.length),'accept-ranges':'none','cache-control':'no-store'};
await c.route('**/__cut9058.mp4',r=>r.fulfill({status:200,headers:full,body:buf.subarray(0,Math.floor(buf.length*0.35))}));
await c.route('**/__empty9058.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','content-length':'0','cache-control':'no-store'},body:''}));
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
  return {box:t('mediaQueueMsg347'),line:t('lpSessionMsg'),card:t('recoveryMsg346'),lang:document.documentElement.lang};});
async function lang(l){
  if((await st()).lang===l)return;
  await p.locator('#langBtn').click();
  await p.waitForFunction(x=>document.documentElement.lang===x&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',l,{timeout:15000});
}
async function addRow(url){await p.fill('#lpLinkIn303',url);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(250);}
const playRow=n=>p.evaluate(i=>{document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[i].click();},n);
await addRow('https://q.test/__cut9058.mp4');
await addRow('https://q.test/__empty9058.mp4');
// The stopped-partway family, from the first of two rows.
await playRow(0);
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:25000});
await p.waitForTimeout(1200);
const en1=await st();
assert.match(en1.box,/stopped partway/,'the box describes the stopped transfer in English ('+en1.box+')');
assert.match(en1.line,/stopped partway/,'and so does the player line ('+en1.line+')');
for(const l of ['hi','gu']){
  await lang(l);
  const s=await st();
  assert.equal(s.box,row(en1.box,l),'the queue box shows its '+l+' row after the switch ('+s.box+')');
  assert.equal(s.line,row(en1.line,l),'the player line shows its '+l+' row ('+s.line+')');
  assert.equal(s.card,row(en1.card,l),'and the card shows its '+l+' row ('+s.card+')');
}
await lang('en');
const back=await st();
assert.equal(back.box,en1.box,'switching back shows the English sentence again ('+back.box+')');
assert.equal(back.line,en1.line,'on the player line too ('+back.line+')');
// The empty-body family, on the last of two rows, which is the sentence round 9055 added.
await playRow(1);
await p.waitForFunction(()=>/came back empty/i.test(document.getElementById('mediaQueueMsg347').textContent),null,{timeout:25000});
await p.waitForTimeout(1400);
const en2=await st();
assert.match(en2.box,/came back empty/,'the box describes the empty body in English ('+en2.box+')');
assert.match(en2.box,/earlier link/,'and the last-row offer is the one round 9055 wrote ('+en2.box+')');
for(const l of ['hi','gu']){
  await lang(l);
  const s=await st();
  assert.equal(s.box,row(en2.box,l),'the box shows its '+l+' row for the empty body on the last row ('+s.box+')');
  assert.equal(s.line,row(en2.line,l),'the player line shows its '+l+' row ('+s.line+')');
  assert.equal(s.card,row(en2.card,l),'and the card shows its '+l+' row ('+s.card+')');
}
console.log('round 9058 ok, console errors:',errors.length);
});
