const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3387: the docked mini player ignored the Larger text setting. #miniTitle stayed 12.5px and the
// #miniTime read-out stayed 13.3px while the rest of the app grew, so the only place the video name and
// the remaining time are shown stayed the smallest text on the phone. Both follow the setting now, and
// the two-row dock keeps its height and stays inside itself.
const openDock=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(400);
 await p.evaluate(()=>{window.__vpCarVideo432=true;window.dispatchEvent(new Event('scroll'));});
 await p.waitForFunction(()=>{const d=document.getElementById('playerDock');return d&&d.classList.contains('is-mini');},null,{timeout:6000});
 await p.waitForTimeout(700);
 await p.evaluate(()=>{
  const d=document.getElementById('playerDock');if(d)d.classList.remove('mini-cmp455');
  const t=document.getElementById('miniTitle');if(t)t.textContent='Episode 12 - the long interview about sound design and mixing';
  const tm=document.getElementById('miniTime');if(tm){tm.hidden=false;tm.textContent='12:34';}
 });
 await p.waitForTimeout(250);
};
const read=async(big)=>{
 await p.evaluate(b=>document.documentElement.classList.toggle('big-text',b),big);
 await p.waitForTimeout(400);
 return p.evaluate(()=>{
  const dock=document.getElementById('playerDock'),dr=dock.getBoundingClientRect();
  const t=document.getElementById('miniTitle'),tm=document.getElementById('miniTime');
  const tr=t.getBoundingClientRect();
  const outside=[];
  dock.querySelectorAll('*').forEach(e=>{const r=e.getBoundingClientRect();
   if(r.width&&(r.right>dr.right+0.6||r.left<dr.left-0.6))outside.push(e.id||e.tagName);});
  return {titleFs:+parseFloat(getComputedStyle(t).fontSize).toFixed(1),
   timeFs:+parseFloat(getComputedStyle(tm).fontSize).toFixed(1),
   titleLine:+tr.height.toFixed(1),dockH:+dr.height.toFixed(1),outside:outside.slice(0,6)};
 });
};
for(const [w,h] of [[390,844],[320,640]]){
 await openDock(w,h);
 const off=await read(false),on=await read(true);
 assert.ok(off.titleFs<13.5,'the mini title starts small at '+w+'px ('+off.titleFs+'px)');
 assert.ok(on.titleFs>=15.5,'the docked video title follows Larger text at '+w+'px ('+off.titleFs+' -> '+on.titleFs+'px)');
 assert.ok(on.titleLine>off.titleLine,'the title line box grows at '+w+'px ('+off.titleLine+' -> '+on.titleLine+'px)');
 assert.ok(on.timeFs>=14,'the docked time read-out follows Larger text at '+w+'px ('+off.timeFs+' -> '+on.timeFs+'px)');
 assert.ok(on.dockH-off.dockH<=6,'the two-row dock keeps its height at '+w+'px ('+off.dockH+' -> '+on.dockH+'px)');
 assert.deepEqual(on.outside,[],'docked controls stay inside the dock at '+w+'px');
 await p.evaluate(()=>document.documentElement.classList.remove('big-text'));
}
assert.deepEqual(errors,[]);
console.log('PASS mini dock title and time follow Larger text (12.5/13.3px -> 16/14px) without growing the dock at 320 and 390');
});
