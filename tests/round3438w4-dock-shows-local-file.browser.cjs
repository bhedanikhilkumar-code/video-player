const fx=require('./vp-fixtures.cjs');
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
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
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
// A long file name must not push the frame's own decoration out of the box at the biggest text size.
await p.setViewportSize({width:320,height:568});
await p.evaluate(()=>{const e=document.querySelector('#a11yBig');if(!e.checked)e.click();});
await p.setInputFiles('#lpFile',fx.clip('lecture-on-linear-algebra-part-three-final-version-2026-edited.mp4', 25));
await p.waitForTimeout(1800);
const long=await p.evaluate(()=>{
 const ph=document.getElementById('placeholder'), t=document.getElementById('phText');
 const pb=ph.getBoundingClientRect(), tb=t.getBoundingClientRect();
 const wave=ph.children[2]?ph.children[2].getBoundingClientRect():null;
 return {textH:Math.round(tb.height),title:t.title,line:t.textContent,
  waveInside:wave?((wave.y+wave.height)<=pb.y+pb.height+1):null,
  full:'lecture-on-linear-algebra-part-three-final-version-2026-edited.mp4'};});
assert.ok(long.textH<=60,'a long name stays within two lines at the biggest size ('+long.textH+'px)');
assert.equal(long.waveInside,true,'the frame decoration is not pushed out of the box');
assert.equal(long.title,long.full,'the whole file name is still available on the line ('+long.title.slice(0,20)+'...)');
assert.ok(/0:2\d$/.test(long.line),'and the time still ends the line: '+long.line);
// Two files chosen: the line has to follow the file the app is actually playing, not the first one picked.
await p.setViewportSize({width:390,height:844});
await p.evaluate(()=>{const e=document.querySelector('#a11yBig');if(e.checked)e.click();});
await p.setInputFiles('#lpFile',[fx.clip('long.mp4', 20),fx.clip('second-file.mp4', 5)]);
await p.waitForTimeout(2000);
const first=await p.evaluate(()=>document.getElementById('phText').textContent.slice(0,20));
assert.ok(first.indexOf('long.mp4')===0,'the first file is named: '+first);
await p.locator('#lpNext').click();
await p.waitForTimeout(1600);
const second=await p.evaluate(()=>({line:document.getElementById('phText').textContent.slice(0,30),
 info:document.getElementById('infoTitle').textContent}));
assert.ok(second.line.indexOf('second-file.mp4')===0,'after Next the line names the file now playing: '+second.line);
assert.equal(second.info,'second-file.mp4','and the now-playing title follows it too');
// A YouTube video takes the dock back: the local file must stop writing its name there.
await p.evaluate(()=>{const s=document.getElementById('seek');s.max='100';s.value='0';});
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.dispatchEvent(new Event('timeupdate'));});
await p.waitForTimeout(400);
const yt=await p.evaluate(()=>({ph:document.getElementById('phText').textContent,
 info:document.getElementById('infoTitle').textContent}));
assert.equal(yt.info,'','a YouTube video loaded means the dock title is not the local file ('+yt.info+')');
assert.equal(yt.ph,'Enter a link above to play a video here','and the frame line goes back to its prompt');
// The other order: the video path has already written its own line there, and the local file must not wipe it.
await p.evaluate(()=>{const s=document.getElementById('seek');s.max='1';document.getElementById('lpVideo').dispatchEvent(new Event('timeupdate'));});
await p.waitForTimeout(300);
await p.evaluate(()=>{const s=document.getElementById('seek');s.max='100';
 document.getElementById('phText').textContent='Some video \u00b7 0:12 / 3:40';
 document.getElementById('lpVideo').dispatchEvent(new Event('timeupdate'));});
await p.waitForTimeout(300);
const hand=await p.evaluate(()=>({ph:document.getElementById('phText').textContent,
 info:document.getElementById('infoTitle').textContent}));
assert.ok(hand.ph.indexOf('Some video')===0,'a line the video path already wrote is left alone ('+hand.ph+')');
assert.equal(hand.info,'','and the local now-playing title is still dropped there');
// Switching language while a file plays: the line comes back in the new language's page, and clearing the file
// must put that language's prompt back, not an English one under a Hindi page.
await p.evaluate(()=>{const s=document.getElementById('seek');s.max='1';document.getElementById('lpVideo').dispatchEvent(new Event('timeupdate'));});
await p.waitForTimeout(300);
await p.locator('#langBtn').click();
await p.waitForTimeout(1600);
const hiLine=await p.evaluate(()=>document.getElementById('phText').textContent);
assert.ok(hiLine.indexOf('second-file.mp4')===0,'the line still names the file after a language switch ('+hiLine+')');
await p.locator('#lpClose').click();
await p.waitForTimeout(900);
const hiPrompt=await p.evaluate(()=>document.getElementById('phText').textContent);
assert.equal(hiPrompt,'\u090a\u092a\u0930 \u0932\u093f\u0902\u0915 \u0921\u093e\u0932\u0947\u0902 \u0914\u0930 \u0935\u0940\u0921\u093f\u092f\u094b \u092f\u0939\u093e\u0902 \u091a\u0932\u093e\u090f\u0902','the prompt comes back in the language the page is in ('+hiPrompt+')');
await p.locator('#langBtn').click();await p.waitForTimeout(700);
await p.locator('#langBtn').click();await p.waitForTimeout(700);
const enPrompt=await p.evaluate(()=>document.getElementById('phText').textContent);
assert.equal(enPrompt,'Enter a link above to play a video here','and back in English when the page is back in English ('+enPrompt+')');
// A file longer than an hour: the time must not run the minutes column past 60 ("120:00" for two hours).
await p.setViewportSize({width:320,height:568});
await p.evaluate(()=>{const e=document.querySelector('#a11yBig');if(e&&!e.checked)e.click();});
await p.setInputFiles('#lpFile',fx.clip('lecture-on-linear-algebra-part-three-final-version-2026-edited.mp4', 5));
await p.waitForTimeout(1600);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');
 Object.defineProperty(v,'duration',{configurable:true,get:()=>7200});
 Object.defineProperty(v,'currentTime',{configurable:true,get:()=>3600,set:()=>{}});
 v.dispatchEvent(new Event('timeupdate'));});
await p.waitForTimeout(500);
const hours=await p.evaluate(()=>{const ph=document.getElementById('phText'), box=document.getElementById('placeholder');
 const pb=box.getBoundingClientRect(), tb=ph.getBoundingClientRect();
 const wave=box.children[2]?box.children[2].getBoundingClientRect():null;
 return {line:ph.textContent, waveInside:wave?((wave.y+wave.height)<=pb.y+pb.height+1):null, textH:Math.round(tb.height),
  clipped:ph.scrollWidth>ph.clientWidth+1};});
assert.ok(/1:00:00 \/ 2:00:00$/.test(hours.line),'a two hour file reads as hours, not 120 minutes ('+hours.line+')');
assert.equal(hours.clipped,false,'the longer time does not clip the line');
assert.equal(hours.waveInside,true,'and the frame decoration still stays inside the box');
assert.ok(hours.textH<=60,'the line still fits two lines at the biggest size ('+hours.textH+'px)');
assert.deepEqual(errors,[]);
console.log('PASS The dock now says "'+playing.ph+'" instead of the link prompt, titles the mini player, follows playback, and restores the prompt when the file is cleared');
});
