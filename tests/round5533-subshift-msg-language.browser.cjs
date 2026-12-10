// The status line under Subtitle sync was written in the language current at that moment, so a
// language switch left "Subtitles shifted by -1.0 s." in English in Hindi and Gujarati. It now
// repaints with the rest of the panel, like the search counter and the sync button labels do.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
 await pick(files.slice(0,1));
 const sub='WEBVTT\n\n00:00:02.000 --> 00:00:04.000\nA line\n';
 await p.locator('#lpSubFile').setInputFiles({name:'cues.vtt',mimeType:'text/vtt',buffer:Buffer.from(sub)});
 await p.waitForFunction(()=>document.querySelector('#lpVideo track')?.track?.cues?.length===1);
 await p.locator('#lpSubSync button').nth(0).click();
 const en=await p.locator('#lpSubSyncMsg').textContent();
 assert.match(en,/Subtitles shifted by -0\.5 s\./,'English status line, got: '+en);
 await p.locator('#langBtn').click();
 // the language switch repaints hundreds of rows in small batches; the status line follows with them
 await p.waitForFunction(()=>/[ऀ-ॿ]/.test(document.getElementById('lpSubSyncMsg').textContent||''),null,{timeout:15000});
 const hi=await p.locator('#lpSubSyncMsg').textContent();
 assert.match(hi,/[\u0900-\u097F]/,'the shifted status line follows the language switch, got: '+hi);
 assert.doesNotMatch(hi,/Subtitles shifted by/,'no English left in the shifted status line, got: '+hi);
 console.log('PASS subtitle sync status line repaints on a language switch');
}).catch(e=>{console.error(e);process.exitCode=1});
