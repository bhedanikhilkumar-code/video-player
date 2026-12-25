const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3414: the moving glass pill in the feature band was placed with the active chip's raw
// offsetLeft, which is measured in the band's scrolled content space. Once the active chip (Help)
// had been scrolled out of view, the pill was translated hundreds of pixels past the band, painting
// a stray pill in empty space and giving the whole page a horizontal scrollbar. At 1280x720 the
// document was 1960px wide in a 1280px viewport. The pill now subtracts the band's scroll and is
// clamped inside the visible band, so the page keeps its width and the pill still sits on its chip.
await p.setViewportSize({width:1280,height:720});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
try{await open();}catch(e){}
await p.waitForFunction(()=>document.getElementById('featBand')&&document.getElementById('featBand').classList.contains('nav-float'),null,{timeout:8000}).catch((e) => { throw new Error('round3414w4-feat-pill-containment: the feature pill never took its floating class within its timeout - the containment this guard measures is that state, so a timeout here is the finding, not a slow box: ' + e.message); });
// Round 3453: the pill slides to its chip over 480ms (transition: transform .48s, width .48s), and the
// active chip can move late, so a flat wait caught it mid-slide 5px short of the chip. Wait until the
// pill has actually stopped moving, then measure; the alignment assertions below are unchanged.
const atRest=async()=>{let prev='';for(let i=0;i<20;i++){const now=await p.evaluate(()=>{const pill=document.getElementById('featBand').querySelector('.fx-nav-pill');if(!pill)return '';const r=pill.getBoundingClientRect();return Math.round(r.left)+','+Math.round(r.width);});if(now&&now===prev)return;prev=now;await p.waitForTimeout(150);}};
await p.waitForTimeout(700);
await atRest();
const read=()=>p.evaluate(()=>{
 const nav=document.getElementById('featBand'),band=nav.querySelector('.feat-scroll'),pill=nav.querySelector('.fx-nav-pill');
 const act=nav.querySelector('.feat.active')||nav.querySelector('.feat');
 const nb=nav.getBoundingClientRect(),pb=pill.getBoundingClientRect(),ab=act.getBoundingClientRect();
 return {float:nav.classList.contains('nav-float'),doc:document.body.scrollWidth,iw:window.innerWidth,
  navLeft:Math.round(nb.left),navRight:Math.round(nb.right),pillLeft:Math.round(pb.left),pillRight:Math.round(pb.right),
  pillW:Math.round(pb.width),opacity:getComputedStyle(pill).opacity,
  actLeft:Math.round(ab.left),actRight:Math.round(ab.right),actTxt:act.textContent.trim(),
  scrollLeft:band?Math.round(band.scrollLeft):0,scrollable:band?band.scrollWidth-band.clientWidth:0};});
const inBand=(m,where)=>{assert.ok(m.pillRight<=m.navRight+1,where+': pill right '+m.pillRight+' stays inside the band right '+m.navRight);
 assert.ok(m.pillLeft>=m.navLeft-1,where+': pill left '+m.pillLeft+' stays inside the band left '+m.navLeft);};
const onChip=(m,where)=>{assert.ok(Math.abs(m.pillLeft-m.actLeft)<=2&&Math.abs(m.pillRight-m.actRight)<=2,
 where+': pill ['+m.pillLeft+','+m.pillRight+'] sits on the active chip ['+m.actLeft+','+m.actRight+']');};
const first=await read();
assert.ok(first.float,'the band is in its floating state with Help open');
assert.ok(first.scrollable>100,'the band really is scrolled out of view ('+first.scrollable+'px of travel, scrollLeft '+first.scrollLeft+')');
assert.ok(first.doc<=first.iw+1,'the page keeps its width with Help open: document '+first.doc+' in a '+first.iw+' viewport');
inBand(first,'scrolled to the active chip');
onChip(first,'scrolled to the active chip');
assert.equal(first.opacity,'1','the pill is visible over its chip');
// Scroll the band back to its start: the pill must follow the band instead of staying behind.
await p.evaluate(()=>{const b=document.getElementById('featBand').querySelector('.feat-scroll');b.scrollLeft=0;b.dispatchEvent(new Event('scroll'));});
await p.waitForTimeout(700);
const home=await read();
assert.equal(home.scrollLeft,0,'the band scrolled back to its start');
assert.ok(home.doc<=home.iw+1,'the page still keeps its width: document '+home.doc+' in a '+home.iw+' viewport');
inBand(home,'scrolled back to the start');
assert.deepEqual(errors,[]);
console.log('PASS The feature-band pill stays inside the band at every scroll position and the page keeps its width ('+first.doc+'px document in a '+first.iw+'px viewport)');
});
