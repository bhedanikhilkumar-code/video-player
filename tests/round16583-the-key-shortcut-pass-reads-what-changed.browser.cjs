// Round 16583 (worker 8): the key-shortcut pass reads what changed instead of the whole document on every mutation.
//
// Round 15461 (w16) marks every control that names its key with aria-keyshortcuts, and did it with a MutationObserver on
// the whole body that re-ran document.querySelectorAll("button, [role='button'], a[href]") on every mutation. The player
// reports its position about four times a second and every report mutates the page, so that pass walked 9,939 elements and
// 2,225 chips several times a second - measured 2026-12-30 at 320x568 with a link playing, 3,781 ms of a 5,000 ms window
// sat inside it (CDP profile) and the page spent the window in 190-300 ms frames.
//
// This guard counts the work itself - how many elements that one selector hands the pass after playback - because a frame
// count on this box swings with whatever else is landing (the same tree measured 27 and 82 long frames in one morning).
// The frame window is still measured and printed, so the number is in the log; the assertion is on the pass's own reading.
const assert=require('node:assert/strict');
const MAX_ELEMENTS=Number(process.env.VP_MAX_ELEMENTS||2000);
const SEL="button, [role='button'], a[href]";
require('./round538-harness.cjs')(async({p,origin})=>{
 const read=async(fn,label,ms)=>{
   let t; const limit=new Promise((_,rej)=>{t=setTimeout(()=>rej(new Error(label+' timed out after '+Math.round(ms/1000)+'s')),ms);});
   try { return await Promise.race([p.evaluate(fn),limit]); } finally { clearTimeout(t); }
 };
 // Count what the pass asks for, before any of the page's own script runs.
 await p.addInitScript((sel)=>{
   window.__pass={calls:0,els:0,biggest:0};
   const wrap=function(proto){
     const orig=proto.querySelectorAll;
     proto.querySelectorAll=function(s){
       const r=orig.call(this,s);
       if(s===sel){ window.__pass.calls++; window.__pass.els+=r.length; if(r.length>window.__pass.biggest) window.__pass.biggest=r.length; }
       return r;
     };
   };
   wrap(Document.prototype); wrap(Element.prototype);
 }, SEL);
 await require('./fake-player-iframe.cjs').install(p);
 await p.setViewportSize({width:320,height:844});
 await p.goto(origin+'/?cb=frames'+16583,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__vpMainOk325,null,{polling:250,timeout:60000});
 await p.fill('#linkInput','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
 await p.evaluate(()=>document.getElementById('loadBtn').click());
 await p.waitForFunction(()=>!!window.__vpIsPlaying&&window.__vpIsPlaying(),null,{polling:250,timeout:45000});
 await read(()=>{
   window.__lf=[];
   try { new PerformanceObserver(function(l){ l.getEntries().forEach(function(e){
     window.__lf.push({dur:Math.round(e.duration),block:Math.round(e.blockingDuration||0)});
   }); }).observe({entryTypes:['long-animation-frame']}); } catch(e) { window.__lfErr=String(e&&e.message||e); }
   window.__pass.calls=0; window.__pass.els=0; window.__pass.biggest=0;
 },'arm the window',40000);
 await p.waitForTimeout(5000);
 const m=await read(()=>{
   var n=window.__lf.length, block=0, worst=0;
   window.__lf.forEach(function(f){ block+=f.block; if(f.dur>worst) worst=f.dur; });
   return {frames:n,blocking:Math.round(block),worst:worst,err:window.__lfErr||null,calls:window.__pass.calls,els:window.__pass.els,biggest:window.__pass.biggest};
 },'read the window',60000);
 console.log('in a 5 s window after playback: '+m.frames+' long frames, '+m.blocking+' ms blocking, worst '+m.worst+
   ' ms; the key-shortcut pass asked for the control list '+m.calls+' time(s) and read '+m.els+' elements (largest list '+m.biggest+')');
 assert.ok(!m.err,'long-animation-frame entries are available ('+JSON.stringify(m)+')');
 assert.ok(m.els<=MAX_ELEMENTS,'the key-shortcut pass reads at most '+MAX_ELEMENTS+' elements in the 5 s window after playback ('+JSON.stringify(m)+')');
 // The a11y this pass carries must survive the change: every control whose own name names a key still declares it, and no
 // control declares a shortcut its name does not name.
 const a11y=await read(()=>{
   var re=/(?:with the|press)\s+`?([A-Za-z`])`?\s+key/i;
   var els=document.querySelectorAll("button, [role='button'], a[href]"), named=0, missing=[], marked=0, extra=[];
   for(var i=0;i<els.length;i++){
     var e=els[i];
     var name=(e.getAttribute("aria-label")||e.innerText||e.getAttribute("title")||"").trim();
     var mm=name?name.match(re):null;
     if(mm){ named++; if(e.getAttribute("aria-keyshortcuts")!==mm[1]) missing.push((e.id||e.className||e.tagName)+' wants '+mm[1]+' has '+e.getAttribute("aria-keyshortcuts")); }
     var ks=e.getAttribute("aria-keyshortcuts");
     if(ks){ marked++; if(!mm) extra.push((e.id||e.className||e.tagName)+' carries '+ks); }
   }
   return {named:named,missing:missing.slice(0,5),missingCount:missing.length,marked:marked,extra:extra.slice(0,5),extraCount:extra.length};
 },'read the key-shortcut pass',60000);
 console.log(a11y.named+' controls name a key and '+a11y.marked+' carry the attribute; '+a11y.missingCount+' missing, '+a11y.extraCount+' extra');
 assert.ok(a11y.named>0,'the page still has controls whose name names a key ('+JSON.stringify(a11y)+')');
 assert.equal(a11y.missingCount,0,'every control whose name names a key declares it ('+JSON.stringify(a11y)+')');
 assert.equal(a11y.extraCount,0,'no control carries a shortcut its own name does not name ('+JSON.stringify(a11y)+')');
 // A control that arrives with its key text, and one whose text is set after it is added, are both marked.
 const late=await read(async()=>{
   function mk(txt){ var b=document.createElement("button"); b.type="button"; if(txt) b.textContent=txt; document.body.appendChild(b); return b; }
   var a=mk("Hide with the ` key");
   var b=mk("Play");
   await new Promise(function(r){setTimeout(r,600);});
   var afterAdd=a.getAttribute("aria-keyshortcuts");
   b.firstChild.nodeValue="Pause with the p key";
   await new Promise(function(r){setTimeout(r,600);});
   var afterText=b.getAttribute("aria-keyshortcuts");
   a.remove(); b.remove();
   return {afterAdd:afterAdd,afterText:afterText};
 },'mark a control that arrives or gains its text later',60000);
 console.log('a control added with its key text declares '+late.afterAdd+'; one whose text is set afterwards declares '+late.afterText);
 assert.equal(late.afterAdd,'`','a control added with its key in its text declares the key ('+JSON.stringify(late)+')');
 assert.equal(late.afterText,'p','a control whose text names a key later declares it ('+JSON.stringify(late)+')');
 console.log('PASS round 16583: the key-shortcut pass reads only what changed, and every control still declares its key');
});
