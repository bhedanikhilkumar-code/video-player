const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p})=>{
 // A windows-1252 SRT: accented letters as single bytes, no BOM.
 const srt1252=(latin1)=>Buffer.concat([Buffer.from('1\r\n00:00:01,000 --> 00:00:04,000\r\n','latin1'),Buffer.from(latin1,'latin1'),Buffer.from('\r\n','latin1')]);
 await p.locator('#trFile261').setInputFiles({name:'old.srt',mimeType:'text/plain',buffer:srt1252('caf\xe9 na\xefve')});
 await p.waitForFunction(()=>document.getElementById('trLines261').textContent.length>0);
 assert.ok((await p.evaluate(()=>document.getElementById('trLines261').textContent)).includes('café naïve'),'transcript reader decodes windows-1252');
 await p.locator('#paFile262').setInputFiles({name:'old2.srt',mimeType:'text/plain',buffer:srt1252('cr\xe8me br\xfbl\xe9e')});
 await p.waitForFunction(()=>document.getElementById('paRows262').textContent.length>0);
 assert.ok((await p.evaluate(()=>document.getElementById('paRows262').textContent)).includes('crème brûlée'),'parallel transcripts decode windows-1252');
 // UTF-8 still wins when the file is valid UTF-8.
 await p.locator('#trFile261').setInputFiles({name:'new.srt',mimeType:'text/plain',buffer:Buffer.from('1\n00:00:01,000 --> 00:00:04,000\ncafé naïve\n','utf8')});
 await p.waitForFunction(()=>document.getElementById('trName261').textContent==='new.srt');
 assert.ok((await p.evaluate(()=>document.getElementById('trLines261').textContent)).includes('café naïve'),'valid UTF-8 is unchanged');
 console.log('PASS transcript and parallel readers accept legacy windows-1252 files, UTF-8 unchanged');
}).catch(e=>{console.error(e);process.exitCode=1});
