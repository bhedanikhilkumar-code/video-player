// Loading another subtitle file empties the sync status line; the stored builder behind it has to
// be cleared too, or the next language switch rebuilt the old "Subtitles shifted by -1.0 s." for a
// file that is no longer loaded.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
 await pick(files.slice(0,1));
 const a='WEBVTT\n\n00:00:02.000 --> 00:00:04.000\nFirst file line\n';
 const b='WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nSecond file line\n';
 await p.locator('#lpSubFile').setInputFiles({name:'one.vtt',mimeType:'text/vtt',buffer:Buffer.from(a)});
 await p.waitForFunction(()=>document.querySelector('#lpVideo track')?.track?.cues?.length===1);
 await p.locator('#lpSubSync button').nth(0).click();
 assert.match(await p.locator('#lpSubSyncMsg').textContent(),/Subtitles shifted by -0\.5 s\./);
 await p.locator('#lpSubFile').setInputFiles({name:'two.vtt',mimeType:'text/vtt',buffer:Buffer.from(b)});
 await p.waitForFunction(()=>{const t=document.querySelector('#lpVideo track')?.track;return t&&t.cues&&t.cues.length===1&&/Second file line/.test(t.cues[0].text);});
 assert.equal((await p.locator('#lpSubSyncMsg').textContent()).trim(),'','the status line is empty for the new file');
 await p.locator('#langBtn').click();
 await p.waitForTimeout(1500);
 assert.equal((await p.locator('#lpSubSyncMsg').textContent()).trim(),'','a language switch does not bring back the old shift message');
 console.log('PASS the sync status line stays empty for a newly loaded subtitle file');
}).catch(e=>{console.error(e);process.exitCode=1});
