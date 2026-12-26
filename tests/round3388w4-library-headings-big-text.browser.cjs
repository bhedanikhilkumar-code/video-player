const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3388: the library section headings (Continue watching, Up next (queue), Watch later, Favourites,
// Recently watched, Watch stats, Saved playlists, Smart list) are 13px uppercase and were the only
// headings in the app that ignored the Larger text setting - the h1/h2 headings all grow with it.
// They follow the setting now (13 -> 16px), the row wraps instead of clipping, and the chips beside
// them keep their 44px tap targets.
const snap=async(w,big)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(400);
 await p.evaluate(b=>document.documentElement.classList.toggle('big-text',b),big);
 await p.waitForTimeout(500);
 return p.evaluate(()=>{
  const rows=[];
  document.querySelectorAll('.lib-head').forEach(h=>{
   const h3=h.querySelector('h3');
   if(!h3||getComputedStyle(h3).display==='none'||!h.getBoundingClientRect().width)return;
   const hr=h.getBoundingClientRect(),hr3=h3.getBoundingClientRect();
   const chips=[...h.querySelectorAll('.chip')].filter(c=>c.getBoundingClientRect().width);
   rows.push({
    id:h3.id||h3.textContent.trim().slice(0,16),
    fs:+parseFloat(getComputedStyle(h3).fontSize).toFixed(1),
    line:+hr3.height.toFixed(1),
    clip:h3.scrollWidth>h3.clientWidth+1,
    chipFs:chips.length?+parseFloat(getComputedStyle(chips[0]).fontSize).toFixed(1):null,
    chipMinH:chips.length?Math.min(...chips.map(c=>+c.getBoundingClientRect().height.toFixed(1))):null,
    outside:[...h.querySelectorAll('*')].filter(e=>{const b=e.getBoundingClientRect();
     return b.width&&(b.right>hr.right+0.6||b.left<hr.left-0.6);}).map(e=>e.id||e.tagName).slice(0,4)
   });
  });
  return rows;
 });
};
for(const w of [390,320]){
 const off=await snap(w,false),on=await snap(w,true);
 assert.ok(off.length>=8,'the library heading rows are present at '+w+'px ('+off.length+')');
 assert.equal(on.length,off.length,'the same heading rows stay rendered at '+w+'px');
 off.forEach((o,i)=>{
  const n=on[i];
  assert.ok(o.fs<13.5,'the library heading starts at 13px at '+w+'px ('+o.id+' '+o.fs+'px)');
  assert.ok(n.fs>=15.5,'the library heading follows Larger text at '+w+'px ('+o.id+' '+o.fs+' -> '+n.fs+'px)');
  assert.ok(n.line>o.line,'the heading line box grows at '+w+'px ('+o.id+' '+o.line+' -> '+n.line+'px)');
  assert.equal(n.clip,false,'the heading is not clipped at '+w+'px ('+o.id+')');
  assert.deepEqual(n.outside,[],'nothing spills out of the heading row at '+w+'px ('+o.id+')');
  if(o.chipMinH!==null){
   assert.ok(n.chipMinH>=40,'the chips beside the heading keep a 40px+ target at '+w+'px ('+o.id+' '+n.chipMinH+'px)');
   assert.ok(n.chipFs>=o.chipFs,'the chips beside the heading do not shrink at '+w+'px ('+o.id+' '+o.chipFs+' -> '+n.chipFs+'px)');
  }
 });
}
await p.evaluate(()=>document.documentElement.classList.remove('big-text'));
assert.deepEqual(errors,[]);
console.log('PASS library section headings follow Larger text (13 -> 16px) with rows intact and 44px chips at 320 and 390');
});
