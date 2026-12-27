const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.keyboard.press('Control+k');
await p.waitForSelector('#vpPal[open]');
await p.waitForTimeout(600);
const live=()=>p.evaluate(()=>{
 const r=document.getElementById('vpPalLive');
 if(!r)return {missing:true};
 const cs=getComputedStyle(r),b=r.getBoundingClientRect();
 return {text:r.textContent.trim(),role:r.getAttribute('role'),ariaLive:r.getAttribute('aria-live'),
  inDialog:!!r.closest('#vpPal'),display:cs.display,visible:b.width>1||b.height>1,
  clip:cs.clipPath,overflow:cs.overflow,pos:cs.position};
});
const label=await p.evaluate(()=>{const a=document.querySelector('#vpPalList .vp-pal-item.is-act span');return a?a.textContent.trim():'';});
const before=await live();
assert.ok(!before.missing,'the palette has a status region for pin changes');
assert.equal(before.role,'status','it is a status region ('+before.role+')');
assert.equal(before.ariaLive,'polite','and it announces politely ('+before.ariaLive+')');
assert.ok(before.inDialog,'it lives inside the search dialog');
assert.equal(before.visible,false,'it is not painted on screen ('+JSON.stringify(before)+')');
await p.keyboard.press('Shift+Enter');
await p.waitForTimeout(500);
const pinned=await live();
assert.ok(pinned.text.indexOf('Pinned')>=0,'pinning says so in the status region ('+pinned.text+')');
assert.ok(label&&pinned.text.indexOf(label)>=0,'and names the row it pinned ('+pinned.text+' vs '+label+')');
await p.keyboard.press('Shift+Enter');
await p.waitForTimeout(500);
const unpinned=await live();
assert.ok(unpinned.text.indexOf('Pin removed')>=0,'unpinning says so too ('+unpinned.text+')');
assert.equal(unpinned.visible,false,'the message stays off screen once it has text ('+JSON.stringify(unpinned)+')');
assert.ok(/inset\(50%\)/.test(unpinned.clip)||unpinned.overflow==='hidden','it is clipped, not merely empty ('+unpinned.clip+' / '+unpinned.overflow+')');
assert.notEqual(unpinned.text,pinned.text,'the message changes between the two states');
assert.deepEqual(errors,[]);
console.log('PASS pinning from the keyboard announces itself ('+JSON.stringify([pinned.text,unpinned.text])+')');
});
