const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13214 (w17): the recent chips are one line at most 200 px, and a long name was cut at the start, so two videos
// whose titles agree for 240 characters and differ at the end were one indistinguishable chip. The full name sits in a
// title attribute, which is a hover tooltip and this is a phone. A chip whose name does not fit now shows the start and the
// end of that name; a name that fits is untouched. The guard reads what a person can see, in both directions.
await p.setViewportSize({width:320,height:640});
const base='बहुत लंबा शीर्षक जो पहले दो सौ चालीस अक्षरों तक बिल्कुल एक जैसा है और अंत में अलग होता है '.repeat(3);
const A=base.slice(0,240)+' भाग एक', B=base.slice(0,240)+' भाग दो';
await c.addInitScript((d)=>{try{
  localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-library.v1',JSON.stringify({hist:[
    {id:'aaaaaaaaaaa',title:d.a,t:0,dur:1800},
    {id:'bbbbbbbbbbb',title:d.b,t:0,dur:1800},
    {id:'ccccccccccc',title:'Short one',t:0,dur:600}
  ],favs:[],later:[],queue:[]}));
}catch(e){}},{a:A,b:B});
await boot();
await p.waitForFunction(()=>document.querySelectorAll('#recentRow button.chip').length>0,null,{timeout:60000});
await p.waitForTimeout(1200);
const chips=await p.evaluate(()=>{
  const vis=(root)=>{
    const box=root.getBoundingClientRect(); let out='';
    const walk=(n)=>{
      if(n.nodeType===3){ const t=n.textContent||'';
        for(let i=0;i<t.length;i++){ const rg=document.createRange(); rg.setStart(n,i); rg.setEnd(n,i+1); const r=rg.getBoundingClientRect();
          if(r.height>0&&r.top>=box.top-1&&r.bottom<=box.bottom+1&&r.left>=box.left-1&&r.right<=box.right+1) out+=t[i]; }
        return; }
      Array.from(n.childNodes).forEach(walk);
    };
    walk(root); return out.replace(/\s+/g,' ').trim();
  };
  return Array.from(document.querySelectorAll('#recentRow button.chip')).map((b)=>({
    w: Math.round(b.getBoundingClientRect().width), visible: vis(b), split: b.classList.contains('rr-split') }));
});
assert.ok(chips.length>=3,'the recent row shows the three seeded chips ('+chips.length+')');
assert.ok(chips[0].visible.endsWith('भाग एक'),'the first chip shows the end of its own name ('+JSON.stringify(chips[0].visible.slice(-18))+')');
assert.ok(chips[1].visible.endsWith('भाग दो'),'the second chip shows the end of its own name ('+JSON.stringify(chips[1].visible.slice(-18))+')');
assert.notEqual(chips[0].visible,chips[1].visible,'the two chips do not read the same ('+JSON.stringify([chips[0].visible.slice(-16),chips[1].visible.slice(-16)])+')');
assert.equal(chips[2].visible,'Short one','a name that fits is untouched ('+JSON.stringify(chips[2].visible)+')');
assert.equal(chips[2].split,false,'and is not split');
assert.ok(chips[0].w<=200&&chips[1].w<=200,'a split chip keeps its 200 px width ('+chips[0].w+', '+chips[1].w+')');
const spill=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,vw:window.innerWidth}));
assert.ok(spill.sw<=spill.vw+1,'nothing pushes the page sideways ('+spill.sw+' vs '+spill.vw+')');
console.log('PASS two long recent chips that differ only at the end no longer read the same');
});
