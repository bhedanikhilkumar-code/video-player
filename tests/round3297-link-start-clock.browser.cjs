const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p})=>{
  const r=await p.evaluate(()=>{const f=__vpLinkStart3297,u='https://youtu.be/dQw4w9WgXcQ?t=';return {bad:[f(u+'1:75'),f(u+'12:99'),f(u+'1:61:00'),f(u+'1:02:75')],good:[f(u+'1:02:03'),f(u+'12:30'),f(u+'75:00'),f(u+'90')]};});
  assert.deepEqual(r.bad,[null,null,null,null],'impossible clock starts must be ignored: '+JSON.stringify(r.bad));
  assert.deepEqual(r.good,[3723,750,4500,90]);
  console.log('PASS link start times accept real clock readings only');
}).catch(e=>{console.error(e);process.exitCode=1});
