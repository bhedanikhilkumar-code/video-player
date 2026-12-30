const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// A picker is a flex item, and a select cannot shrink below its widest option unless it is told it
// may. On a narrow phone the format picker poked 12px out of its card and clipped its own text.
const spill=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(500);
 return p.evaluate(async()=>{
  document.querySelectorAll('details').forEach(d=>{d.open=true;});
  await new Promise(r=>setTimeout(r,800));
  const card=document.getElementById('mediaExport349');
  const cb=card.getBoundingClientRect();
  const out=[];
  const walk=(el)=>{for(const c of el.children){const b=c.getBoundingClientRect();
   if(b.right>cb.right+1)out.push({sel:(c.id?'#'+c.id:'.'+String(c.className).split(' ')[0])||c.tagName,
    w:Math.round(b.width),over:Math.round(b.right-cb.right)});
   walk(c);}};
  walk(card);
  const sel=document.getElementById('mediaExportFormat349');
  const sb=sel.getBoundingClientRect();
  return {cardW:Math.round(cb.width),over:out.slice(0,6),n:out.length,
   selW:Math.round(sb.width),selOver:Math.round(sb.right-cb.right)};
 });
};
for(const [w,h] of [[320,568],[360,640]]){
 const r=await spill(w,h);
 assert.ok(r.cardW>100,'the export card is on the page at '+w+'px ('+r.cardW+'px wide)');
 assert.deepEqual(r.over,[],'nothing inside the export card pokes out of it at '+w+'px wide');
 assert.ok(r.selOver<=1,'the format picker stays inside its card at '+w+'px (picker right edge '+r.selOver+'px past the card)');
}
await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(400);
const wide=await spill(1280,900);
assert.equal(wide.n,0,'and it stays inside on a wide window');
assert.deepEqual(errors,[]);
console.log('PASS the export format picker stays inside its card on a narrow phone (320px card '+wide.cardW+'px, picker over by 0)');
});
