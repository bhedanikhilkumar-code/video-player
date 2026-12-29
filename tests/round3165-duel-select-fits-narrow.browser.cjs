const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p})=>{
await p.setViewportSize({width:280,height:700});await p.waitForTimeout(1200);
const r=await p.evaluate(()=>['duSrc','duSize'].map(i=>{const s=document.getElementById(i);return [Math.round(s.getBoundingClientRect().right),document.documentElement.clientWidth];}));
for(const [sr,w] of r)assert.ok(sr<=w,'duel select off screen: '+JSON.stringify(r));
console.log('PASS the Duel selects stay on screen at 280px');});
