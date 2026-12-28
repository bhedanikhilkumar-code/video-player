// A WebVTT payload may not contain "-->", so an SRT caption whose text is "A --> B" (or
// "5 --> 10" in a tutorial) was read as a cue header and the whole line disappeared. It now
// keeps its words and shows an arrow glyph, and real timing lines still get normalised.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const cues=()=>p.evaluate(()=>{const t=document.querySelector('#lpVideo track');if(!t||!t.track||!t.track.cues)return null;
  return [...t.track.cues].map(c=>[+c.startTime.toFixed(2),+c.endTime.toFixed(2),c.text]);});
 const load=async(name,buf)=>{await p.locator('#lpSubFile').setInputFiles({name,mimeType:'text/vtt',buffer:Buffer.from(buf)});await p.waitForTimeout(700);};
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>lpVideo.readyState>=2);
 await load('arrow.srt','1\n00:00:01,000 --> 00:00:02,000\nA --> B arrow\n');
 assert.deepEqual(await cues(),[[1,2,'A → B arrow']],'the arrow line keeps its words');
 // Real timing lines are still rewritten to HH:MM:SS.mmm, and CRLF files still split.
 await load('short.srt','1\r\n00:15,000 --> 00:16,50\r\nShort form\r\n\r\n2\r\n00:20,000 --> 00:21,000\r\nSecond\r\n');
 assert.deepEqual(await cues(),[[15,16.5,'Short form'],[20,21,'Second']],'normal SRT timing still normalised');
 assert.deepEqual(errors,[]);
 console.log('PASS an arrow inside caption text no longer loses the line');
});
