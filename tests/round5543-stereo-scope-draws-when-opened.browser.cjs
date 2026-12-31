const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.waitForTimeout(400);
const closed=await p.evaluate(()=>{const c=document.getElementById('ssCanvas553');const card=document.getElementById('stereoScope553');
 return {open:!!(card&&card.open),px:Array.from(c.getContext('2d').getImageData(1,1,1,1).data)};});
assert.equal(closed.open,false,'the stereo scope card starts closed');
assert.equal(closed.px[3],0,'a closed stereo scope paints nothing at startup (pixel '+JSON.stringify(closed.px)+')');
const opened=await p.evaluate(async()=>{const card=document.getElementById('stereoScope553');card.open=true;
 await new Promise(r=>setTimeout(r,400));
 const c=document.getElementById('ssCanvas553');return Array.from(c.getContext('2d').getImageData(1,1,1,1).data);});
assert.equal(opened[3],255,'opening the card paints the plot ('+JSON.stringify(opened)+')');
assert.deepEqual(opened.slice(0,3),[7,16,24],'the plot keeps its own background colour ('+JSON.stringify(opened)+')');
assert.deepEqual(errors,[]);
console.log('PASS the stereo scope paints on first open instead of at startup, and still paints when opened');
});
