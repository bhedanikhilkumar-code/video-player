const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 8417 restatement: the header's own box, not the document. documentElement.scrollWidth on this page is always
// wider than the screen because #featNav is a horizontal scroller and body has overflow-x: clip, so the page does not
// pan and that number never described the header. This measures the header's and the title's right edge against the
// viewport instead; the page-level claim belongs to round 8417 and is not repeated here.
const read=()=>p.evaluate(()=>{const h=document.querySelector('header.site-head'),t=document.querySelector('.brand h1');
 const hr=h.getBoundingClientRect(),tr=t.getBoundingClientRect();
 return {head:Math.round(hr.height),h1:Math.round(tr.width),headL:Math.round(hr.left),headR:Math.round(hr.right),h1R:Math.round(tr.right),innerW:innerWidth};});
for(const w of [1021,1024,1039]){
 await p.setViewportSize({width:w,height:768});await p.waitForTimeout(300);
 const v=await read();
 assert.ok(v.head<=160,'the header stays a header at '+w+'px wide (was 542px with the title stacked one letter per line, now '+v.head+'px)');
 assert.ok(v.h1>=100,'the title keeps a usable width at '+w+'px ('+v.h1+'px)');
 assert.ok(v.headL>=-0.5&&v.headR<=v.innerW,'the header stays inside the screen at '+w+'px ('+v.headL+'..'+v.headR+' of '+v.innerW+')');
 assert.ok(v.h1R<=v.innerW,'the title ends inside the screen at '+w+'px ('+v.h1R+' of '+v.innerW+')');
}
for(const w of [320,390]){
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(300);
 const v=await read();
 assert.ok(v.headL>=-0.5&&v.headR<=v.innerW,'the header stays inside a '+w+'px phone screen ('+v.headL+'..'+v.headR+' of '+v.innerW+')');
 assert.ok(v.h1R<=v.innerW,'the title ends inside a '+w+'px phone screen ('+v.h1R+' of '+v.innerW+')');
}
await p.setViewportSize({width:1280,height:800});await p.waitForTimeout(300);
const wide=await read();
assert.ok(wide.head<=120,'the wide one-line header is unchanged ('+wide.head+'px)');
await p.setViewportSize({width:900,height:800});await p.waitForTimeout(300);
const mid=await read();
assert.ok(mid.h1>=100,'the two-row header still shows the title at 900px ('+mid.h1+'px)');
assert.deepEqual(errors,[]);console.log('PASS the header keeps its title readable from 1021 to 1039px wide');});
