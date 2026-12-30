const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3396: the app-colour swatches were 30px buttons - the only controls in the app under the 44px
// target everything else uses - and the "Bigger tap targets" option did not reach them. Each swatch
// keeps its 30px circle and gains a 44px tap area, so a thumb aimed at a colour hits that colour.
const openRow=async(w)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(300);
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1200);
 await p.evaluate(()=>{const b=document.querySelector('#help [aria-expanded="false"]');if(b)b.click();});
 await p.waitForTimeout(600);
 for(let i=0;i<3;i++){
  const ok=await p.evaluate(()=>{
   document.documentElement.style.scrollBehavior='auto';
   const row=document.getElementById('accentRow');
   const r=row.getBoundingClientRect();
   const y=Math.max(0,window.scrollY+r.top-window.innerHeight/2+r.height/2);
   window.scrollTo({top:y,behavior:'instant'});
   const r2=row.getBoundingClientRect();
   return r2.top>60&&r2.bottom<window.innerHeight-20;
  });
  await p.waitForTimeout(350);
  if(ok)break;
 }
};
const probe=()=>p.evaluate(()=>{
 const row=document.getElementById('accentRow');
 const dots=[...row.querySelectorAll('.accent-dot')];
 const hitOf=(x,y)=>{const e=document.elementFromPoint(x,y);return e||null;};
 const rows=dots.map(d=>{
  const r=d.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;
  const self=(x,y)=>{const e=hitOf(x,y);return !!(e&&(e===d||d.contains(e)));};
  const hit=d.querySelector('.accent-hit');
  const hr=hit?hit.getBoundingClientRect():null;
  return {box:[+r.width.toFixed(1),+r.height.toFixed(1)],
   hitBox:hr?[+hr.width.toFixed(1),+hr.height.toFixed(1)]:null,
   up:self(cx,cy-21),down:self(cx,cy+21),left:self(cx-21,cy),right:self(cx+21,cy),center:self(cx,cy)};
 });
 // the gap between two neighbouring swatches must land on one of them, never on bare background
 const a=dots[0].getBoundingClientRect(),b=dots[1].getBoundingClientRect();
 const midEl=hitOf((a.right+b.left)/2,a.y+a.height/2);
 const midOnDot=!!(midEl&&(midEl===dots[0]||midEl===dots[1]||dots[0].contains(midEl)||dots[1].contains(midEl)));
 const card=row.closest('.help-card').getBoundingClientRect();
 return {rows,midOnDot,rowOver:row.scrollWidth>row.clientWidth+1,cardRight:+card.right.toFixed(0),vw:window.innerWidth};
});
for(const w of [390,320]){
 await openRow(w);
 const o=await probe();
 assert.ok(o.rows.length>=7,'the app-colour row lists its swatches at '+w+'px ('+o.rows.length+')');
 o.rows.forEach((r,i)=>{
  assert.deepEqual(r.box,[30,30],'swatch '+i+' keeps its 30px circle at '+w+'px ('+r.box.join('x')+')');
  assert.ok(r.hitBox&&r.hitBox[0]>=44&&r.hitBox[1]>=44,'swatch '+i+' carries a 44px tap area at '+w+'px ('+(r.hitBox?r.hitBox.join('x'):'none')+')');
  assert.ok(r.center,'swatch '+i+' responds at its centre at '+w+'px');
  assert.ok(r.up,'swatch '+i+' responds 21px above its centre at '+w+'px');
  assert.ok(r.down,'swatch '+i+' responds 21px below its centre at '+w+'px');
  assert.ok(r.left,'swatch '+i+' responds 21px left of its centre at '+w+'px');
  assert.ok(r.right,'swatch '+i+' responds 21px right of its centre at '+w+'px');
 });
 assert.ok(o.midOnDot,'a tap between two swatches lands on a swatch at '+w+'px');
 assert.equal(o.rowOver,false,'the wider tap areas stay inside the swatch row at '+w+'px');
 assert.ok(o.cardRight<=o.vw,'the card stays inside the screen at '+w+'px ('+o.cardRight+' of '+o.vw+')');
}
assert.deepEqual(errors,[]);
console.log('PASS every app-colour swatch keeps its 30px circle with a 44px tap area, no gaps between swatches, at 320 and 390');
});
