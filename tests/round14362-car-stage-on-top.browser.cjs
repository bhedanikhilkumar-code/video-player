const assert=require('node:assert/strict');
// Round 14362 (worker 8): with a video playing, car mode's stage must be the thing on the screen.
//
// Measured at 320x568 on 6218ed15 with a video playing from the player's own direct-link row (#lpLinkIn303 +
// #lpLinkGo303): document.fullscreenElement was #lpFullWrap, the wrapper the local player lives in, while the car
// stage #vpCar287 sat outside it as a fixed dialog - so the fullscreen element painted over the stage and a driver
// on a mount saw the picture and no transport, no volume and no way out. The stage's own controls still hit-tested to
// themselves (they were in the DOM, just under the fullscreen layer), which is why a rect-only test would have missed
// it. With requestFullscreen refused the stage painted fine, so the fix must not depend on fullscreen at all.
//
// The same tree had a second lie in the same place: the stage title reads dataset.fileName276 for a device file and
// falls back to "Nothing is playing yet - start a video first." otherwise - and a link-loaded video has no
// fileName276, so the title said nothing was playing over a playing picture (t 4.99 -> 8.00 -> 12.86, paused false).
//
// This pins both, in both fullscreen states: (a) no fullscreen element may sit outside the stage while it is open,
// (b) every stage control's centre must reach that control, (c) the title must not be the empty-stage sentence.
const IDLE='Nothing is playing yet - start a video first.';
require('./round445-harness.cjs')(async({p,origin})=>{
 await p.setViewportSize({width:320,height:568});
 await p.addInitScript(()=>{localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));});
 const read=()=>p.evaluate(()=>{
  const ov=document.getElementById('vpCar287'),v=document.getElementById('lpVideo');
  const fsEl=document.fullscreenElement||document.webkitFullscreenElement||null;
  const rows=[...ov.querySelectorAll('.car-btn, .car-vol')].map(e=>{const b=e.getBoundingClientRect();
   const h=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
   return {k:(e.className.toString().split(' ').pop()||e.id),box:[Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)],
    hit:h?(h.id||h.className.toString().split(' ').pop()||h.tagName.toLowerCase()):null,self:!!h&&(h===e||e.contains(h)||h.contains(e))};});
  return {fs:fsEl?(fsEl.id||fsEl.tagName.toLowerCase()):null,fsCoversStage:!fsEl||fsEl===document.documentElement||fsEl.contains(ov)||ov.contains(fsEl),
   title:(document.getElementById('carTitle287')||{}).textContent||'',playing:!!v&&!v.paused,t:v?+v.currentTime.toFixed(2):null,rows};
 });
 const openCar=async(cb,forceFs)=>{
  await p.goto(origin+'/?cb='+cb);
  await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(1200);
  await p.fill('#lpLinkIn303',origin+'/tests/round9218-thirty-seconds.mp4');
  await p.click('#lpLinkGo303');
  await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!!v.currentSrc&&v.readyState>=2;},null,{timeout:20000});
  await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});});
  await p.waitForTimeout(1200);
  await p.click('#carBtn287');await p.waitForTimeout(1200);
  if(forceFs){ // the state the app reached on 6218ed15: the local player's wrapper becomes the fullscreen element
   const got=await p.evaluate(async()=>{const w=document.getElementById('lpFullWrap');
    try{const pr=w.requestFullscreen&&w.requestFullscreen();if(pr&&pr.then)await pr;}catch(e){return 'refused: '+e.message;}
    return (document.fullscreenElement||{}).id||null;});
   console.log('note: forced fullscreen on '+got);
   await p.waitForTimeout(1000);
  }
  await p.waitForTimeout(800);
  return read();
 };
 const forced=await openCar('14362-car-top-forced',true);
 assert.ok(forced.playing,'the probe video must be playing in the forced-fullscreen run: '+JSON.stringify(forced));
 assert.ok(forced.fsCoversStage,'a fullscreen element the stage does not contain must be closed when car mode opens: fullscreenElement '+forced.fs);
 const badF=forced.rows.filter(x=>!x.self);
 assert.deepEqual(badF,[],'with another fullscreen element gone every car control must be reachable: '+JSON.stringify(badF));
 const allowed=await openCar('14362-car-top');
 assert.ok(allowed.playing,'the probe video must be playing before the stage is judged: '+JSON.stringify(allowed));
 assert.ok(allowed.fsCoversStage,'with a video playing, no fullscreen element may sit outside the car stage: fullscreenElement '+allowed.fs+' vs stage');
 const badA=allowed.rows.filter(x=>!x.self);
 assert.deepEqual(badA,[],'every car control must be reachable at its centre: '+JSON.stringify(badA));
 assert.notEqual(allowed.title.trim(),IDLE,'the stage title must not say nothing is playing while the video plays (t '+allowed.t+')');
 // and again with fullscreen refused, the way a browser or an embedded view that rejects the request leaves it
 await p.addInitScript(()=>{const no=function(){return Promise.reject(new Error('refused for the test'));};
  Element.prototype.requestFullscreen=no;Element.prototype.webkitRequestFullscreen=no;});
 const blocked=await openCar('14362-car-top-blocked');
 assert.ok(blocked.playing,'the probe video must be playing in the refused-fullscreen run too: '+JSON.stringify(blocked));
 assert.equal(blocked.fs,null,'with fullscreen refused there is no fullscreen element: '+blocked.fs);
 const badB=blocked.rows.filter(x=>!x.self);
 assert.deepEqual(badB,[],'with fullscreen refused every car control must still be reachable: '+JSON.stringify(badB));
 assert.notEqual(blocked.title.trim(),IDLE,'with fullscreen refused the stage title must still not say nothing is playing (t '+blocked.t+')');
 console.log('PASS round 14362: car stage on top in every fullscreen state - allowed: fs '+allowed.fs+', title "'+allowed.title.trim()+'" t '+allowed.t+'; refused: fs '+blocked.fs+', title "'+blocked.title.trim()+'" t '+blocked.t+'; '+allowed.rows.length+' controls reachable in all three');
}).catch(e=>{console.error(e);process.exitCode=1;});
