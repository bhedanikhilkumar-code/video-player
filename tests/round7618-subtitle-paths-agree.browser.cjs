// Round 7618: one subtitle file can be on screen through two paths at once - the <track> the browser renders,
// and the own-subtitle overlay that paints a line over a local file. Both read one stored timing correction,
// and they read it in opposite directions: the overlay ran the cues early while the track, the chip label, the
// readout and both save chips ran them late. Nothing compared the two, so the picture could disagree with the
// words on the button that was just pressed. This pins them to the same cue at several playhead positions, at
// two playback rates, at three corrections - and immediately after a correction, with no seek in between.
// Recorded, not pinned: the overlay's cue window is end-exclusive while the browser's own track still reports a
// cue at exactly its end time, so at 13.0 s after +5.0 s the overlay is empty and the track says "second cue".
// Both are right. The assertions sit off exact ends (12.5, 14.0, 16.5) on purpose: pinning that difference would
// pin a browser behaviour, and a future Chromium change would fail this test for a reason that is not ours. If you
// see the two disagree at exactly a cue's end time, that is this, not a regression.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7618-subtitle-paths-agree.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
const VTT='WEBVTT\n\n00:00:02.000 --> 00:00:04.000\nfirst cue\n\n00:00:06.000 --> 00:00:08.000\nsecond cue\n\n00:00:10.000 --> 00:00:12.000\nthird cue\n';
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

  // The same file through both paths: the own-subtitle store and the native track.
  await p.setInputFiles('#subFile314',{name:'own.vtt',mimeType:'text/vtt',buffer:Buffer.from(VTT)});
  await p.waitForTimeout(700);
  await p.setInputFiles('#lpSubFile',{name:'nat.vtt',mimeType:'text/vtt',buffer:Buffer.from(VTT)});
  await p.waitForTimeout(800);

  const both=()=>p.evaluate(()=>{
    const v=document.querySelector('#lpVideo'),o=document.querySelector('#subOv314');
    const tt=(v.textTracks||[])[0]; let track='';
    try{ track = tt&&tt.activeCues&&tt.activeCues[0] ? tt.activeCues[0].text.trim() : ''; }catch(e){}
    const own = o && !o.hidden ? o.textContent.trim() : '';
    return {t:+v.currentTime.toFixed(2),own:own,track:track,off:(document.querySelector('#lpSubSyncVal')||{}).textContent};
  });
  const park=async(t,rate)=>{await p.evaluate(([x,r])=>{const v=document.querySelector('#lpVideo');v.pause();if(r)v.playbackRate=r;v.currentTime=x;},[t,rate]);await p.waitForTimeout(350);};
  const chip=async(id)=>{await p.evaluate((i)=>document.querySelector(i).click(),id);await p.waitForTimeout(600);};
  const reset=async()=>{await chip('#lpSubSyncReset');await p.evaluate(()=>{document.querySelector('#lpVideo').playbackRate=1;});};

  // The two paths must name the same cue, and that cue must be the one the offset says it is.
  const agree=async(t,rate,want,label)=>{
    await park(t,rate);
    const s=await both();
    assert.equal(s.own,s.track,label+' at t='+t+' rate='+rate+': the overlay says "'+s.own+'" and the track says "'+s.track+'" (readout '+s.off+')');
    assert.equal(s.own,want,label+' at t='+t+' rate='+rate+': expected "'+want+'", both paths say "'+s.own+'"');
  };

  // No correction: the cue is the one in the file.
  await agree(1.5,1,'','no correction');
  await agree(3,1,'first cue','no correction');
  await agree(7,1,'second cue','no correction');
  await agree(11,1,'third cue','no correction');
  await agree(13,1,'','no correction');
  // The rate does not move a cue: the same playhead names the same line at 1.5x.
  await agree(3,1.5,'first cue','no correction');
  await agree(11,1.5,'third cue','no correction');

  // +5 means later on every surface, so the file's cues move five seconds down the timeline.
  await chip('#lpSubPlus5');
  assert.equal((await both()).off,'+5.0 s','the readout says the correction that was applied');
  await agree(2,1,'','+5 s');
  await agree(7,1,'first cue','+5 s');
  await agree(8.5,1,'first cue','+5 s');
  await agree(11,1,'second cue','+5 s');
  await agree(12.5,1,'second cue','+5 s');
  await agree(14,1,'','+5 s');
  await agree(15,1,'third cue','+5 s');
  await agree(16.5,1,'third cue','+5 s');
  await agree(7,1.5,'first cue','+5 s');
  await agree(12.5,1.5,'second cue','+5 s');

  // A correction made while the video sits still repaints both surfaces without waiting for a seek or play.
  await reset();
  await park(7,1);
  let s=await both();
  assert.equal(s.own,'second cue','parked on the second cue: the overlay shows it');
  assert.equal(s.track,'second cue','parked on the second cue: the track shows it');
  await chip('#lpSubPlus5');
  s=await both();
  assert.equal(s.t,7,'the correction did not move the playhead');
  assert.equal(s.own,'first cue','a correction applied while paused repaints the overlay at once: it says "'+s.own+'"');
  assert.equal(s.track,'first cue','a correction applied while paused repaints the track at once: it says "'+s.track+'"');

  // A negative correction moves the cues the other way, and the two paths still agree.
  await reset();
  await chip('#lpSubMinus5');
  assert.equal((await both()).off,'-5.0 s','the readout says the correction that was applied');
  await agree(0.5,1,'','-5 s');
  await agree(2,1,'second cue','-5 s');
  await agree(6,1,'third cue','-5 s');
  await agree(8,1,'','-5 s');
  await agree(6,1.5,'third cue','-5 s');

  await reset();
  assert.equal((await both()).off,'0.0 s','reset puts the timing back');
  assert.deepEqual(errors,[]);
  console.log('PASS the native track and the own-subtitle overlay name the same cue at every playhead, rate and correction');
});
