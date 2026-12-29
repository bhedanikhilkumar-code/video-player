// Round 7558: framing a passage to the note usually needs one loop end moved a fraction of a second, and that
// used to mean setting both ends again. Four chips move one end by a quarter second, holding repeats, and an
// end can never reach the other. Trimming is session-only: the ladder, the pass count and the remembered row
// are left exactly as they were.
// Round 8817 corrected this file's own expectations: the two trims here leave the ends at 4.5 and 6.5 seconds, and
// until 8817 this test asserted the line as "A 0:04 / B 0:06" because the card floored the ends it held. That floor
// was the defect 8817 fixed, so the assertions now read 0:04.5 and 0:06.5 - they were pinning the bug, not guarding
// against it, and they have never asserted the real ends before this.
// Run: node tests/round7558-lp-trim-loop-ends.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,errors,bytes})=>{
  await boot();
  const b64=bytes.toString('base64');
  const pickAs=async(name,modified)=>{
    await p.evaluate(async ({b64,name,modified})=>{
      const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
      const f=new File([bin],name,{type:'video/mp4',lastModified:modified});
      const dt=new DataTransfer(); dt.items.add(f);
      const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
    },{b64,name,modified});
    await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
    await p.waitForTimeout(500);
  };
  const chip=sel=>p.evaluate(s=>{const c=document.querySelector(s);return c?{d:c.disabled,t:c.textContent}:null;},sel);
  const box=()=>p.evaluate(()=>({a:document.querySelector('#lpLoopAT').value,b:document.querySelector('#lpLoopBT').value,
    msg:document.querySelector('#lpLoopMsg').textContent,
    row:JSON.stringify(JSON.parse(localStorage.getItem('vp-lploops.v1')||'{}'))}));
  const click=async d=>{await p.evaluate(s=>document.querySelector(s).click(),'#lpTrimRow7558 .chip[data-trim="'+d+'"]'); await p.waitForTimeout(120);};
  await pickAs('A.mp4',1700000000000);
  const fresh=await chip('#lpTrimRow7558 .chip[data-trim="a-"]');
  assert.equal(!!fresh,true,'the loop box has trim chips');
  assert.equal(fresh.d,true,'they are dead until a loop exists');
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=6;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetB').click()); await p.waitForTimeout(250);
  assert.equal((await chip('#lpTrimRow7558 .chip[data-trim="a-"]')).d,false,'the start chips come alive with a loop');
  await p.evaluate(()=>document.querySelector('#lpLoopMem7547').click()); await p.waitForTimeout(300);
  const rowBefore=(await box()).row;
  await click('a-'); await click('a-');
  await click('b+'); await click('b+');
  const moved=await box();
  assert.equal(moved.a,'0:04.5','A moved a quarter second earlier twice, to 0:04.5 - the box shows the loop it holds (8817)');
  assert.equal(moved.b,'0:06.5','B moved a quarter second later twice, to 0:06.5');
  assert.match(moved.msg,/A 0:04\.5\s+\/ B 0:06\.5/,'and the loop line follows: '+moved.msg);
  assert.equal(moved.row,rowBefore,'trimming does not rewrite the remembered row');
  for(let i=0;i<12;i++) await click('b-');
  const tight=await box();
  const secs=s=>Number(s.split(':')[0])*60+Number(s.split(':')[1]);
  assert.ok(secs(tight.b)-secs(tight.a)>=0.5,'B stopped half a second after A: '+tight.a+' to '+tight.b);
  for(let i=0;i<12;i++) await click('a+');
  const tight2=await box();
  assert.ok(secs(tight2.b)-secs(tight2.a)>=0.5,'A stopped half a second before B: '+tight2.a+' to '+tight2.b);
  assert.ok(secs(tight2.a)<secs(tight2.b),'the start never passed the end');
  const before=(await box()).a;
  await p.evaluate(()=>document.querySelector('#lpTrimRow7558').scrollIntoView({block:'center'}));
  let same=0,last=null;
  for(let i=0;i<40&&same<4;i++){const y=await p.evaluate(()=>window.scrollY); if(y===last)same++;else{same=0;last=y;} await p.waitForTimeout(80);}
  const pt=await p.evaluate(()=>{const r=document.querySelector('#lpTrimRow7558 .chip[data-trim="a-"]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
  await p.mouse.move(pt.x,pt.y); await p.mouse.down(); await p.waitForTimeout(700); await p.mouse.up();
  await p.waitForTimeout(200);
  const held=(await box()).a;
  assert.notEqual(held,before,'holding the chip keeps moving the start: '+before+' to '+held);
  assert.equal((await box()).row,rowBefore,'and holding it still leaves the remembered row alone');
  assert.deepEqual(errors,[]);
  console.log('PASS: trim chips move one loop end a quarter second, repeat while held, and never cross the other end');
});
