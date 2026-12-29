const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13154 (w17): a picked file's name is printed in the picker row and in the player card. The card wraps it
// (overflow-wrap:anywhere); the picker did not, so a 244-character Hindi name with no spaces to break at laid out 1331 px
// wide inside a 268 px row at 320 - the name ran off the screen and the row scrolled sideways to read it. The defect was
// the disagreement between the two places; the card already behaved. The guard holds three names so a fix tuned to the
// unbroken one cannot break the ordinary ones: a word with no spaces, a name with spaces, and a name that is only emoji.
await p.setViewportSize({width:320,height:640});
await c.addInitScript(()=>{try{localStorage.setItem('vp-tour.v1','1');}catch(e){}});
await boot();
await p.waitForFunction(()=>document.getElementById('vpToast')!==null,null,{timeout:60000});
await p.waitForTimeout(600);
const CASES=[
  ['unbroken', 'बहुत'.repeat(60)+'.wav'],
  ['with spaces', 'गुजराती गीत संग्रह की नकल और एक लंबा नाम जिसमें जगह है.wav'],
  ['emoji only', '🎬🎵🎧🔥🎯🎸🎹🥁🎺🎻🪕🎤'.repeat(3)+'.wav']
];
for(const pair of CASES){
  const label=pair[0], name=pair[1];
  await p.evaluate((n)=>{
    const inp=document.getElementById('lpFile');
    const dt=new DataTransfer();
    dt.items.add(new File([new Uint8Array(1024)],n,{type:'audio/wav'}));
    inp.files=dt.files;
    inp.dispatchEvent(new Event('change',{bubbles:true}));
  },name);
  await p.waitForTimeout(700);
  const m=await p.evaluate(()=>{
    const el=document.getElementById('lpPickName');
    const row=document.getElementById('lpPickRow');
    const r=el.getBoundingClientRect();
    return {len:el.textContent.length,elSW:el.scrollWidth,elCW:el.clientWidth,rowSW:row.scrollWidth,rowW:row.clientWidth,right:Math.round(r.right),vw:window.innerWidth};
  });
  assert.ok(m.len>20,'the '+label+' name is the one being measured ('+m.len+' characters)');
  assert.ok(m.elSW<=m.elCW+1,label+': the picker does not scroll sideways to show the name (scrollWidth '+m.elSW+' vs clientWidth '+m.elCW+')');
  assert.ok(m.rowSW<=m.rowW+1,label+': the picker row stays inside its own width ('+m.rowSW+' vs '+m.rowW+')');
  assert.ok(m.right<=m.vw+1,label+': the name does not run off the screen ('+m.right+' vs viewport '+m.vw+')');
}
console.log('PASS a long file name wraps in the picker instead of running off the row, with and without spaces');
});
