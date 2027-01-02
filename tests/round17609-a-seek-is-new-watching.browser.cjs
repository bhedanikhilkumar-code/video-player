const path=require('node:path');
process.chdir(path.join(__dirname,'..'));
const assert = require('node:assert/strict');
const C='/tmp/w6-clip-c.webm';
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.setViewportSize({width:1280,height:900});
  await boot();
  const ctx=p.context();
  const pos=(pg)=>pg.evaluate(()=>{try{const m=JSON.parse(localStorage.getItem('vp-lp-pos.v1')||'{}');const k=Object.keys(m)[0];return k?m[k].t:null;}catch(e){return null;}});
  const pollPos=async(pg,pred,ms=3000)=>{const t0=Date.now();let v=null;while(Date.now()-t0<ms){v=await pos(pg);if(pred(v))return {v,ms:Date.now()-t0};await pg.waitForTimeout(150);}return {v,ms:Date.now()-t0};};
  const load=async(pg)=>{await pg.setInputFiles('#lpFile',C);await pg.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&isFinite(v.duration)&&v.duration>0;},null,{timeout:30000});};
  const seen={};

  await load(p);
  await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.currentTime=22;return v.play().catch(()=>{});});
  await p.waitForTimeout(1200);
  await p.evaluate(()=>document.getElementById('lpVideo').pause());
  await p.waitForTimeout(1200);
  seen.stored=await pos(p);

  const q=await ctx.newPage();
  await q.setViewportSize({width:1280,height:900});
  await q.goto(p.url(),{waitUntil:'domcontentloaded'});
  await q.waitForFunction(()=>window.__vpMainOk325===true,null,{timeout:60000}).catch(()=>{});
  await q.waitForTimeout(1500);
  await load(q);
  // the continue may start playing on its own: this tab must not have played for the parked-tab rule to apply.
  await q.evaluate(()=>document.getElementById('lpVideo').pause());
  await q.waitForTimeout(800);
  seen.openedAt=await q.evaluate(()=>document.getElementById('lpVideo').currentTime);
  seen.afterOpen=await pos(q);

  // (a) opening a continue is not watching: the stored place must not move.
  assert.equal(seen.afterOpen, seen.stored, 'a continue at open must not move the stored place: ' + JSON.stringify(seen));
  assert.ok(seen.openedAt < seen.stored - 5, 'the continue must start earlier than the stored place: ' + JSON.stringify(seen));

  // (b) the person then chooses a place with the player's own keys: it is written.
  await q.focus('#seek').catch(()=>{});
  for(let i=0;i<20;i++){await q.keyboard.press('ArrowLeft');await q.waitForTimeout(120);}
  // the tab closes: the player writes its place on the way out, and this tab never played, so only the seek can carry it.
  await q.evaluate(()=>{document.getElementById('lpVideo').pause();window.dispatchEvent(new Event('pagehide'));});
  const b=await pollPos(q,(v)=>v!=null&&v<seen.stored-1,3000);
  seen.at=await q.evaluate(()=>document.getElementById('lpVideo').currentTime);
  seen.afterKeys={store:b.v,waitedMs:b.ms,raw:await q.evaluate(()=>localStorage.getItem('vp-lp-pos.v1'))};
  assert.ok(b.v != null && b.v < seen.stored - 1, 'a place chosen with the seek keys must be written: ' + JSON.stringify(seen));

  // (c) and the place survives the tab closing.
  await q.close();
  await p.waitForTimeout(1500);
  seen.afterClose=await pos(p);
  assert.ok(seen.afterClose != null && seen.afterClose < seen.stored - 1, 'the chosen place must survive the tab: ' + JSON.stringify(seen));
  console.log('a seek writes the place: ' + JSON.stringify(seen));
});
