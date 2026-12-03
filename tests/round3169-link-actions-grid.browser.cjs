const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p})=>{
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(600);
const r=await p.evaluate(()=>{const g=i=>document.getElementById(i).getBoundingClientRect();return {l:g('loadBtn'),q:g('queueBtn'),n:g('queueNextBtn'),pa:g('pasteLinkBtn'),pl:g('plBtn'),yt:g('ytSearchBtn')}});
assert.ok(Math.abs(r.q.top-r.n.top)<1&&Math.abs(r.q.width-r.n.width)<1,'queue pair not even');
assert.ok(Math.abs(r.pl.top-r.yt.top)<1&&Math.abs(r.pl.width-r.yt.width)<1,'playlist pair not even');
assert.ok(r.l.width>r.q.width*1.8&&r.pa.width>r.q.width*1.8,'Load and Paste should fill the row');
console.log('PASS the link card actions sit in an even grid on phones');});
