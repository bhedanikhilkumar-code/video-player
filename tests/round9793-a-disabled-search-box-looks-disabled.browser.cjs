const assert=require('node:assert/strict');
// Round 9793 (worker 5): a disabled control that looks enabled.
//
// Measured on a booted page: 112 disabled or aria-disabled controls are on screen. 105 of them are dimmed to
// opacity .45 and the rest are native checkboxes and range sliders, which the browser itself draws faded. One
// was neither: #folderSearch276, the search box inside the "Browse media folder" card, is disabled until a
// folder is picked, and its disabled render is pixel-identical to its enabled render - the same white rounded
// box with the same border. A person opens the card, sees "Search folders" and a box that looks ready, clicks
// it and types, and nothing happens: no caret, no text, no word about why.
//
// The app's own visual language for this is opacity .45, so that is what the box uses now. The test asserts the
// two states differ and that the box is still disabled, so a later change cannot make it look ready again.
require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{const d=document.getElementById('folderBrowser276');if(d)d.open=true;});
await p.waitForTimeout(300);
const box=p.locator('#folderSearch276');
assert.equal(await box.count(),1,'premise: the folder search box exists');
assert.equal(await box.isDisabled(),true,'premise: it is disabled until a folder is picked');
const read=()=>p.evaluate(()=>{const el=document.getElementById('folderSearch276');const cs=getComputedStyle(el);const r=el.getBoundingClientRect();return {opacity:+cs.opacity,border:cs.borderColor,bg:cs.backgroundColor,w:Math.round(r.width),h:Math.round(r.height)};});
const off=await read();
assert.ok(off.w>100&&off.h>20,'premise: the box has a box ('+off.w+'x'+off.h+')');
assert.ok(off.opacity<0.99,'a disabled search box must not look ready: the app dims its other disabled controls to .45 and this one is at opacity '+off.opacity);
await p.evaluate(()=>{document.getElementById('folderSearch276').disabled=false;});
await p.waitForTimeout(150);
const on=await read();
assert.ok(on.opacity>off.opacity,'the two states must look different: disabled '+off.opacity+' vs enabled '+on.opacity);
await p.evaluate(()=>{document.getElementById('folderSearch276').disabled=true;});
console.log('PASS round 9793: the disabled folder search box is dimmed ('+off.opacity+') like the rest of the page, and looks different from the same box enabled ('+on.opacity+')');
});
