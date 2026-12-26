const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
require('./round538-harness.cjs')(async({p,boot,errors})=>{
  const buf=wav(3);
  const key='bad-chapters.wav|'+buf.length;
  await p.evaluate(k=>{const o={};o[k]='not a list';o['other.wav|1']={t:5};localStorage.setItem('vp-chapters.v1',JSON.stringify(o));},key);
  await boot();
  await p.locator('#lpFile').setInputFiles({name:'bad-chapters.wav',mimeType:'audio/wav',buffer:buf});
  await p.waitForFunction(()=>lpVideo.readyState>=1,null,{timeout:8000});
  await p.waitForTimeout(500);
  assert.equal(await p.locator('#chAdd, #lpChAdd').first().isDisabled().catch(()=>false),false,'chapter add must stay usable');
  assert.deepEqual(errors,[],'a damaged chapter store must not raise page errors: '+JSON.stringify(errors));
  console.log('PASS a damaged saved chapter entry is ignored instead of breaking the chapter list');
}).catch(e=>{console.error(e);process.exitCode=1});
