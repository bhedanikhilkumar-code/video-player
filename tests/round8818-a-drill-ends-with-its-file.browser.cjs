// Round 8818: a drill ends with the file it was set up on. Measured before this on the 35s clip with the ladder at
// +10% a pass and a loop at 0:05-0:06: one pass left the speed at 1.21x, and switching files opened the next one at
// 1.21x with the ladder still armed and still climbing - its own first pass took it to 1.61x. The loop already went
// with the file (7624); the ladder and the climb did not.
// The four things this has to hold: the base is what the person had before the drill (not 1x), a remembered per-file
// speed still wins when that file loads, the card and the note say both halves, and the next file's loop cannot climb.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8818-a-drill-ends-with-its-file.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
run(async({p,boot,pick,files,bytes,errors})=>{
  const st=()=>p.evaluate(()=>{const v=document.querySelector('#lpVideo'),row=document.getElementById('lpLadderRow7554'),
    t=document.getElementById('vpToast');
    return {rate:+v.playbackRate.toFixed(3),name:v.dataset.fileName276||null,t:+v.currentTime.toFixed(2),
      ladderLine:(document.getElementById('lpLadderLine7554')||{}).textContent||'',
      ladderOn:row?[...row.querySelectorAll('.chip')].map(c=>(c.classList.contains('active')?'*':'')+c.textContent).join('|'):null,
      toast:t?t.textContent.replace(/\s+/g,' ').trim():'',role:t?t.getAttribute('role'):null,live:t?t.getAttribute('aria-live'):null,
      loopMsg:(document.getElementById('lpLoopMsg')||{}).textContent||''};});
  const armLadder=async()=>{await p.evaluate(()=>{const c=[...document.querySelectorAll('#lpLadderRow7554 .chip')].find(x=>/\+10%/.test(x.textContent));if(c)c.click();});await p.waitForTimeout(250);};
  const setLoop=async()=>{
    await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=5;document.getElementById('lpSetA').click();});
    await p.waitForTimeout(250);
    await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=6;document.getElementById('lpSetB').click();});
    await p.waitForTimeout(300);
  };
  const runPass=async()=>{await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=5.6;v.play();});await p.waitForTimeout(2200);};

  await boot(); await pick([files[0]]); await p.waitForTimeout(900);

  // 1. a speed the person chose carries across files exactly as before - the drill ending must not touch it
  await p.evaluate(()=>{document.getElementById('lpSpeed15Btn').click();});
  await p.waitForTimeout(300);
  let s=await st();
  assert.equal(s.rate,1.5,'the file is at the speed the person picked ('+s.rate+')');
  await pick([files[1]]); await p.waitForTimeout(900);
  s=await st();
  assert.equal(s.rate,1.5,'and an ordinary file change still carries that speed ('+s.rate+')');
  assert.ok(!/Drill ended/.test(s.toast),'with no drill running there is no drill sentence ('+s.toast+')');

  // 2. arm a drill on this file, let it climb, then switch: the climb is undone to the base the person had
  await setLoop(); await armLadder();
  await runPass();
  s=await st();
  assert.ok(s.rate>1.5,'the ladder climbed above the chosen 1.5x ('+s.rate+')');
  const climbed=s.rate;
  await pick([files[2]]); await p.waitForTimeout(1000);
  s=await st();
  assert.equal(s.rate,1.5,'the next file opens at the base the person had, not at 1x and not at the climb ('+s.rate+' after '+climbed+')');
  assert.ok(/\*Off\|/.test(s.ladderOn)||/^\*Off/.test(s.ladderOn),'the ladder reads Off ('+s.ladderOn+')');
  assert.match(s.toast,/Drill ended/,'and the note says the drill ended ('+s.toast+')');
  assert.match(s.toast,/ladder is off/,'naming the ladder ('+s.toast+')');
  assert.match(s.toast,/1\.5x/,'and the speed it went back to ('+s.toast+')');
  assert.equal(s.role,'status','the sentence is in the live region the note owns (role='+s.role+')');
  assert.equal(s.live,'polite','which is a polite live region (aria-live='+s.live+')');

  // 3. the half that was measured: the next file's own loop must not climb
  await setLoop(); await runPass();
  s=await st();
  assert.equal(s.rate,1.5,'a loop on the new file runs at its speed and does not climb ('+s.rate+')');

  // 4. a remembered per-file speed still wins when that file loads.
  //    The memory key carries the file's last-modified time, so these two are built in the page with a fixed one -
  //    a File made by setInputFiles gets a fresh stamp on every pick and would never match its own row.
  const put=async(name,lm)=>{
    await p.evaluate(async({b64,name,lm})=>{
      const bin=atob(b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
      const f=new File([u8],name,{type:'video/mp4',lastModified:lm});
      const dt=new DataTransfer();dt.items.add(f);
      const el=document.getElementById('lpFile');el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}));
    },{b64:bytes.toString('base64'),name,lm});
    await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2,null,{timeout:30000});
    await p.waitForTimeout(900);
  };
  await p.evaluate(()=>{document.getElementById('lpSpdMemBtn299').click();});
  await p.waitForTimeout(300);
  await put('MemA.mp4',1700000000001);
  await p.evaluate(()=>{document.getElementById('lpSpeed15Btn').click();});
  await p.waitForTimeout(350);
  await put('MemB.mp4',1700000000002);
  await p.evaluate(()=>{document.getElementById('lpSpeed2Btn').click();});
  await p.waitForTimeout(400);
  assert.equal((await st()).rate,2,'MemB is set to 2x with the memory on ('+(await st()).rate+')');
  await put('MemA.mp4',1700000000001);
  assert.equal((await st()).rate,1.5,'MemA comes back at its remembered 1.5x ('+(await st()).rate+')');
  await setLoop(); await armLadder(); await runPass();
  assert.ok((await st()).rate>1.5,'MemA climbs from its own 1.5x ('+(await st()).rate+')');
  await put('MemB.mp4',1700000000002);
  s=await st();
  assert.equal(s.rate,2,'and the file it lands on comes back at its remembered 2x ('+s.rate+')');
  assert.match(s.toast,/Speed for this file: 2x/,'with its own note, after the drill sentence ('+s.toast+')');

  assert.deepEqual(errors,[]);
  console.log('PASS a drill ends with its file: the ladder goes Off and the speed returns to the base the person had (1.5x, not 1x), the note and the live region say both halves, the next file cannot climb, and a remembered per-file speed still wins');
});
