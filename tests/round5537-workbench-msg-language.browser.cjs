// "Line updated. Save VTT to keep your changes." in the Subtitle workbench was written once, in
// the language current at that moment, so a switch to Hindi or Gujarati left it in English until
// the next edit. It now repaints with the rest of the card.
//
// The apply is given a real edit: pressing Apply over an untouched line now answers "Nothing changed on
// this line." (measured at d58cee9ce79), so the guard types into #edText262 first and the status line
// it then reads is the one this round is about.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
 await pick(files.slice(0,1));
 const v='WEBVTT\n\n00:00:02.000 --> 00:00:04.000\nFirst line\n\n00:00:05.000 --> 00:00:07.000\nSecond line\n';
 await p.locator('#trFile261').setInputFiles({name:'t.vtt',mimeType:'text/vtt',buffer:Buffer.from(v)});
 await p.waitForFunction(()=>{const s=document.getElementById('edCue262');return s&&s.options.length===2;});
 await p.evaluate(()=>{const c=document.getElementById('subtitleEdit262');if(c)c.open=true;});
 await p.locator('#edText262').fill('First line edited');
 await p.locator('#edApply262').click();
 assert.match(await p.locator('#edMsg262').textContent(),/Line updated\. Save VTT to keep your changes\./);
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>/[\u0900-\u097F]/.test(document.getElementById('edMsg262').textContent||''),null,{timeout:15000});
 const hi=await p.locator('#edMsg262').textContent();
 assert.doesNotMatch(hi,/Line updated/,'no English left in the workbench status line, got: '+hi);
 await p.locator('#edUndo262').click();
 assert.equal((await p.locator('#edMsg262').textContent()).trim(),'','undo clears the line');
 await p.locator('#langBtn').click();
 await p.waitForTimeout(1200);
 assert.equal((await p.locator('#edMsg262').textContent()).trim(),'','a language switch does not bring the cleared line back');
 console.log('PASS the Subtitle workbench status line follows the language and stays cleared after undo');
}).catch(e=>{console.error(e.message);process.exitCode=1});
