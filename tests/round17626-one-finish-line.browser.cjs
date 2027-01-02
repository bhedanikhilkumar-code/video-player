const path=require('node:path');
process.chdir(path.join(__dirname,'..'));
const assert = require('node:assert/strict');
const SHORT='/tmp/w6-clip-c.webm', LONG='/tmp/w6-clip-long.webm';
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.setViewportSize({width:1280,height:900});
  await boot();
  const raw=()=>p.evaluate(()=>localStorage.getItem('vp-lp-pos.v1'));
  const pos=()=>p.evaluate(()=>{try{const m=JSON.parse(localStorage.getItem('vp-lp-pos.v1')||'{}');const k=Object.keys(m)[0];return k?m[k].t:null;}catch(e){return null;}});
  const load=async(f)=>{await p.setInputFiles('#lpFile',f);await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&isFinite(v.duration)&&v.duration>0;},null,{timeout:60000});};
  const at=async(t)=>{await p.evaluate((t)=>{const v=document.getElementById('lpVideo');v.currentTime=t;return v.play().catch(()=>{});},t);await p.waitForTimeout(900);await p.evaluate(()=>document.getElementById('lpVideo').pause());await p.waitForTimeout(1200);};
  const seen=[];

  // (a) a 40 s clip watched to 0:33 keeps its place: five seconds is this clip's finish line, seven are left.
  await load(SHORT); await at(33);
  const a={store:await pos(), now:await p.evaluate(()=>document.getElementById('lpVideo').currentTime), raw:await raw()};
  seen.push(a);
  assert.ok(a.store != null && a.store >= 32, 'a 40 s clip watched to 0:33 must keep its place: ' + JSON.stringify(a));

  // (b) the same clip watched to 0:38 is finished and gives the place up.
  await at(38);
  const b={store:await pos(), now:await p.evaluate(()=>document.getElementById('lpVideo').currentTime), raw:await raw()};
  seen.push(b);
  assert.equal(b.store, null, 'a 40 s clip watched to 0:38 is finished and keeps no place: ' + JSON.stringify(b));

  // (c) a ten minute clip keeps the same line as before this round - ten seconds - so this is the regression guard:
  // 0:09 left still keeps the place and 0:04 left does not.
  await load(LONG);
  await at(589);
  const c1={store:await pos(), now:await p.evaluate(()=>document.getElementById('lpVideo').currentTime)};
  seen.push(c1);
  assert.ok(c1.store != null && c1.store >= 588, 'a 600 s clip watched to 9 s from the end must keep its place: ' + JSON.stringify(c1));
  await at(596);
  const c2={store:await pos(), now:await p.evaluate(()=>document.getElementById('lpVideo').currentTime), raw:await raw()};
  seen.push(c2);
  assert.equal(c2.store, null, 'a 600 s clip watched to 4 s from the end is finished and keeps no place: ' + JSON.stringify(c2));

  console.log('one finish line: ' + JSON.stringify(seen));
});
