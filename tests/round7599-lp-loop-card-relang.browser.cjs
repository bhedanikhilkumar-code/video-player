// Round 7599: the loop card painted its labels once and never again, so a live language switch left the
// practice drill in English until a reload, while the cards beside it repainted at once. It registers the
// same relang hook they use, so every label in the box follows the switch.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7599-lp-loop-card-relang.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes,errors})=>{
  await boot();
  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'A.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(400);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;});
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=12;});
  await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.evaluate(()=>document.querySelector('#lpLadderRow7554 .chip[data-step="10"]').click());
  await p.evaluate(()=>document.querySelector('#lpCountIn7566').click());
  await p.waitForTimeout(400);
  const KEYS=['Local practice loop','Set A','Set B','Clear loop','Practice ladder:','Trim:','Loop size:','Trim step:','Play once','Jump to A','Restart drill','Ladder:','Count in'];
  const look=()=>p.evaluate(keys=>{
    const el=id=>document.getElementById(id);
    const out={lang:document.documentElement.lang,tr:{}};
    keys.forEach(k=>{out.tr[k]=T(k);});
    out.shown={loopH:el('lpLoopH').textContent,setA:el('lpSetA').textContent,setB:el('lpSetB').textContent,clear:el('lpLoopClear').textContent,
      ladder:el('lpLadderLab7554').textContent,trim:el('lpTrimLab7558').textContent,size:el('lpLoopSizeLab7562').textContent,
      step:el('lpTrimStepLab7569').textContent,once:el('lpPlayOnce7567').textContent,jumpA:el('lpJumpA7555').textContent,
      restart:el('lpRestartDrill7556').textContent,line:el('lpLadderLine7554').textContent,countIn:el('lpCountIn7566').textContent};
    return out;},KEYS);
  const en=await look();
  assert.equal(en.lang,'en','the app starts in English');
  assert.equal(en.shown.trim,'Trim:','and the card is English: '+en.shown.trim);
  await p.locator('#langBtn').click();
  await p.waitForFunction(()=>document.documentElement.lang==='hi');
  await p.waitForTimeout(600);
  const hi=await look();
  assert.equal(hi.lang,'hi','the switch happened');
  assert.equal(hi.shown.loopH,hi.tr['Local practice loop'],'the card heading follows the switch: '+hi.shown.loopH);
  assert.equal(hi.shown.setA,hi.tr['Set A'],'and Set A: '+hi.shown.setA);
  assert.equal(hi.shown.clear,hi.tr['Clear loop'],'and Clear loop: '+hi.shown.clear);
  assert.equal(hi.shown.ladder,hi.tr['Practice ladder:'],'and the ladder row: '+hi.shown.ladder);
  assert.equal(hi.shown.trim,hi.tr['Trim:'],'and the trim row: '+hi.shown.trim);
  assert.equal(hi.shown.size,hi.tr['Loop size:'],'and the loop size row: '+hi.shown.size);
  assert.equal(hi.shown.step,hi.tr['Trim step:'],'and the trim step row: '+hi.shown.step);
  assert.equal(hi.shown.once,hi.tr['Play once'],'and Play once: '+hi.shown.once);
  assert.equal(hi.shown.jumpA,hi.tr['Jump to A'],'and Jump to A: '+hi.shown.jumpA);
  assert.equal(hi.shown.restart,hi.tr['Restart drill'],'and Restart drill: '+hi.shown.restart);
  assert.ok(hi.shown.line.indexOf(hi.tr['Ladder:'])===0,'and the ladder line: '+hi.shown.line);
  assert.ok(hi.shown.countIn.indexOf(hi.tr['Count in'])>=0,'and the count in chip: '+hi.shown.countIn);
  await p.locator('#langBtn').click();
  await p.waitForFunction(()=>document.documentElement.lang==='gu');
  await p.waitForTimeout(600);
  const gu=await look();
  assert.equal(gu.shown.trim,gu.tr['Trim:'],'and Gujarati too: '+gu.shown.trim);
  assert.equal(gu.shown.ladder,gu.tr['Practice ladder:'],'with the ladder row: '+gu.shown.ladder);
  assert.equal(gu.shown.once,gu.tr['Play once'],'and Play once: '+gu.shown.once);
  assert.deepEqual(errors,[]);
  console.log('PASS: the loop card follows a live language switch without a reload');
});
