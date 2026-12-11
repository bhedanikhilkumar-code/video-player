const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3439: the local player's slider rows - volume boost, zoom, bass, middle, treble, balance - kept
// their 13px label and value with Larger text on, while the picked-file name and the error line in the
// same card grew to 16px. The label is the only thing that says what the slider does and the bold value
// is the only thing that says where it is set, so both have to follow the setting.
const IDS=['lpGainLab','lpGainVal','lpEqBLab','lpEqBVal','lpEqMLab','lpEqMVal','lpEqTLab','lpEqTVal','lpBalLab','lpBalVal','lpZoomLab','lpZoomVal'];
const read=()=>p.evaluate(ids=>{
 const out={};
 for(const id of ids){const el=document.getElementById(id);if(!el)continue;
  const cs=getComputedStyle(el);const r=el.getBoundingClientRect();
  out[id]={px:parseFloat(cs.fontSize),shown:r.width>0&&r.height>0,clipped:el.scrollWidth>el.clientWidth+1,
   txt:(el.textContent||'').trim().slice(0,16),
   inside:(()=>{const card=(el.closest('.ctl-card')||el.closest('section'));if(!card)return true;
     const cr=card.getBoundingClientRect();return r.left>=cr.left-1&&r.right<=cr.right+1;})()};}
 return out;},IDS);
await p.setViewportSize({width:390,height:844});
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(1600);
const base=await read();
const seen=Object.keys(base);
assert.ok(seen.length>=10,'the slider rows are on screen ('+seen.join(',')+')');
for(const id of seen) assert.ok(base[id].px<=14,'before the setting these labels are small ('+id+' '+base[id].px+'px)');
await p.evaluate(()=>{const e=document.querySelector('#a11yBig');if(e&&!e.checked)e.click();});
await p.waitForTimeout(900);
const big=await read();
for(const id of seen){
 assert.ok(big[id].px>=17,'with Larger text on the label and value grow: '+id+' is '+big[id].px+'px ("'+big[id].txt+'")');
}
// and the longer labels still fit the card at the narrowest phone width
await p.setViewportSize({width:320,height:568});
await p.waitForTimeout(700);
const narrow=await read();
for(const id of seen){
 assert.equal(narrow[id].clipped,false,id+' does not clip at 320px ('+narrow[id].txt+')');
 assert.equal(narrow[id].inside,true,id+' stays inside the card at 320px');
}
assert.deepEqual(errors,[]);
console.log('PASS The volume boost, zoom, EQ and balance labels and values follow Larger text ('+big['lpGainLab'].px+'px) and stay inside the card at 320px');
});
