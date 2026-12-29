const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13224 (w17): the split that shows the end of a clamped title used to land on a 250 ms timer, and on this page
// a 250 ms timer is starved - the app blocks the main thread for 6-9 s at a time - so the clamped title stayed on screen
// for the whole block (8.7 s and 9.3 s on Continue, 5.4 s on Watch stats, 6.6-7.4 s on Remembered) and some rows never
// split at all. The fit runs once per frame now. This guard does not wait for the split and then read it - that would pass
// on the bug. It watches the row once per frame and fails if the clamped title is ever still there at the start of a
// frame after the one the row first appeared in, which is what it means for a frame to have painted it. It also proves
// the pump goes idle: after the last row splits it must ask for no frame and keep no timer, because a frame loop that
// runs forever on a page people leave open all day is a worse bug than a late split.
await p.setViewportSize({width:320,height:640});
const base='बहुत लंबा शीर्षक जो पहले दो सौ चालीस अक्षरों तक बिल्कुल एक जैसा है और अंत में अलग होता है '.repeat(3);
const A=base.slice(0,240)+' भाग एक', B=base.slice(0,240)+' भाग दो';
await c.addInitScript((d)=>{try{
  localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-library.v1',JSON.stringify({hist:[
    {id:'aaaaaaaaaaa',title:d.a,t:3754,dur:8100},
    {id:'bbbbbbbbbbb',title:d.b,t:900,dur:1800},
    {id:'ccccccccccc',title:'Short one',t:60,dur:600}],favs:[],later:[],queue:[]}));
  localStorage.setItem('vp-stats.v1',JSON.stringify({total:1200,plays:6,videos:{
    aaaaaaaaaaa:{secs:600,plays:3,title:d.a},
    bbbbbbbbbbb:{secs:600,plays:2,title:d.b},
    ccccccccccc:{secs:60,plays:1,title:'Short one'}}}));
  localStorage.setItem('vp-vmem.v1',JSON.stringify({
    aaaaaaaaaaa:{speed:1.5,vol:0.8,cc:true},
    bbbbbbbbbbb:{speed:1.25,vol:0.6,intro:5},
    ccccccccccc:{speed:2}}));
}catch(e){}
// The instrument: one sample per frame, per ELEMENT (a rebuilt row is a new element, and a row index cannot tell a new row
// that split at once from an old one that stayed clamped). A row's title is counted as painted-clamped only if the clamped
// form is still there at the start of a frame after the one the row first appeared in: the app's own fit runs in a frame
// callback, after this sample and before the paint, so a row split in its first frame never counts.
window.__flash={els:{},seq:0,frame:0,appRaf:0};
(function(){
  var nativeRaf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=function(cb){window.__flash.appRaf++;return nativeRaf(cb);};
  var lists=['#continueList','#statsList','#vmemList280'];
  function snap(){
    // A row that was rebuilt away is not a row that failed to split: the app replaces these lists, and the element that
    // left the document can no longer be fitted. What matters for it is whether it painted its clamped title while it was
    // there, which is recorded separately.
    Object.keys(window.__flash.els).forEach(function(id){var e=window.__flash.els[id];if(e.el&&!e.el.isConnected)e.gone=true;});
    lists.forEach(function(sel){
      var list=document.querySelector(sel); if(!list) return;
      var rows=list.querySelectorAll('button.lib-open');
      for(var i=0;i<rows.length;i++){
        var b=rows[i];var box=b.querySelector('span');var sp=box&&box.children[0];
        if(!sp||(sp.textContent||'').length<80) continue;
        var id=sp.__fid||(sp.__fid=++window.__flash.seq);
        var r=sp.getBoundingClientRect();
        var vis=r.height>0&&r.width>0;
        var split=sp.classList.contains('lib-t-split');
        var rec=window.__flash.els[id]||(window.__flash.els[id]={sel:sel,el:sp,first:window.__flash.frame,clamped:0,painted:false,splitFrame:null,lastClamped:-1,gone:false});
        if(!sp.isConnected) rec.gone=true;
        if(vis&&!split){
          rec.clamped++;
          if(rec.lastClamped>=0&&rec.lastClamped<window.__flash.frame) rec.painted=true;
          rec.lastClamped=window.__flash.frame;
        }
        if(split&&rec.splitFrame===null) rec.splitFrame=window.__flash.frame;
      }
    });
  }
  (function tick(){ window.__flash.frame++; snap(); nativeRaf(tick); })();
})();
},{a:A,b:B});
await boot();
await p.waitForFunction(()=>document.querySelectorAll('#continueList button.lib-open').length>0,null,{timeout:60000});
// The Remembered list is painted while its panel is closed, so it is the panel that gives it a box: wait for its rows to
// exist before opening, and open after they do. A panel the app re-hides is named as its own failure below, because a row
// with no box is a row that cannot split, and that must not read as a row that failed.
await p.waitForFunction(()=>document.querySelectorAll('#vmemList280 button.lib-open').length>0,null,{timeout:60000}).catch((e) => { throw new Error('round13224-no-row-paints-its-clamped-title: the library list never showed an openable row within its timeout - the rows this guard measures are read from that list, so a timeout here is the finding, not a slow box: ' + e.message); });
await p.waitForTimeout(600);
await p.evaluate(()=>{const ctl=document.getElementById('controls');if(ctl){ctl.hidden=false;ctl.style.display='block';}});
await p.waitForTimeout(2500);
const openNow=await p.evaluate(()=>{const ctl=document.getElementById('controls');return !ctl||ctl.hidden===false;});
assert.ok(openNow,'the controls panel is still open when the rows are read, so every row has a box to split in');
const r=await p.evaluate(()=>({els:window.__flash.els,stats:window.__vpFitStats13224?window.__vpFitStats13224():null,appRaf:window.__flash.appRaf,frames:window.__flash.frame}));
const bySel={};
Object.keys(r.els).forEach(k=>{const e=r.els[k];(bySel[e.sel]=bySel[e.sel]||[]).push(e);});
const lists=['#continueList','#statsList','#vmemList280'];
lists.forEach((sel)=>{
  const els=bySel[sel]||[];
  const split=els.filter(e=>e.splitFrame!==null);
  assert.ok(els.length>0,sel+' rows with a long title were seen by the instrument ('+els.length+')');
  assert.ok(split.length>0,sel+': the instrument saw a row split, so it can see the thing it measures ('+split.length+' of '+els.length+')');
  const painted=els.filter(e=>e.painted);
  assert.equal(painted.length,0,sel+': no row painted its clamped title before the split (painted '+painted.length+' of '+els.length+', clamped frames seen '+painted.map(e=>e.clamped).join(',')+')');
  const never=els.filter(e=>e.splitFrame===null&&!e.gone);
  assert.equal(never.length,0,sel+': every long title that is still on screen ended up split, none was left clamped ('+never.length+' left of '+els.length+')');
});
// The pump must go quiet. A fit that never ran would also leave the counter still, so it is checked that it ran at all.
const s1=await p.evaluate(()=>window.__vpFitStats13224());
await p.waitForTimeout(900);
const s2=await p.evaluate(()=>({s:window.__vpFitStats13224(),appRaf:window.__flash.appRaf}));
assert.ok(s1&&s2.s,'the pump reports its own state');
assert.ok(s1.requested>0,'the pump asked for a frame at least once ('+s1.requested+')');
assert.equal(s1.pending,0,'nothing is still waiting to be fitted ('+s1.pending+')');
assert.equal(s2.s.pending,0,'and nothing is waiting a second later either ('+s2.s.pending+')');
assert.equal(s2.s.requested,s1.requested,'the pump asks for no frame once nothing is pending ('+s1.requested+' then '+s2.s.requested+')');
assert.equal(s2.s.running,false,'no frame is outstanding');
assert.equal(s2.s.timer,false,'and the backstop timer is off, so nothing is ticking either');
console.log('PASS no row paints its clamped title, and the fit pump goes quiet when nothing is pending (app frame requests '+r.appRaf+' then '+s2.appRaf+')');
});
