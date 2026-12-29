const assert=require('node:assert/strict');
function ss(n){return [(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127];}
function u32(n){return [(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];}
function frame(id,body){return [...Buffer.from(id),...u32(body.length),0,0,...body];}
function chap(eid,ms,title){const sub=frame('TIT2',[3,...Buffer.from(title)]);return frame('CHAP',[...Buffer.from(eid),0,...u32(ms),...u32(ms+1000),...u32(0xffffffff),...u32(0xffffffff),...sub]);}
const fr=[...chap('c1',0,'Intro'),...chap('c2',500,'Verse')];
const mp3=[...Buffer.from('ID3'),3,0,0,...ss(fr.length),...fr];
require('./round538-harness.cjs')(async({p})=>{
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2&&lpVideo.duration>1);
 const before=await p.evaluate(()=>document.querySelectorAll('#lpChList li').length);
 await p.evaluate(async(tb)=>{const orig=window.fetch;window.fetch=function(u){if(String(u)===(lpVideo.currentSrc||lpVideo.getAttribute('src')))return Promise.resolve(new Response(new Blob([new Uint8Array(tb)],{type:'audio/mpeg'})));return orig.apply(this,arguments);};document.dispatchEvent(new Event('vp-local-playing'));},mp3);
 await p.waitForFunction((n)=>document.querySelectorAll('#lpChList li').length>n,before);
 const names=await p.evaluate(()=>[...document.querySelectorAll('#lpChList li')].map(l=>l.textContent));
 assert.ok(names.some(t=>/Intro/.test(t)),'Intro chapter listed: '+names.join('|'));
 console.log('PASS embedded chapters are added to the local chapter list');
}).catch(e=>{console.error(e);process.exitCode=1;});
