const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3394: the stats charts are the only place the app draws text below 12px (9-11px axis labels),
// and none of it followed the Larger text setting - the weekday and hour names stayed tiny on a page
// that had grown, and two of the charts pinned the size inline so no rule could reach them. All six
// charts scale now, each stays inside itself, and the page stays screen-wide.
const CHARTS=['statsDays','statsWday','statsHours','statsCal','wdBars','wkBars'];
const seed=()=>p.evaluate(()=>{
 const days={},now=new Date();
 for(let i=0;i<40;i++){
  const d=new Date(now.getTime()-i*86400000);
  days[d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')]=1800+(i%5)*600;
 }
 localStorage.setItem('vp-stats.v1',JSON.stringify({total:3600,plays:3,videos:{},days}));
});
const read=async(w,big)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(400);
 await p.evaluate(b=>document.documentElement.classList.toggle('big-text',b),big);
 await p.waitForTimeout(500);
 const rows=await p.evaluate((ids)=>ids.map(id=>{
  const bars=document.getElementById(id);
  if(!bars)return {id,missing:true};
  const spans=[...bars.querySelectorAll('span')].filter(s=>s.textContent.trim());
  const el=spans[0]||bars.querySelector('.stats-cal-wd');
  if(!el)return {id,missing:true};
  return {id,fs:+parseFloat(getComputedStyle(el).fontSize).toFixed(1),
   over:bars.scrollWidth>bars.clientWidth+1,vis:!!bars.getBoundingClientRect().width};
 }),CHARTS);
 return {rows,docOver:await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)};
};
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(500);
await seed();
await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
for(const w of [390,320]){
 const off=await read(w,false),on=await read(w,true);
 off.rows.forEach((o,i)=>{
  const n=on.rows[i];
  assert.ok(!o.missing&&o.vis,'the '+o.id+' chart is drawn at '+w+'px');
  assert.ok(o.fs<11.5,'the '+o.id+' labels start at 9-11px at '+w+'px ('+o.fs+'px)');
  assert.ok(n.fs>o.fs,'the '+o.id+' labels follow Larger text at '+w+'px ('+o.fs+' -> '+n.fs+'px)');
  assert.ok(n.fs>=12,'the '+o.id+' labels reach a readable size at '+w+'px ('+n.fs+'px)');
  assert.equal(n.over,false,'the '+o.id+' chart keeps its labels inside itself at '+w+'px');
 });
 assert.equal(on.docOver,0,'the page stays screen-wide with larger chart labels at '+w+'px');
}
await p.evaluate(()=>document.documentElement.classList.remove('big-text'));
assert.deepEqual(errors,[]);
console.log('PASS all six stats chart label groups follow Larger text (9-11 -> 12-13px) without overflowing at 320 and 390');
});
