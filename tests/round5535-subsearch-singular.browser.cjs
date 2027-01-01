// The subtitle search counter read "1 matches" and "1 / 1 matches" for a single hit; a single
// match is now "1 match" and two stay "2 matches", in every language.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
 await pick(files.slice(0,1));
 const v='WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nonly line\n\n00:00:03.000 --> 00:00:04.000\nother line\n';
 await p.locator('#lpSubFile').setInputFiles({name:'s.vtt',mimeType:'text/vtt',buffer:Buffer.from(v)});
 await p.waitForFunction(()=>document.querySelector('#lpVideo track')?.track?.cues?.length===2);
 await p.locator('#lpSubSearchQ').fill('only');
 await p.waitForTimeout(300);
 assert.match(await p.locator('#lpSubSearchMsg').textContent(),/^1 match - /,'a single hit reads "1 match", got: '+await p.locator('#lpSubSearchMsg').textContent());
 await p.locator('#lpSubSearchQ').press('Enter');
 await p.waitForTimeout(200);
 assert.match(await p.locator('#lpSubSearchMsg').textContent(),/^1 \/ 1 match$/,'the counter reads "1 / 1 match"');
 await p.locator('#lpSubSearchQ').fill('line');
 await p.waitForTimeout(300);
 assert.match(await p.locator('#lpSubSearchMsg').textContent(),/^2 matches - /,'two hits stay plural, got: '+await p.locator('#lpSubSearchMsg').textContent());
 console.log('PASS subtitle search counts a single match as "1 match"');
}).catch(e=>{console.error(e.message);process.exitCode=1});
