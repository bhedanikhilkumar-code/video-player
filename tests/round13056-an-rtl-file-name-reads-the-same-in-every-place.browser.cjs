const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13056 (w17): the app prints a picked file's name in three places. One of them (.file-name) carries dir="auto",
// so an Arabic name reads right-to-left with its extension at the logical end; the other two stayed direction:ltr with
// unicode-bidi normal, so the same name put ".wav" at the reading START. Measured at 320 with a file named
// ملف-تجربة-1234567890.wav: .file-name put the extension at x=127 against a first character at 164, the picker at 161 against 155.
await p.setViewportSize({width:320,height:640});
await c.addInitScript(()=>{try{localStorage.setItem('vp-tour.v1','1');}catch(e){}});
await boot();
await p.waitForFunction(()=>document.getElementById('vpToast')!==null,null,{timeout:60000});
await p.waitForTimeout(600);
const NAME='ملف-تجربة-1234567890';
await p.evaluate((n)=>{
  const inp=document.getElementById('lpFile');
  const dt=new DataTransfer();
  dt.items.add(new File([new Uint8Array(2048)],n+'.wav',{type:'audio/wav'}));
  inp.files=dt.files;
  inp.dispatchEvent(new Event('change',{bubbles:true}));
},NAME);
await p.waitForTimeout(900);
const read=(sel)=>p.evaluate((s)=>{
  const el=document.querySelector(s);
  if(!el) return {missing:true};
  const node=el.firstChild;
  if(!node||node.nodeType!==3) return {notText:true};
  const t=node.textContent,n=t.length;
  const rect=(a,b)=>{const rg=document.createRange();rg.setStart(node,a);rg.setEnd(node,b);return rg.getBoundingClientRect();};
  const first=rect(0,1),ext=rect(n-4,n);
  return {dir:getComputedStyle(el).direction,firstLeft:Math.round(first.left),extLeft:Math.round(ext.left),extAfterFirst:ext.left>first.left,text:t};
},sel);
const card=await read('.file-name');
assert.ok(!card.missing&&!card.notText,'the reference card prints the name');
assert.equal(card.extAfterFirst,false,'the reference puts the extension at the logical end of an RTL name ('+JSON.stringify(card)+')');
for(const pair of [['the picker','#lpPickName'],['the recovery line','#recoverySource346']]){
  const m=await read(pair[1]);
  assert.ok(!m.missing,'the name is printed in '+pair[0]);
  assert.equal(m.extAfterFirst,false,pair[0]+' reads an RTL name the way the reference card does, with the extension last ('+JSON.stringify(m)+')');
}
console.log('PASS an RTL file name reads the same in every place that prints it');
});
