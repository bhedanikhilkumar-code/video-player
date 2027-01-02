const assert=require('node:assert/strict');
function wav(sec,rate=8000){const n=sec*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(3000*Math.sin(i/8)),44+i*2);return b;}
require('./round538-harness.cjs')(async({p})=>{
  await p.locator('#lpFile').setInputFiles({name:'song.wav',mimeType:'audio/wav',buffer:wav(10)});
  await p.waitForFunction(()=>lpVideo.readyState>=1);
  const before=await p.evaluate(()=>document.getElementById('clipTypedTa586').getAttribute('aria-label'));
  await p.locator('#langBtn').click();
  await p.waitForTimeout(500);
  const hi=await p.evaluate(()=>document.getElementById('clipTypedTa586').getAttribute('aria-label'));
  assert.notEqual(hi,before,'aria-label should repaint in Hindi: '+hi);
  assert.equal(hi,'टाइप की रेंज जोड़ें',hi);
  await p.locator('#langBtn').click();
  await p.waitForTimeout(500);
  const gu=await p.evaluate(()=>document.getElementById('clipTypedTa586').getAttribute('aria-label'));
  assert.equal(gu,'ટાઇપ કરેલી રેન્જ ઉમેરો',gu);
  console.log('PASS typed-ranges textarea aria-label follows the language switch');
}).catch(e=>{console.error(e);process.exitCode=1});
