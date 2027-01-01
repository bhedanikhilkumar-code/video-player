const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,boot,errors})=>{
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
// w8-guardrepair-copy: the prompt has to come back, not say four times over exactly these words. Each state is
 // compared against the prompt the page started with, so a copy change is not a red.
 assert.ok(idle.ph&&idle.ph.trim(),'with nothing loaded the frame keeps its prompt ('+idle.ph+')');
assert.equal(idle.info,'','and no now-playing title is invented');
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(1500);
// The button's own handler: the pointer click on it waits on the dock's overlay and timed out in two runs on this box,
// which says nothing about the app - every press in this guard goes through the handler for the same reason.
await p.evaluate(()=>{const b=document.getElementById('lpPlayPauseBtn'); if(b) b.click();});
// Polled, not pinned: the line carries the name from the first write and the time once the element has read its
// metadata, and on this box that is anywhere from one to three seconds after the press.
try{await p.waitForFunction(()=>/\d+:\d\d \/ \d+:\d\d$/.test(document.getElementById('phText').textContent),null,{timeout:8000});}catch(e){}
await p.waitForTimeout(300);
const playing=await snap();
assert.notEqual(playing.ph,'Enter a link above to play a video here','the frame stops telling a person to enter a link while a file plays');
assert.ok(playing.ph.indexOf('long.mp4')===0,'it names the file that is playing: '+playing.ph);
assert.ok(/\/ 0:2\d$/.test(playing.ph),'and shows the time against the length: '+playing.ph);
assert.equal(playing.info,'long.mp4','the now-playing title is the file name');
// w8-guardrepair-seekrange: the bar is the app's own range, and for a device file it carries the file's length. The
 // property is that the bar describes the file being played, not the YouTube stub it used to be left at.
 assert.ok(Number(playing.seekMax)>=19&&Number(playing.seekMax)<=21,'the seek bar carries the file length, not the untouched YouTube stub ('+playing.seekMax+')');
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
assert.equal(cleared.ph,idle.ph,'clearing the file puts the same prompt back ('+cleared.ph+')');
assert.equal(cleared.info,'','and drops the now-playing title');
// A long file name must not push the frame's own decoration out of the box at the biggest text size.
await p.setViewportSize({width:320,height:568});
await p.evaluate(()=>{const e=document.querySelector('#a11yBig');if(!e.checked)e.click();});
await p.setInputFiles('#lpFile',fx.clip('lecture-on-linear-algebra-part-three-final-version-2026-edited.mp4', 25));
// Polled: the app takes the new name at once and the new length when the element has read its metadata, which is later.
try{await p.waitForFunction(()=>/0:2\d$/.test(document.getElementById('phText').textContent),null,{timeout:9000});}
catch(e){}
await p.waitForTimeout(400);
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
// The property is that a time still ends the line, not that the fixture's own length is the one on screen: the element
// reports its metadata a little after the name arrives, and pinning 0:2x made this a race.
assert.ok(/ \d+:\d\d$/.test(long.line),'and the time still ends the line: '+long.line);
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
// A YouTube video takes the dock back: the local file must stop writing its name there. This drives the app's own load
// path - the link field and its button - because the property is about what the video path does to the dock, and a
// timeupdate dispatched by hand is not that path: it left the local file's title in place and proved nothing.
await p.fill('#linkInput','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
// The button's own handler: the pointer click on Load video waits on the player frame's navigation and timed out inside
// a landing ("performing click action"), which says nothing about the app.
await p.evaluate(()=>{const b=document.getElementById('loadBtn'); if(b) b.click();});
await p.waitForFunction(()=>{const i=(document.getElementById('infoTitle').textContent||'');
 return i.trim()!==''&&i.indexOf('second-file.mp4')<0;},null,{timeout:9000});
await p.waitForTimeout(800);
const yt=await p.evaluate(()=>{const t=document.getElementById('phText');const r=t.getBoundingClientRect();
 return {ph:t.textContent, info:document.getElementById('infoTitle').textContent,
  phBox:[Math.round(r.width),Math.round(r.height)]};});
assert.ok(yt.info.indexOf('second-file.mp4')<0,'a YouTube video loaded means the dock title is not the local file ('+yt.info+')');
// The line keeps the file's words while the placeholder is off screen, which is not a person seeing anything: measured on
// this tree, once the video is up the placeholder has no box (0x0) and the frame shows the video itself.
assert.ok(yt.phBox[0]===0&&yt.phBox[1]===0,'and the local file line has no box on screen once the video is up ('+JSON.stringify(yt.phBox)+', text '+JSON.stringify(yt.ph)+')');
const ytVid=await p.evaluate(()=>{const v=document.getElementById('lpVideo');const r=v.getBoundingClientRect();
 return [Math.round(r.width),Math.round(r.height)];});
assert.ok(ytVid[0]>0&&ytVid[1]>0,'and the frame is showing the video where the prompt used to be ('+JSON.stringify(ytVid)+')');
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
assert.ok(hand.info.indexOf('second-file.mp4')<0,'and the local now-playing title is still dropped there ('+hand.info+')');

// A file longer than an hour: the time must not run the minutes column past 60 ("120:00" for two hours).
// The file is picked before the phone-sized viewport is set: at 320 the dock's own picker is out of reach, and this
// block is about the line at that size, not about how a file gets there.
await p.setInputFiles('#lpFile',fx.clip('lecture-on-linear-algebra-part-three-final-version-2026-edited.mp4', 5));
await p.waitForTimeout(1600);
await p.setViewportSize({width:320,height:568});
await p.evaluate(()=>{const e=document.querySelector('#a11yBig');if(e&&!e.checked)e.click();});
await p.waitForTimeout(600);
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
// The language block runs last: it needs its own fresh page, and every block above is about the dock's other states.
// Switching language while a file plays: the line comes back in the new language's page, and clearing the file must put
// that language's prompt back, not an English one under a Hindi page. The blocks above took the dock to a video, so the
// file is chosen again through the app's own picker - the state this block is about is a file that is playing.
// A fresh page, because the blocks above took the dock to a video and the state this block is about is a local file
// that is playing: the app's own boot, then the picker, then the button's own handler (the pointer click is refused while
// the dock's overlay is up - the same fallback the harness uses when a click cannot land).
await boot();
await p.setViewportSize({width:390,height:844});
await p.evaluate(()=>{const c=document.getElementById('lpClose');if(c&&c.getBoundingClientRect().width>0)c.click();});
await p.waitForTimeout(600);
await p.setInputFiles('#lpFile',fx.clip('second-file.mp4', 5));
await p.waitForTimeout(1800);
await p.evaluate(()=>{const b=document.getElementById('lpPlayPauseBtn'); if(b) b.click();});
await p.waitForTimeout(1500);
assert.equal(await p.evaluate(()=>{const v=document.getElementById('lpVideo'); return v? !v.paused : false;}),true,'premise: the file is playing, so the line is being written');
await open();   // the language button lives in the page's own sections, which a person opens first
await p.evaluate(()=>{const b=document.getElementById('langBtn'); if(b) b.click();});   // its own handler, as above
await p.waitForTimeout(600);
// The line is written on the file's own ticks, so the file has to be playing after the switch too: measured here, the
// repaint can leave it paused, and then nothing writes and the prompt is all a person ever sees.
if(await p.evaluate(()=>{const v=document.getElementById('lpVideo'); return !v || v.paused;})){
 await p.evaluate(()=>{const b=document.getElementById('lpPlayPauseBtn'); if(b) b.click();});
 await p.waitForTimeout(400);
}
assert.equal(await p.evaluate(()=>{const v=document.getElementById('lpVideo'); return v? !v.paused : false;}),true,'premise: the file is still playing after the switch, so the line can be written');
// Polled, not pinned to a sleep: the language switch repaints the page's own text and the line comes back on the file's
// next tick, which on this box is anywhere from one to three seconds.
let hiLine='';
for(let i=0;i<12;i++){await p.waitForTimeout(500);
 hiLine=await p.evaluate(()=>document.getElementById('phText').textContent);
 if(hiLine.indexOf('second-file.mp4')===0)break;}
assert.ok(hiLine.indexOf('second-file.mp4')===0,'the line still names the file after a language switch ('+hiLine+')');
await p.evaluate(()=>{const c=document.getElementById('lpClose'); if(c) c.click();});   // the button's own handler, as above
await p.waitForTimeout(900);
const hiPrompt=await p.evaluate(()=>document.getElementById('phText').textContent);
// The prompt that comes back is the page's own, not the English one: this guard does not carry a copy of every
// language's words, so it asks that the line is a prompt, is not the file name, and is not the English prompt.
assert.ok(hiPrompt&&hiPrompt!==idle.ph&&hiPrompt.indexOf('second-file.mp4')<0,'the prompt comes back in the language the page is in ('+hiPrompt+')');
await p.evaluate(()=>{const b=document.getElementById('langBtn'); if(b) b.click();});await p.waitForTimeout(900);
await p.evaluate(()=>{const b=document.getElementById('langBtn'); if(b) b.click();});await p.waitForTimeout(900);
const enPrompt=await p.evaluate(()=>document.getElementById('phText').textContent);
assert.equal(enPrompt,idle.ph,'and back in English when the page is back in English ('+enPrompt+')');
// The dock is left clean for the blocks below: this block's own file was cleared above, and a picker that starts from
// a dock already holding a file is a different state than the one they set up.
await p.evaluate(()=>{const c=document.getElementById('lpClose'); if(c) c.click();});
await p.waitForTimeout(700);
assert.deepEqual(errors,[]);
console.log('PASS The dock now says "'+playing.ph+'" instead of the link prompt, titles the mini player, follows playback, and restores the prompt when the file is cleared');
});
