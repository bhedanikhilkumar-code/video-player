const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
// Round 5547: a startup budget for how much the page builds before it is ready.
// This is deliberately not a timing test. Timings move with the machine and with whatever
// else is running, so a millisecond budget gets ignored and then deleted. What is counted
// here is deterministic: three loads of the same build created the same number of elements
// every time, so a change in the number means a real change in what startup does.
//
// Ceilings carry headroom over the worst of three measured loads:
//   elements created before ready: 5940 measured, 10000 allowed
//   elements in the document:      8482 measured, 11000 allowed
// The churn this round removed was 41,279 elements at ready (the What's new card rebuilt
// ten rows for every announcement), so a regression of that shape trips this immediately,
// while a new feature can still bring its own card and controls without touching it.
// If you added something that legitimately builds more at startup, raise the number here
// with your own measurement in the commit message. Do not delete the assertion.
const MAX_CREATED=10000, MAX_NODES=11000;
await p.addInitScript(()=>{
  window.__ce5547=0;
  const orig=Document.prototype.createElement;
  Document.prototype.createElement=function(){window.__ce5547++;return orig.apply(this,arguments);};
});
const runs=[];
for(let i=0;i<3;i++){
  await boot();
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:20000});
  runs.push(await p.evaluate(()=>({created:window.__ce5547,nodes:document.getElementsByTagName('*').length})));
}
const worst={created:Math.max(...runs.map(r=>r.created)),nodes:Math.max(...runs.map(r=>r.nodes))};
const show='three loads '+JSON.stringify(runs)+', worst '+JSON.stringify(worst);
assert.ok(worst.created<=MAX_CREATED,'startup created '+worst.created+' elements before the app was ready, over the budget of '+MAX_CREATED+' ('+show+'). Something at startup is building elements it throws away; if it is a new feature, raise MAX_CREATED here with its measured numbers.');
assert.ok(worst.nodes<=MAX_NODES,'startup left '+worst.nodes+' elements in the document, over the budget of '+MAX_NODES+' ('+show+'). If a new feature added this much DOM, raise MAX_NODES here with its measured numbers.');
assert.deepEqual(errors,[]);
console.log('PASS startup budget held: '+show);
});
