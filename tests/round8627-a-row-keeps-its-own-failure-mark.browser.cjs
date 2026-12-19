const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8627: a row keeps its own failure mark. The mark used to belong to the selection rather than the row, so
// a file that failed lost its mark the moment another file loaded, and the link queue had no mark at all - a
// failing link was named by number in the queue card and nothing in the list said which link broke once the
// queue moved on. Both lists keep the mark per row now, and both clear it when that same row loads or plays.
// Driven, in both lists:
//   1. a broken file first in the queue is marked; loading the good file behind it leaves the broken row's mark
//      in place (this is the state that used to lose it) while the good row stays unmarked;
//   2. the file-error line and the card agree with the current row: the broken row is marked and the line is up
//      while it is current, and the line is gone when the good file is current - so the row mark and the line
//      cannot drift apart;
//   3. a queued link that 404s is marked, its neighbour is not, and the mark survives the queue moving on;
//   4. that same link, now serving a real clip, plays and its mark clears - a mark that only ever gets added
//      would be a list of everything that ever failed, which is worse than none.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8627-'));
const good=path.join(dir,'good.mp4'), bad=path.join(dir,'broken.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','6','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',good]);
fs.writeFileSync(bad,Buffer.from('this is not a video at all'));
const clip=fs.readFileSync(good);
let linkBroken=true;
await c.route('**/flaky.mp4',r=>r.fulfill({status:linkBroken?404:200,headers:{'content-type':linkBroken?'text/plain':'video/mp4','cache-control':'no-store'},body:linkBroken?'no':clip}));
await c.route('**/other.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/plain','cache-control':'no-store'},body:'no'}));
const files=()=>p.evaluate(()=>({rows:[...document.querySelectorAll('#lpQueue li')].map(li=>({mark:!!li.querySelector('.file-fail'),
    name:(li.querySelector('.file-name')||{}).textContent||''})),
  fileErr:(()=>{const e=document.getElementById('lpFileErr');return e&&!e.hidden?e.textContent:'';})(),
  card:document.getElementById('recoveryMsg346').textContent.trim()}));
const links=()=>p.evaluate(()=>({rows:[...document.querySelectorAll('#mediaLinkQueueRows347 li')].map(li=>({mark:!!li.querySelector('.file-fail'),
    name:(li.querySelector('button[data-media-action="play"]')||{}).textContent||''})),
  qmsg:(document.getElementById('mediaQueueRecoveryMsg349')||{}).textContent||''}));
await p.setInputFiles('#lpFile',[bad,good]);
await p.waitForTimeout(900);
const picked=await files();
assert.equal(picked.rows[0].mark,true,'the broken file is marked ('+picked.rows[0].name+')');
assert.equal(picked.rows[1].mark,false,'the good file is not');
assert.ok(picked.fileErr.length>0,'the file-error line is up while the broken file is current');
await p.evaluate(()=>{const b=document.querySelector('#lpQueue button[data-file-index="1"]');if(b)b.click();});
await p.waitForTimeout(1200);
const moved=await files();
assert.equal(moved.rows[0].mark,true,'the broken row keeps its mark after another file loads ('+moved.rows[0].name+')');
assert.equal(moved.rows[1].mark,false,'and the good row stays unmarked');
assert.equal(moved.fileErr,'','the file-error line is gone while the good file is current');
assert.match(moved.card,/Playing this source|Ready to play/,'and the card names the good file as the one playing ('+moved.card+')');
await p.evaluate(()=>{const b=document.querySelector('#lpQueue button[data-file-index="0"]');if(b)b.click();});
await p.waitForTimeout(900);
const back=await files();
assert.equal(back.rows[0].mark,true,'the broken row is still marked when it is current again');
assert.ok(back.fileErr.length>0,'and the line is up with it, so the row and the line agree');
for(const u of ['https://q.test/flaky.mp4','https://q.test/other.mp4']){await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(300);}
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(900);
const linkFail=await links();
assert.equal(linkFail.rows[0].mark,true,'the failing link is marked ('+linkFail.rows[0].name+')');
assert.equal(linkFail.rows[1].mark,false,'the other link is not');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[1].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(900);
const both=await links();
assert.equal(both.rows[0].mark,true,'the first link keeps its mark after the queue moves on');
assert.equal(both.rows[1].mark,true,'and the second, which also failed, has its own');
linkBroken=false;
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.readyState>=1&&!v.error;},null,{timeout:20000});
await p.waitForTimeout(900);
const healed=await links();
assert.equal(healed.rows[0].mark,false,'a link that plays again loses its mark ('+healed.rows[0].name+')');
assert.equal(healed.rows[1].mark,true,'while the other failed link keeps its own');
console.log('round 8627 ok, console errors:',errors.length);
});
