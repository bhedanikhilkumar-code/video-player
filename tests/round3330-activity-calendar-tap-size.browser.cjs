const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 8417 restatement: the day grid's own box, not the document. documentElement.scrollWidth on this page is always
// wider than the screen because #featNav is a horizontal scroller and body has overflow-x: clip, so it never described
// the calendar. This measures the grid's right edge against the viewport and its own content against its own box, at
// 390 and 320; the page-level claim belongs to round 8417 and is not repeated here.
const read=()=>p.evaluate(()=>{
 const d=[...document.querySelectorAll('#acGrid .ac-d')];
 const r=d.map(x=>x.getBoundingClientRect());
 const g=document.getElementById('acGrid'),gr=g?g.getBoundingClientRect():null;
 return {n:d.length,minH:Math.round(Math.min(...r.map(x=>x.height))*10)/10,minW:Math.round(Math.min(...r.map(x=>x.width))*10)/10,
  gridL:gr?Math.round(gr.left):0,gridR:gr?Math.round(gr.right):0,gridSW:g?g.scrollWidth:0,gridCW:g?g.clientWidth:0,innerW:innerWidth};
});
let phone=null;
for(const w of [390,320]){
 await p.setViewportSize({width:w,height:844});
 await p.waitForTimeout(300);
 await p.evaluate(()=>{const c=document.getElementById('actCalCard');if(c){c.open=true;c.dispatchEvent(new Event('toggle'));}});
 await p.waitForTimeout(300);
 phone=await read();
 assert.ok(phone.n>=28,'the month renders its days at '+w+'px ('+phone.n+')');
 assert.ok(phone.minH>=44,'every day cell is at least 44px tall on a '+w+'px phone, the size a thumb can hit ('+phone.minH+'px)');
 assert.ok(phone.gridL>=-0.5&&phone.gridR<=phone.innerW,'the day grid stays inside the '+w+'px screen ('+phone.gridL+'..'+phone.gridR+' of '+phone.innerW+')');
 assert.ok(phone.gridSW<=phone.gridCW+1,'the day grid does not overflow its own box at '+w+'px ('+phone.gridSW+' in '+phone.gridCW+')');
}
await p.setViewportSize({width:1280,height:900});
await p.waitForTimeout(400);
const wide=await read();
assert.ok(wide.minH<44,'the desktop calendar keeps its compact cells ('+wide.minH+'px)');
assert.deepEqual(errors,[]);
console.log('PASS phone day cells are '+phone.minH+'px tall and the desktop stays at '+wide.minH+'px');
});
