// A negative subtitle shift clamped every time below zero to 00:00:00.000, so a cue that
// ended before zero was written as "00:00:00.000 --> 00:00:00.000" - a zero-length cue every
// browser drops. The LRC and embedded lyric paths already drop lines an offset pushes before
// zero (round 5319); the saved .vtt now drops those cues instead of writing them.
const assert=require('node:assert/strict'),fs=require('fs');
require('./round445-harness.cjs')(async({p,pick,files})=>{
 await pick(files.slice(0,1));
 const sub='WEBVTT\n\n1\n00:00:00.200 --> 00:00:00.600\nEarly cue\n\n2\n00:00:02.000 --> 00:00:04.000\nLater cue\n';
 await p.locator('#lpSubFile').setInputFiles({name:'early.vtt',mimeType:'text/vtt',buffer:Buffer.from(sub)});
 await p.waitForFunction(()=>document.querySelector('#lpVideo track')?.track?.cues?.length===2);
 await p.locator('#lpSubSync button').nth(0).click();
 await p.locator('#lpSubSync button').nth(0).click();
 const dropped=await p.locator('#lpSubSyncMsg').textContent();
 assert.match(dropped,/Cues removed before the start: 1/,'the message says how many cues the shift dropped, got: '+dropped);
 const wait=p.waitForEvent('download');await p.locator('#lpSubSaveBtn').click();const d=await wait,text=fs.readFileSync(await d.path(),'utf8');
 assert.doesNotMatch(text,/00:00:00\.000 --> 00:00:00\.000/,'a cue pushed before zero must be dropped, not saved as a zero-length cue:\n'+text);
 assert.doesNotMatch(text,/Early cue/,'the cue that ended before zero is gone from the saved file:\n'+text);
 assert.match(text,/00:00:01\.000 --> 00:00:03\.000/,'the later cue is shifted by -1.0 s:\n'+text);
 assert.match(text,/^WEBVTT/,'the WEBVTT header survives:\n'+text);
 assert.match(await p.locator('#lpSubSyncMsg').textContent(),/Cues removed before the start: 1/,'the save message keeps the dropped count');
 await p.locator('#lpSubSync button').nth(1).click();
 await p.locator('#lpSubSync button').nth(1).click();
 const back=await p.locator('#lpSubSyncMsg').textContent();
 assert.doesNotMatch(back,/Cues removed before the start/,'a shift that drops nothing says nothing about removed cues, got: '+back);
 console.log('PASS subtitle sync drops a cue a negative shift pushes entirely before zero instead of saving a zero-length cue');
}).catch(e=>{console.error(e);process.exitCode=1});
