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
// The plants. Each one has to make this file's own sweep report the defect, or the floors below prove nothing. Round
// 8468's audit found this guard could be made to fail - a 20px #fsBtn was caught as "fsBtn 124.0x21.0" - but only by a
// note nobody can re-run, so the input that breaks it now lives here, next to the assertion it protects.
await p.setViewportSize({width:390,height:844});
await p.waitForTimeout(600);
const plantFloorBox=await p.evaluate(()=>{const st=document.createElement('style');st.id='r8458PlantFloor';
  st.textContent='#fsBtn{height:20px!important;min-height:0!important}';document.head.appendChild(st);
  const b=document.getElementById('fsBtn').getBoundingClientRect();return {w:+b.width.toFixed(1),h:+b.height.toFixed(1)};});
const plantedFloor=await sweep(390);
await p.evaluate(()=>{const st=document.getElementById('r8458PlantFloor');if(st)st.remove();});
assert.ok(plantFloorBox.h<24,'the floor plant did not land: #fsBtn still measures '+plantFloorBox.h+'px tall');
assert.ok(plantedFloor.floorCount>=1&&plantedFloor.floor.some(s=>/^fsBtn/.test(s)),
  'the sweep has to report a control under the floor: '+JSON.stringify(plantedFloor.floor));
console.log('  plant floor: #fsBtn planted at '+plantFloorBox.w+'x'+plantFloorBox.h+', the sweep reports '+plantedFloor.floorCount+' under 24px');
const plantNames=await p.evaluate(()=>{const b=document.getElementById('fsBtn');b.dataset.r8458Text=b.textContent;
  b.dataset.r8458Label=b.getAttribute('aria-label')||'';b.dataset.r8458Title=b.getAttribute('title')||'';
  b.textContent='';b.removeAttribute('aria-label');b.removeAttribute('title');return b.textContent===''&&!b.getAttribute('aria-label');});
const plantedNames=await sweep(390);
await p.evaluate(()=>{const b=document.getElementById('fsBtn');b.textContent=b.dataset.r8458Text||'';
  if(b.dataset.r8458Label)b.setAttribute('aria-label',b.dataset.r8458Label);
  if(b.dataset.r8458Title)b.setAttribute('title',b.dataset.r8458Title);
  delete b.dataset.r8458Text;delete b.dataset.r8458Label;delete b.dataset.r8458Title;});
assert.ok(plantNames,'the name plant did not land: #fsBtn still carries text or a label');
assert.ok(plantedNames.namelessCount>=1,'the name sweep has to report a control with no name: '+JSON.stringify(plantedNames));
console.log('  plant names: the sweep reports '+plantedNames.namelessCount+' unnamed ('+JSON.stringify(plantedNames.nameless)+')');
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
// The ring plant reads the walk's own predicate, the one expression that decides whether a stop counts as ringed, rather
// than walking 240 more times. It runs after the walk, and the control it plants on is the walk's own first stop, taken
// from what the walk recorded, so the mutation is on a path this test really drives. The first version named #fsBtn and
// the assertion below caught it: #fsBtn is in the panel and in the floor sweep but is not one of the walk's stops, so a
// mutation there would have proved nothing about this guard.
const RING_PLANT_ID = inPanel[0].id;
const cdpRing=await p.context().newCDPSession(p);
await cdpRing.send('DOM.enable');await cdpRing.send('CSS.enable');
const docRing=await cdpRing.send('DOM.getDocument');
const ringNode=await cdpRing.send('DOM.querySelector',{nodeId:docRing.root.nodeId,selector:'#'+RING_PLANT_ID});
await p.evaluate(()=>{const st=document.createElement('style');st.id='r8458PlantRing';
  st.textContent='#controls :focus-visible{outline:none!important;box-shadow:none!important}';document.head.appendChild(st);});
await cdpRing.send('CSS.forcePseudoState',{nodeId:ringNode.nodeId,forcedPseudoClasses:['focus-visible']});
await p.evaluate((id)=>document.getElementById(id).focus(),RING_PLANT_ID);
await p.waitForTimeout(200);
const plantedRing=await p.evaluate(()=>{const e=document.activeElement,st=getComputedStyle(e),ow=parseFloat(st.outlineWidth)||0;
  return {id:e.id,vis:(st.outlineStyle!=='none'&&ow>0)||(st.boxShadow&&st.boxShadow!=='none')};});
await cdpRing.send('CSS.forcePseudoState',{nodeId:ringNode.nodeId,forcedPseudoClasses:[]});
await p.evaluate(()=>{const st=document.getElementById('r8458PlantRing');if(st)st.remove();});
assert.equal(plantedRing.id,RING_PLANT_ID,'the ring plant did not land: the focused element is '+plantedRing.id);
assert.equal(plantedRing.vis,false,'the ring plant did not land: #'+RING_PLANT_ID+' still reads as ringed under the kill rule');
console.log('  plant ring: with the ring killed the same predicate reads #'+RING_PLANT_ID+' (the walk stop it plants on) as unringed');
assert.deepEqual(errors,[]);
console.log('PASS the mounted control panel: no control under 24px, none unnamed, every Tab stop shows a ring');
});
