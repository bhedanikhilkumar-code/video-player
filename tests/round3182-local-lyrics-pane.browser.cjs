const assert=require('node:assert/strict');
function ss(n){return [(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127];}
function frame(id,body){const n=body.length;return [...Buffer.from(id),(n>>24)&255,(n>>16)&255,(n>>8)&255,n&255,0,0,...body];}
const uslt=[3,...Buffer.from('eng'),0,...Buffer.from('[ti:x]\n[00:00.50]Pehla line\n[00:01.00]Doosra line')];
const fr=[...frame('TIT2',[3,...Buffer.from('Song')]),...frame('USLT',uslt)];
const mp3=[...Buffer.from('ID3'),3,0,0,...ss(fr.length),...fr];
require('./round538-harness.cjs')(async({p})=>{
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
 assert.equal(await p.evaluate(()=>document.getElementById('lpLyricsBox').hidden),true,'hidden without lyrics');
 await p.evaluate(async(tb)=>{const orig=window.fetch;window.fetch=function(u){if(String(u)===(lpVideo.currentSrc||lpVideo.getAttribute('src')))return Promise.resolve(new Response(new Blob([new Uint8Array(tb)],{type:'audio/mpeg'})));return orig.apply(this,arguments);};document.dispatchEvent(new Event('vp-local-playing'));},mp3);
 await p.waitForFunction(()=>!document.getElementById('lpLyricsBox').hidden);
 const r=await p.evaluate(()=>({rows:[...lpLyricsBody.children].map(d=>d.textContent),sum:lpLyricsBox.querySelector('summary').textContent}));
 assert.deepEqual(r,{rows:['Pehla line','Doosra line'],sum:'Lyrics in this file'});
 await p.evaluate(()=>{lpLyricsBox.open=true;lpVideo.currentTime=0.6;lpVideo.dispatchEvent(new Event('timeupdate'));});
 assert.deepEqual(await p.evaluate(()=>[...lpLyricsBody.children].map(d=>d.style.fontWeight)),['700','']);
 console.log('PASS embedded lyrics show in a pane and the current line is highlighted');
}).catch(e=>{console.error(e);process.exitCode=1;});
