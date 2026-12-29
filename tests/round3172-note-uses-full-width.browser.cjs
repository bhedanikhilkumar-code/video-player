const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p})=>{
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(600);
const r=await p.evaluate(()=>{const n=document.querySelector('#about .note');const cs=getComputedStyle(n);const tog=document.querySelector('#about .sec-toggle');return {pr:parseFloat(cs.paddingRight),fc:parseFloat(getComputedStyle(n.firstElementChild).paddingRight)}});
assert.ok(r.pr<=20,'note right padding '+r.pr);assert.ok(r.fc>=40,'title keeps room for the toggle '+r.fc);
console.log('PASS a note keeps toggle room on its title line only and uses the full width below');});
