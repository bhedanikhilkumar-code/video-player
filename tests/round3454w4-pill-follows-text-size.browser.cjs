const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3454: the moving pill in the feature band takes its width from the active chip. The text-size
// setting only swaps a class on the root element - no scroll, no resize, no mutation inside the band -
// so nothing recomputed the pill: switching Larger text on widened every chip and left the pill 4px
// short of the chip it sits on (measured at 320px), and switching it off left it too wide.
await p.setViewportSize({width:320,height:568});
await p.waitForTimeout(700);
const sig=()=>p.evaluate(()=>{const pill=document.getElementById('featBand').querySelector('.fx-nav-pill');const r=pill.getBoundingClientRect();return Math.round(r.left)+','+Math.round(r.width);});
const atRest=async()=>{let prev='';for(let i=0;i<24;i++){const n=await sig();if(n===prev)return true;prev=n;await p.waitForTimeout(150);}return false;};
const read=()=>p.evaluate(()=>{const band=document.getElementById('featBand'),pill=band.querySelector('.fx-nav-pill');
 const act=band.querySelector('.feat.active')||band.querySelector('.feat');
 const pb=pill.getBoundingClientRect(),ab=act.getBoundingClientRect();
 return {pillW:Math.round(pb.width),chipW:Math.round(ab.width),dx:Math.round(pb.left-ab.left),dr:Math.round(pb.right-ab.right),chip:act.textContent.trim().slice(0,12)};});
await atRest();
const before=await read();
await p.evaluate(()=>document.documentElement.classList.add('big-text'));
await p.waitForTimeout(500);
await atRest();
const after=await read();
assert.ok(after.chipW>before.chipW,'the larger text really widened the chip ('+before.chipW+'px to '+after.chipW+'px)');
assert.ok(Math.abs(after.dr)<=1&&Math.abs(after.dx)<=1,'the pill did not follow the wider chip: pill '+after.pillW+'px against chip '+after.chipW+'px, edges off by '+after.dx+'/'+after.dr);
await p.evaluate(()=>document.documentElement.classList.remove('big-text'));
await p.waitForTimeout(500);
await atRest();
const back=await read();
assert.ok(Math.abs(back.dr)<=1&&Math.abs(back.dx)<=1,'the pill did not follow the chip back: edges off by '+back.dx+'/'+back.dr);
assert.deepEqual(errors,[]);
console.log('PASS: the band pill follows the active chip when Larger text goes on and off (pill '+before.pillW+' then '+after.pillW+' then '+back.pillW+'px against chips '+before.chipW+'/'+after.chipW+'/'+back.chipW+'px at 320px).');
});
