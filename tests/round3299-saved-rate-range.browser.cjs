const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
require('./round538-harness.cjs')(async({p,boot,errors})=>{
  await p.evaluate(()=>{localStorage.setItem('vp-lp.v1',JSON.stringify({rate:0.01,gain:100}));});
  await boot();
  await p.locator('#lpFile').setInputFiles({name:'tiny-rate.wav',mimeType:'audio/wav',buffer:wav(3)});
  await p.waitForFunction(()=>lpVideo.readyState>=1,null,{timeout:8000});
  const r=await p.evaluate(()=>lpVideo.playbackRate);
  assert.equal(r,1,'a saved speed below what the browser can play must fall back to 1x, got '+r);
  assert.deepEqual(errors,[],'opening a file with a bad saved speed must not raise an error');
  console.log('PASS a saved speed below 0.0625x falls back to 1x and the file still opens');
}).catch(e=>{console.error(e);process.exitCode=1});
