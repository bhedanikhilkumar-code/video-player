const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3453: the sticky feature band swallowed the tap meant for the queue editor's row buttons.
// The band floats over the top of the page, and the global [id] clearance (scroll-margin-top:
// var(--nav-clearance)) is what keeps an element from being scrolled to underneath it. The editor's
// rows are built in script with data attributes instead of ids, so they never got that clearance:
// anything that scrolled a row to the top edge (Tab, find, an anchor jump, a scripted scroll) parked it
// under the band, and the band's own chip took the click. Round 443's queue-editor test caught it as a
// click timeout on "Move file earlier".
await p.setViewportSize({width:390,height:844});
await p.setInputFiles('#lpFile',[fx.clip('sample.mp4', 5),fx.clip('second-file.mp4', 5),fx.clip('long.mp4', 20)]);
await p.waitForTimeout(1500);
await p.evaluate(()=>{const d=document.getElementById('localQueueEditor443');if(d)d.open=true;});
await p.waitForFunction(()=>document.querySelectorAll('#lqeList443 [data-lqe-action]').length>0);
const settle=async()=>{await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
const CONTROLS=[['move earlier','[data-lqe-index="2"][data-lqe-action="up"]'],
 ['move later','[data-lqe-index="0"][data-lqe-action="down"]'],
 ['remove','[data-lqe-index="1"][data-lqe-action="remove"]'],
 ['the editor summary','#localQueueEditor443 > summary'],
 ['Undo','#lqeUndo443']];
// 1. Whatever scrolls a control to the top edge, it stops at the band, not under it.
const topEdge=sel=>p.evaluate(s=>{
 const band=document.getElementById('featBand'),el=document.querySelector(s);
 el.scrollIntoView({block:'start',behavior:'instant'});
 const br=band.getBoundingClientRect(),r=el.getBoundingClientRect();
 return {bandBottom:Math.round(br.bottom),top:Math.round(r.top)};
},sel);
for(const [label,sel] of CONTROLS){
 await settle();
 const m=await topEdge(sel);
 assert.ok(m.top>=m.bandBottom,label+' is scrolled to underneath the feature band: its top is '+m.top+' and the band ends at '+m.bandBottom);
}
// 2. The reader's tap that round 443 could not perform: it lands and the order changes.
const before=await p.evaluate(()=>window.vpLocalPlan276().files.map(f=>f.name));
await p.locator('[data-lqe-index="2"][data-lqe-action="up"]').click({timeout:5000});
const after=await p.evaluate(()=>window.vpLocalPlan276().files.map(f=>f.name));
assert.deepEqual(after,[before[0],before[2],before[1]],'the move-up tap did not reach the editor');
// 3. Same clearance on the narrowest phone, where the band is tallest against the card.
await p.setViewportSize({width:320,height:568});await p.waitForTimeout(400);
for(const [label,sel] of [CONTROLS[0],CONTROLS[4]]){
 await settle();
 const m=await topEdge(sel);
 assert.ok(m.top>=m.bandBottom,'320px: '+label+' sits under the band (top '+m.top+', band ends '+m.bandBottom+')');
}
console.log('PASS: queue editor row buttons, summary and Undo keep the feature band\'s clearance at 390px and 320px, the band takes none of their taps, and the move-up click reorders the queue.');
});
