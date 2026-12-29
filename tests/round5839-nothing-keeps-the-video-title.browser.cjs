const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5839: the reverse of 5831. A YouTube video is selected and its title arrives, then a local file
// is picked - nothing on the surface may still name the video. The only places allowed to are the
// history and recent lists, which are records of what was played rather than claims about the source.
// The title is served from a stubbed oembed answer so the check does not depend on the network; the
// path under test is the app's own fetch-into-#infoTitle, not youtube's availability.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-title5839-'));
const bad=path.join(dir,'broken.mp4');
fs.writeFileSync(bad,'not media\n');
const TITLE='Fixture Video Title';
await c.route('**/oembed**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({title:TITLE,author_name:'Fixture Channel'})}));
const names=()=>p.evaluate(t=>{const out=[];document.querySelectorAll('body *').forEach(el=>{if(el.children.length)return;if(!new RegExp(t).test(el.textContent||''))return;const r=el.getBoundingClientRect();if(r.width===0||r.height===0)return;let n=el,path=[];for(let i=0;i<8&&n;i++){path.push((n.tagName||'')+(n.id?'#'+n.id:''));n=n.parentElement;}out.push(path.join('<'));});return {hits:out,info:(document.getElementById('infoTitle')||{}).textContent};},TITLE);
await p.fill('#linkInput','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
await p.evaluate(()=>document.getElementById('loadBtn').click());
await p.waitForFunction(t=>new RegExp(t).test(document.getElementById('infoTitle').textContent),TITLE,{timeout:15000});
const a=await names();
assert.equal(a.info,TITLE,'the video title arrives and is shown');
assert.ok(a.hits.some(h=>/infoTitle/.test(h)),'the info card carries the title while the video is the source');
await p.setInputFiles('#lpFile',[bad]);
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:15000});
await p.waitForTimeout(500);
const b=await names();
assert.equal(b.info,'broken.mp4','the info card now names the file');
const stray=b.hits.filter(h=>!/#recentRow|#histList/.test(h));
assert.deepEqual(stray,[],'nothing else on screen still names the video ('+JSON.stringify(stray)+')');
const card=await p.evaluate(()=>({open:document.getElementById('localRecovery346').open,msg:document.getElementById('recoveryMsg346').textContent.trim()}));
assert.equal(card.open,true,'the file failure opens the local recovery card');
assert.match(card.msg,/not a video or audio file/,'and the card speaks about the file');
});
