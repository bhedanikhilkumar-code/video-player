const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13184 (w17): Remembered videos clamps a title to two lines and shows only its beginning, and the beginning is
// where two titles agree - the part that tells them apart is at the end. The row now shows its first line and the last
// stretch of the same name. The memory line under it is a list of whole facts joined by " . ", and it cut the last letter
// of its last word ("intro skip" read "intro ski"); when it does not fit, whole items now go from the end and a trailing
// ellipsis says the row is showing less than it knows. The guard asserts what a person sees, in both directions.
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
  localStorage.setItem('vp-vmem.v1',JSON.stringify({
    aaaaaaaaaaa:{speed:1.5,vol:0.8,cc:true},
    bbbbbbbbbbb:{speed:1.25,vol:0.6,intro:5},
    ccccccccccc:{speed:2}
  }));
}catch(e){}},{a:A,b:B});
await boot();
await p.waitForTimeout(800);
// The list lives in the controls panel, which the app shows once a video loads; the repo's own tests open it the same way.
// The panel is opened first and the rows are read after a frame: the row's own split waits for a laid-out box, so reading
// in the same breath as opening would measure the un-split row and call the fix broken.
await p.evaluate(()=>{ const ctl=document.getElementById('controls'); if(ctl){ctl.hidden=false;ctl.style.display='block';} });
await p.waitForTimeout(2500);
const rows=await p.evaluate(()=>{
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
  return Array.from(document.querySelectorAll('#vmemList280 button.lib-open')).map((b)=>{
    const box=b.querySelector('span'); const t=box&&box.children[0]; const m=b.querySelector('.cont-meta');
    return {title:t?vis(t):'', titleH:t?Math.round(t.getBoundingClientRect().height):0, meta:m?vis(m):'', metaFull:m?m.textContent:''};
  });
});
assert.ok(rows.length>=3,'the Remembered videos list shows the three seeded rows ('+rows.length+')');
assert.ok(rows[0].title.endsWith('भाग एक'),'the first row shows the end of its own title ('+JSON.stringify(rows[0].title.slice(-18))+')');
assert.ok(rows[1].title.endsWith('भाग दो'),'the second row shows the end of its own title ('+JSON.stringify(rows[1].title.slice(-18))+')');
assert.notEqual(rows[0].title,rows[1].title,'the two rows do not read the same ('+JSON.stringify([rows[0].title.slice(-16),rows[1].title.slice(-16)])+')');
assert.equal(rows[2].title.includes('\u2026'),false,'a short title is not elided ('+JSON.stringify(rows[2].title)+')');
assert.ok(rows[0].titleH<=40&&rows[1].titleH<=40,'a split title still takes two lines ('+rows[0].titleH+', '+rows[1].titleH+')');
// The line that fits keeps every fact and claims nothing was dropped.
assert.equal(rows[0].meta,'speed \u00b7 volume \u00b7 subtitles','a memory line that fits keeps every fact ('+JSON.stringify(rows[0].meta)+')');
assert.equal(rows[0].meta.includes('\u2026'),false,'and does not pretend to be shortened');
// The line that does not fit drops whole facts and says so - never half a word.
assert.ok(rows[1].meta.endsWith('\u2026'),'the row that had to drop a fact says so ('+JSON.stringify(rows[1].meta)+')');
assert.equal(rows[1].meta.includes('ski'),false,'no word is left cut in half ('+JSON.stringify(rows[1].meta)+')');
assert.ok(rows[1].meta.includes('speed')&&rows[1].meta.includes('volume'),'the facts that fit are still named ('+JSON.stringify(rows[1].meta)+')');
assert.equal(rows[2].meta,'speed','a short memory line is untouched ('+JSON.stringify(rows[2].meta)+')');
const spill=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,vw:window.innerWidth}));
assert.ok(spill.sw<=spill.vw+1,'nothing pushes the page sideways ('+spill.sw+' vs '+spill.vw+')');
console.log('PASS remembered rows show the end of their title, and their memory line drops whole facts and says so');
});
