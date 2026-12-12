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

  // Round 9264: this test read #vpToast after a fixed wait, which reports whatever the app painted last -
  // once the drill's sentence and the queue's "Added 1 video" could land together, the element held the queue's
  // note by the time the state was taken, so a green guard stood red on main and could not tell a missing
  // sentence from a late one. Round 9263 made the notes queue, so the drill sentence is now painted first and
  // seen first; this test asks the record of what was painted instead of sampling the element afterwards.
  // A MutationObserver callback batches per task, so the record has to take each mutation's added node - reading
  // the element's current text after two notes painted in one task returns only the last one.
  const installNotes=()=>p.evaluate(()=>{
    window.__notes8818=[]; window.__paintedAt8818=[];
    new MutationObserver((recs)=>{for(const r of recs){for(const n of r.addedNodes){
      if(!n||n.nodeType!==1||!n.classList||!n.classList.contains('vp-toast-text3391'))continue;
      const t=(n.textContent||'').replace(/\s+/g,' ').trim();
      if(t){window.__notes8818.push(t);window.__paintedAt8818.push(Date.now());}
    }}}).observe(document.documentElement,{subtree:true,childList:true});
  });
  const notes=()=>p.evaluate(()=>window.__notes8818.slice());
  const clearNotes=()=>p.evaluate(()=>{window.__notes8818.length=0;});

  await boot(); await installNotes(); await clearNotes();
  // Positive control: a note fired on demand must reach the record before any silence below is trusted.
  await p.evaluate(()=>{window.toast('probe note', 300);});
  await p.waitForTimeout(500);
  const probe=await notes();
  assert.ok(probe.includes('probe note'),'the recorder sees a note the page paints ('+JSON.stringify(probe)+')');
  await clearNotes();
  await pick([files[0]]); await p.waitForTimeout(900);

  // 1. a speed the person chose carries across files exactly as before - the drill ending must not touch it
  await p.evaluate(()=>{document.getElementById('lpSpeed15Btn').click();});
  await p.waitForTimeout(300);
  let s=await st();
  assert.equal(s.rate,1.5,'the file is at the speed the person picked ('+s.rate+')');
  await pick([files[1]]); await p.waitForTimeout(900);
  s=await st();
  assert.equal(s.rate,1.5,'and an ordinary file change still carries that speed ('+s.rate+')');
  const n1=await notes();
  assert.ok(!n1.some(t=>/Drill ended/.test(t)),'with no drill running there is no drill sentence ('+JSON.stringify(n1)+')');

  // 2. arm a drill on this file, let it climb, then switch: the climb is undone to the base the person had
  await setLoop(); await armLadder();
  await runPass();
  s=await st();
  assert.ok(s.rate>1.5,'the ladder climbed above the chosen 1.5x ('+s.rate+')');
  const climbed=s.rate;
  await clearNotes();
  await pick([files[2]]); await p.waitForTimeout(1000);
  s=await st();
  assert.equal(s.rate,1.5,'the next file opens at the base the person had, not at 1x and not at the climb ('+s.rate+' after '+climbed+')');
  assert.ok(/\*Off\|/.test(s.ladderOn)||/^\*Off/.test(s.ladderOn),'the ladder reads Off ('+s.ladderOn+')');
  // A note waits its turn behind the one on screen (round 9263), and the note from the ordinary file change
  // above carries an Undo, which is given ten seconds on purpose. So the drill sentence is waited for rather
  // than sampled: the guard asks whether it is painted at all, not how soon.
  await p.waitForFunction(()=>window.__notes8818.some(t=>/Drill ended/.test(t)),null,{timeout:20000});
  const n2=await notes();
  const drill=n2.find(t=>/Drill ended/.test(t));
  assert.ok(drill,'and the note says the drill ended ('+JSON.stringify(n2)+')');
  assert.match(drill,/ladder is off/,'naming the ladder ('+drill+')');
  assert.match(drill,/1\.5x/,'and the speed it went back to ('+drill+')');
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
  await clearNotes();
  await put('MemB.mp4',1700000000002);
  s=await st();
  assert.equal(s.rate,2,'and the file it lands on comes back at its remembered 2x ('+s.rate+')');
  const n4=await notes();
  const sped=n4.findIndex(t=>/Speed for this file: 2x/.test(t));
  assert.ok(sped>=0,'with its own note ('+JSON.stringify(n4)+')');
  assert.ok(n4.findIndex(t=>/Drill ended/.test(t))<sped,'after the drill sentence ('+JSON.stringify(n4)+')');

  assert.deepEqual(errors,[]);
  console.log('PASS a drill ends with its file: the ladder goes Off and the speed returns to the base the person had (1.5x, not 1x), the note and the live region say both halves, the next file cannot climb, and a remembered per-file speed still wins');
});
