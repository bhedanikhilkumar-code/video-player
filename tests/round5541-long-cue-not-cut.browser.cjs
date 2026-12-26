// The Subtitle workbench text box caps at 2000 characters. A longer cue was loaded
// truncated, so Apply wrote the cut text back and the tail was lost without a word.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const long='A'.repeat(2500);
 const v='WEBVTT\n\n00:00:02.000 --> 00:00:04.000\n'+long+'\n\n00:00:05.000 --> 00:00:07.000\nshort line\n';
 await p.locator('#trFile261').setInputFiles({name:'long.vtt',mimeType:'text/vtt',buffer:Buffer.from(v)});
 await p.waitForFunction(()=>{const s=document.getElementById('edCue262');return s&&s.options.length===2;});
 assert.equal(await p.evaluate(()=>document.getElementById('edText262').value.length),2500,'a 2500-character cue arrives whole');
 await p.evaluate(()=>{document.getElementById('subtitleEdit262').open=true;document.getElementById('edApply262').click();});
 await p.waitForTimeout(400);
 // Read the saved text back through the workbench's own VTT export.
 const saved=await p.evaluate(async()=>{window.__blob=null;const o=URL.createObjectURL;URL.createObjectURL=function(b){window.__blob=b;return o.call(URL,b)};document.getElementById('edExport262').click();await new Promise(r=>setTimeout(r,200));return window.__blob?await window.__blob.text():''});
 const firstCue=saved.split('\n\n')[1]||'';
 assert.equal((firstCue.split('\n')[1]||'').length,2500,'the saved cue keeps all 2500 characters');
 // A short cue gets the ordinary 2000-character cap back.
 await p.evaluate(()=>{const s=document.getElementById('edCue262');s.value='1';s.dispatchEvent(new Event('change'));});
 await p.waitForTimeout(200);
 assert.equal(await p.evaluate(()=>document.getElementById('edText262').maxLength),2000,'a short cue keeps the normal cap');
 assert.deepEqual(errors,[]);
 console.log('PASS the workbench never cuts a long cue and keeps the 2000 cap for normal ones');
});
