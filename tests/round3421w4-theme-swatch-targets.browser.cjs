const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3421: the eight theme swatches are the shortest buttons in the settings - 38px tall, with the
// colour dot inside them only 22px - so "Bigger tap targets" left them under the app's own 44px line.
// They hold it in that mode now, and stay at their own height with the mode off.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
try{await open();}catch(e){}
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}},sel);
const rowId=await p.evaluate(()=>{const b=document.querySelector('.dt-chip');return b&&b.parentElement?(b.parentElement.id||''):'';});
assert.ok(rowId,'the theme swatch row is in the page ('+rowId+')');
await reveal('#'+rowId);
await p.waitForTimeout(300);
const measure=()=>p.evaluate(()=>{
 const chips=[...document.querySelectorAll('.dt-chip')].filter(c=>{const b=c.getBoundingClientRect();return b.width>1&&b.height>1&&!c.closest('[hidden]');});
 return {on:document.documentElement.classList.contains('big-tap'),n:chips.length,
  short:chips.filter(c=>c.getBoundingClientRect().height<43.5).map(c=>c.dataset.pal+'='+Math.round(c.getBoundingClientRect().height))};});
const off=await measure();
assert.ok(off.n>=8,'all the swatches are measured ('+off.n+')');
assert.ok(off.short.length>=8,'with the mode off they keep their own 38px height ('+off.short.join(', ')+')');
const tap=await p.$('#a11yTap');
assert.ok(tap,'the Bigger tap targets toggle is in the page');
await tap.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(700);
const on=await measure();
assert.equal(on.on,true,'Bigger tap targets is on');
assert.deepEqual(on.short,[],'every theme swatch reaches the 44px line with the mode on, still short: '+on.short.join(', '));
assert.deepEqual(errors,[]);
console.log('PASS All '+on.n+' theme swatches reach the 44px line with Bigger tap targets on, and keep their own height with it off');
});
