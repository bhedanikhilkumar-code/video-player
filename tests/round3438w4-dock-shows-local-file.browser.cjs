const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3438: with a local file playing, the dock's frame still said "Enter a link above to play a video here"
// and the mini player had no title, so the one place that shows what is playing told the person something
// untrue. Only that line and the now-playing title change; the dock's layout, its time pill and the YouTube
// path stay exactly as they were.
await p.setViewportSize({width:390,height:844});
const snap=()=>p.evaluate(()=>{
 const ph=document.getElementById('phText'), info=document.getElementById('infoTitle');
 const mini=document.getElementById('miniTitle');
 const seek=document.getElementById('seek'), mt=document.getElementById('miniTime');
 return {ph:(ph.textContent||'').trim(), info:(info.textContent||'').trim(),
  mini:(mini.textContent||'').trim(), seekMax:seek.max, miniTimeHidden:mt.hidden};});
const idle=await snap();
assert.equal(idle.ph,'Enter a link above to play a video here','with nothing loaded the frame keeps its prompt');
assert.equal(idle.info,'','and no now-playing title is invented');
await p.setInputFiles('#lpFile','/tmp/long.mp4');
await p.waitForTimeout(1500);
await p.locator('#lpPlayPauseBtn').click();
await p.waitForTimeout(1600);
const playing=await snap();
assert.notEqual(playing.ph,'Enter a link above to play a video here','the frame stops telling a person to enter a link while a file plays');
assert.ok(playing.ph.indexOf('long.mp4')===0,'it names the file that is playing: '+playing.ph);
assert.ok(/\/ 0:2\d$/.test(playing.ph),'and shows the time against the length: '+playing.ph);
assert.equal(playing.info,'long.mp4','the now-playing title is the file name');
assert.equal(playing.seekMax,'1','the YouTube seek bar is untouched ('+playing.seekMax+')');
assert.equal(playing.miniTimeHidden,true,'no YouTube time pill is faked for a local file');
await p.evaluate(()=>document.getElementById('playerDock').classList.add('is-mini'));
await p.waitForTimeout(700);
const mini=await snap();
assert.equal(mini.mini,'long.mp4','the mini player shows the file name ('+mini.mini+')');
// the line keeps up with playback
const t1=await p.evaluate(()=>document.getElementById('phText').textContent);
await p.waitForTimeout(2200);
const t2=await p.evaluate(()=>document.getElementById('phText').textContent);
assert.notEqual(t1,t2,'the time in that line follows playback ('+t1+' -> '+t2+')');
// and it goes back to the prompt when the file is cleared
const closeBtn=p.locator('#lpClose');
await closeBtn.scrollIntoViewIfNeeded();
await closeBtn.click();
await p.waitForTimeout(900);
const cleared=await snap();
assert.equal(cleared.ph,'Enter a link above to play a video here','clearing the file puts the prompt back');
assert.equal(cleared.info,'','and drops the now-playing title');
assert.deepEqual(errors,[]);
console.log('PASS The dock now says "'+playing.ph+'" instead of the link prompt, titles the mini player, follows playback, and restores the prompt when the file is cleared');
});
