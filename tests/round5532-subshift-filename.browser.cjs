// Every "Save synced subtitles" download was called subtitles-synced.vtt, so saving again at a
// different shift replaced the earlier file in the Downloads folder. The name now carries the
// shift, and a save with no shift keeps the plain name.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
 await pick(files.slice(0,1));
 const sub='WEBVTT\n\n00:00:02.000 --> 00:00:04.000\nA line\n';
 await p.locator('#lpSubFile').setInputFiles({name:'cues.vtt',mimeType:'text/vtt',buffer:Buffer.from(sub)});
 await p.waitForFunction(()=>document.querySelector('#lpVideo track')?.track?.cues?.length===1);
 let wait=p.waitForEvent('download'); await p.locator('#lpSubSaveBtn').click();
 assert.equal((await wait).suggestedFilename(),'subtitles-synced.vtt','an unshifted save keeps the plain name');
 await p.locator('#lpSubSync button').nth(0).click();
 await p.locator('#lpSubSync button').nth(0).click();
 wait=p.waitForEvent('download'); await p.locator('#lpSubSaveBtn').click();
 assert.equal((await wait).suggestedFilename(),'subtitles-synced-minus-1.0s.vtt','the saved name carries the shift');
 await p.locator('#lpSubSync button').nth(1).click();
 wait=p.waitForEvent('download'); await p.locator('#lpSubSaveBtn').click();
 assert.equal((await wait).suggestedFilename(),'subtitles-synced-minus-0.5s.vtt','a later shift gets its own name instead of replacing the earlier file');
 console.log('PASS subtitle sync saves each shift under its own file name');
}).catch(e=>{console.error(e);process.exitCode=1});
