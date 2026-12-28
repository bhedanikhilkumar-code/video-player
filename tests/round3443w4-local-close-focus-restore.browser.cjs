const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3443: closing the local card dropped focus on <body>. The close handler aims focus at the
// #lpFile input, but that input is hidden (the visible opener is the "Choose files" chip), so the
// focus() call could not take and a keyboard user's next Tab restarted at the top of the page.
await p.setViewportSize({width:390,height:844});
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(1600);
const open=await p.evaluate(()=>{const c=document.getElementById('lpClose');return {disabled:c.disabled,vidHidden:document.getElementById('lpVideo').hidden};});
assert.equal(open.disabled,false,'the card is open and its Close chip is live');
assert.equal(open.vidHidden,false,'and the video is on screen');
await p.evaluate(()=>document.getElementById('lpClose').focus());
assert.equal(await p.evaluate(()=>document.activeElement.id),'lpClose','the Close chip takes focus');
await p.keyboard.press('Enter');
await p.waitForTimeout(900);
const closed=await p.evaluate(()=>({vidHidden:document.getElementById('lpVideo').hidden,disabled:document.getElementById('lpClose').disabled}));
assert.equal(closed.vidHidden,true,'Enter on Close closes the card');
assert.equal(closed.disabled,true,'and the Close chip goes back to disabled');
const after=await p.evaluate(()=>{const a=document.activeElement;
 const box=a&&a!==document.body?a.getBoundingClientRect():null;
 return {id:a?a.id:'',tag:a?a.tagName:'',visible:!!(a&&a.offsetParent!==null&&box&&box.width>0),
  txt:a?(a.textContent||'').trim().slice(0,20):'',ring:getComputedStyle(a).outlineStyle};});
assert.notEqual(after.tag,'BODY','focus does not fall back to the document body when the card closes');
assert.equal(after.id,'lpPickBtn','focus returns to the visible "Choose files" chip that opens the card');
assert.ok(after.visible,'and that chip is on screen so its focus ring can be seen');
assert.equal(errors.length,0,'no console errors: '+errors.join(' | '));
console.log('PASS close restores focus to '+after.id+' ("'+after.txt+'"), visible='+after.visible+', outline='+after.ring);
process.exit(0);});
