const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
require('./round538-harness.cjs')(async({p,boot,errors})=>{
  await p.evaluate(()=>{
    const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.lpSpdMem299=true;localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));
    localStorage.setItem('vp-lpspeeds.v1',JSON.stringify({'wild.wav':100,'zero.wav':0,'neg.wav':-2,'ok.wav':1.5}));
  });
  await boot();
  for(const [name,want] of [['wild.wav',1],['zero.wav',1],['neg.wav',1],['ok.wav',1.5]]){
    await p.locator('#lpFile').setInputFiles({name,mimeType:'audio/wav',buffer:wav(3)});
    await p.waitForFunction(n=>lpVideo.readyState>=1&&lpVideo.dataset.fileName276===n,name);
    await p.waitForTimeout(150);
    const r=await p.evaluate(()=>lpVideo.playbackRate);
    assert.equal(r,want,name+' should play at '+want+' but plays at '+r);
  }
  assert.deepEqual(errors,[],'a stored out-of-range speed must not raise an error');
  console.log('PASS remembered speeds outside the browser range are ignored');
}).catch(e=>{console.error(e);process.exitCode=1});
