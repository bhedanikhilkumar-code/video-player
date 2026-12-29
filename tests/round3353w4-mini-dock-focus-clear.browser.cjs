const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// The docked mini player is a fixed box in the bottom corner. Put it up the way the app does
// (car/audio mode forces the dock), park a control behind it, then focus that control the way
// Tab or an anchor jump would and check the page makes room for it.
const dockUp=()=>p.evaluate(()=>{window.__vpCarVideo432=true;window.dispatchEvent(new Event('scroll'));
 return new Promise(r=>setTimeout(()=>{const d=document.getElementById('playerDock').getBoundingClientRect();
  r({top:Math.round(d.top),left:Math.round(d.left),bottom:Math.round(d.bottom),right:Math.round(d.right),
     miniOn:document.documentElement.classList.contains('mini-on')});},600));});
const SEL=['#ssSave','#libScope button[data-scope="hist"]','#plName'];
for(const [w,h,tag] of [[390,844,'phone'],[1280,900,'desktop']]){
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(300);
 const dock=await dockUp();
 assert.ok(dock.miniOn,'the mini player is docked on the '+tag);
 for(const sel of SEL){
  const r=await p.evaluate(([s,top])=>{
   const e=document.querySelector(s); if(!e||!e.getBoundingClientRect().height) return {skip:true};
   // park it just under the dock, scrolling whichever box holds it (the sidebar scrolls
   // on its own on a desktop)
   var box=null,n=e.parentElement;
   while(n&&n!==document.body){var st=getComputedStyle(n);
    if(/(auto|scroll)/.test(st.overflowY)&&n.scrollHeight>n.clientHeight+1){box=n;break;} n=n.parentElement;}
   var delta=e.getBoundingClientRect().top-(top+20);
   if(box) box.scrollTop+=delta; else window.scrollTo(0,Math.max(0,scrollY+delta));
   const before=e.getBoundingClientRect();
   e.blur(); e.focus();
   const after=e.getBoundingClientRect();
   const d=document.getElementById('playerDock').getBoundingClientRect();
   const overlaps=(q,dd)=>q.bottom>dd.top+0.5&&q.top<dd.bottom&&q.right>dd.left&&q.left<dd.right;
   return {beforeBottom:Math.round(before.bottom),afterBottom:Math.round(after.bottom),dockTop:Math.round(d.top),
    wasBehind:overlaps(before,d),nowBehind:overlaps(after,d)};
  },[sel,dock.top]);
  if(r.skip) continue;
  assert.ok(r.wasBehind,'the test parked '+sel+' behind the dock on the '+tag+' ('+r.beforeBottom+' vs '+r.dockTop+')');
  assert.equal(r.nowBehind,false,'focusing '+sel+' moves it out from behind the dock on the '+tag+' ('+r.beforeBottom+' -> '+r.afterBottom+', dock top '+r.dockTop+')');
 }
 await p.evaluate(()=>{window.__vpCarVideo432=false;window.dispatchEvent(new Event('scroll'));});
 await p.waitForTimeout(300);
}
assert.deepEqual(errors,[]);
console.log('PASS focus is moved clear of the docked mini player');
});
