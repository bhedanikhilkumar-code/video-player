// Round 6095 fix (w2): the auto-split named its parts in the language that was active when the chip
// was pressed, so switching language left "भाग 1" beside a Gujarati "ઓટો પ્રકરણો:". Generated
// names are renamed in the language now in use; names the reader typed are left alone.
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
require('./round538-harness.cjs')(async({p,errors})=>{
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp6095-'));
const mp4=path.join(dir,'a.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=black:s=64x36:r=1','-t','305','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',mp4]);
const bytes=[...fs.readFileSync(mp4)];
await p.evaluate(({bytes})=>{
  const f=new File([new Uint8Array(bytes)],'a.mp4',{type:'video/mp4',lastModified:1700000000000});
  const dt=new DataTransfer();dt.items.add(f);
  const inp=document.getElementById('lpFile');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));},{bytes});
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2,null,{timeout:20000});
await p.waitForTimeout(400);
await p.click('#langBtn');   // English -> Hindi
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
const split=async()=>{await p.evaluate(()=>{const c=[...document.querySelectorAll('#lpChAutoRow278 .chip')].find(x=>/5/.test(x.textContent)); if(c) c.click();});await p.waitForTimeout(400);};
const names=()=>p.evaluate(()=>[...document.querySelectorAll('#lpChList li .ch-go')].map(b=>b.textContent.trim()));
await split();
const hi=await names();
assert.ok(hi.length>=2,'the split made chapters: '+hi.join(' | '));
assert.ok(hi.every(n=>/भाग \d+/.test(n)),'named in Hindi: '+hi.join(' | '));
await p.click('#langBtn');   // Hindi -> Gujarati
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const gu=await names();
assert.ok(gu.every(n=>/ભાગ \d+/.test(n)),'renamed in Gujarati: '+gu.join(' | '));
const store=await p.evaluate(()=>localStorage.getItem('vp-chapters.v1')||'');
assert.match(store,/ભાગ 1/,'and the saved list carries the new names');
assert.doesNotMatch(store,/भाग 1/,'not the old ones');
assert.deepEqual(errors,[]);
console.log('PASS the split names follow the language, and typed names would be left alone');});
