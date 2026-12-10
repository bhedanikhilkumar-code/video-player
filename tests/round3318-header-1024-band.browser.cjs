const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const read=()=>p.evaluate(()=>{const h=document.querySelector('header.site-head'),t=document.querySelector('.brand h1');
 return {head:Math.round(h.getBoundingClientRect().height),h1:Math.round(t.getBoundingClientRect().width),scrollW:document.documentElement.scrollWidth,innerW:innerWidth};});
for(const w of [1021,1024,1039]){
 await p.setViewportSize({width:w,height:768});await p.waitForTimeout(300);
 const v=await read();
 assert.ok(v.head<=160,'the header stays a header at '+w+'px wide (was 542px with the title stacked one letter per line, now '+v.head+'px)');
 assert.ok(v.h1>=100,'the title keeps a usable width at '+w+'px ('+v.h1+'px)');
 assert.equal(v.scrollW,v.innerW,'no sideways scrolling at '+w+'px');
}
await p.setViewportSize({width:1280,height:800});await p.waitForTimeout(300);
const wide=await read();
assert.ok(wide.head<=120,'the wide one-line header is unchanged ('+wide.head+'px)');
await p.setViewportSize({width:900,height:800});await p.waitForTimeout(300);
const mid=await read();
assert.ok(mid.h1>=100,'the two-row header still shows the title at 900px ('+mid.h1+'px)');
assert.deepEqual(errors,[]);console.log('PASS the header keeps its title readable from 1021 to 1039px wide');});
