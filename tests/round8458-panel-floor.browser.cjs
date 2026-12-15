const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,origin,errors})=>{
// Round 8458: the player's control panel (#controls) is hidden until a YouTube video mounts
// (app-1:7321), and every tap-target and contrast sweep before this one ran on a local file, where
// the panel never appears - so its 636 controls were never in any sweep. A deep link sets the video
// id without needing playback, which mounts the panel here. Round 8458 measured the panel at 390 and
// 320 wide in both themes and found it clean; this keeps it that way: nothing under the 24px floor,
// every visible control with a name, and a visible ring on every keyboard stop.
const NAME=`(function(){
  function textOf(n){ if(!n) return ''; if(n.nodeType===3) return n.textContent;
    if(n.getAttribute && n.getAttribute('aria-hidden')==='true') return '';
    var s=''; for(var i=0;i<n.childNodes.length;i++) s+=' '+textOf(n.childNodes[i]); return s; }
  return function(el){
    var lb=el.getAttribute('aria-labelledby');
    if(lb){ var t=lb.split(/\\s+/).map(function(i){return textOf(document.getElementById(i));}).join(' ').replace(/\\s+/g,' ').trim(); if(t) return t; }
    var al=el.getAttribute('aria-label'); if(al&&al.trim()) return al.trim();
    if(el.tagName==='INPUT'){
      if(el.labels&&el.labels.length){ var lt=Array.prototype.map.call(el.labels,textOf).join(' ').replace(/\\s+/g,' ').trim(); if(lt) return lt; }
      if(el.getAttribute('placeholder')) return el.getAttribute('placeholder').trim();
      return '';
    }
    var ti=el.getAttribute('title'); if(ti&&ti.trim()) return ti.trim();
    return textOf(el).replace(/\\s+/g,' ').trim();
  };
})()`;
await p.goto(origin+'/?v=dQw4w9WgXcQ',{waitUntil:'domcontentloaded',timeout:60000});
await p.waitForTimeout(3000);
const mounted=await p.evaluate(()=>{const c=document.getElementById('controls');
  return {hidden:c?c.hidden:null,vis:c?[...c.querySelectorAll('button,input,select,a[href],[role="button"],summary')].filter(e=>e.offsetParent).length:0};});
assert.equal(mounted.hidden,false,'the deep link mounts the panel (hidden='+mounted.hidden+')');
assert.ok(mounted.vis>600,'the mounted panel really holds its controls ('+mounted.vis+' visible)');
const sweep=async(width)=>p.evaluate(`(function(){
  var nameOf=${NAME};
  var panel=document.getElementById('controls');
  var els=[].slice.call(panel.querySelectorAll('button,input,select,a[href],[role="button"],summary')).filter(function(e){return e.offsetParent;});
  var floor=[],nameless=[];
  els.forEach(function(e){ var b=e.getBoundingClientRect();
    if(b.width<24||b.height<24) floor.push((e.id||nameOf(e).slice(0,14))+' '+b.width.toFixed(1)+'x'+b.height.toFixed(1));
    if(!nameOf(e)) nameless.push(e.id||e.tagName); });
  return {w:innerWidth,controls:els.length,floor:floor.slice(0,6),floorCount:floor.length,namelessCount:nameless.length,nameless:nameless.slice(0,6)};
})()`);
for(const w of [390,320]){
  await p.setViewportSize({width:w,height:844});
  await p.waitForTimeout(600);
  const r=await sweep(w);
  assert.equal(r.floorCount,0,'no control in the panel is under the 24px floor at '+w+'px ('+JSON.stringify(r.floor)+')');
  assert.equal(r.namelessCount,0,'every visible control in the panel has a name at '+w+'px ('+JSON.stringify(r.nameless)+')');
  console.log('  '+w+'px: '+r.controls+' visible controls, '+r.floorCount+' under 24px, '+r.namelessCount+' unnamed');
}
await p.setViewportSize({width:390,height:844});
// the panel repaints on a resize, so the walk starts only after the layout settles; focus is placed by
// pressing Tab from the document start until the panel is reached, because a span with role=button is
// not a focus target and the first control in the panel is one
await p.waitForTimeout(900);
const stops=[];let presses=0;
for(let i=0;i<240;i++){
  presses++;
  await p.keyboard.press('Tab');
  const s=await p.evaluate(()=>{const e=document.activeElement; if(!e||e===document.body) return null;
    const st=getComputedStyle(e),ow=parseFloat(st.outlineWidth)||0;
    const vis=(st.outlineStyle!=='none'&&ow>0)||(st.boxShadow&&st.boxShadow!=='none');
    return {id:e.id||(e.textContent||'').trim().slice(0,12)||e.tagName,inPanel:document.getElementById('controls').contains(e),vis:vis};});
  if(!s) continue;
  if(s.inPanel) stops.push(s);
  else if(stops.length) break;
}
const inPanel=stops.filter(s=>s.inPanel);
assert.ok(inPanel.length>=40,'the keyboard walk stays in the panel ('+inPanel.length+' of '+stops.length+' stops)');
const blind=inPanel.filter(s=>!s.vis);
assert.equal(blind.length,0,'every keyboard stop in the panel shows a focus ring ('+blind.map(s=>s.id).join(', ')+')');
console.log('  keyboard: '+presses+' Tab presses, '+inPanel.length+' stops inside the panel, '+blind.length+' without a ring');
assert.deepEqual(errors,[]);
console.log('PASS the mounted control panel: no control under 24px, none unnamed, every Tab stop shows a ring');
});
