const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13178 (w17): Continue watching clamps a title to two lines and shows only its beginning, and the beginning
// is where two titles agree - the part number that tells two episodes apart lives at the end. The row now shows its
// first line and the last stretch of the same name with a leading ellipsis. The meta line under it reads
// "position / total . time left" and cut its own end on long durations; the total is the least useful fact, so it is
// dropped only when the line would otherwise cut, and never inside a number.
// The guard asserts what a person sees, in both directions, not the DOM.
await p.setViewportSize({width:320,height:640});
const base='बहुत लंबा शीर्षक जो पहले दो सौ चालीस अक्षरों तक बिल्कुल एक जैसा है और अंत में अलग होता है '.repeat(3);
const A=base.slice(0,240)+' भाग एक', B=base.slice(0,240)+' भाग दो';
await c.addInitScript((d)=>{try{
  localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-library.v1',JSON.stringify({hist:[
    {id:'aaaaaaaaaaa',title:d.a,t:3754,dur:8100},
    {id:'bbbbbbbbbbb',title:d.b,t:900,dur:1800},
    {id:'ccccccccccc',title:'Short one',t:60,dur:600}
  ],favs:[],later:[],queue:[]}));
}catch(e){}},{a:A,b:B});
await boot();
await p.waitForFunction(()=>document.querySelectorAll('#continueList button.lib-open').length>0,null,{timeout:60000});
await p.waitForTimeout(1200);
const rows=await p.evaluate(()=>{
  const visibleText=(root)=>{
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
  return Array.from(document.querySelectorAll('#continueList button.lib-open')).map((b)=>{
    const box=b.querySelector('span'); const t=box&&box.children[0]; const m=b.querySelector('.cont-meta');
    return {title:t?visibleText(t):'', titleH:t?Math.round(t.getBoundingClientRect().height):0,
            meta:m?visibleText(m):'', metaFull:m?m.textContent:''};
  });
});
assert.ok(rows.length>=3,'the shelf shows the three seeded rows ('+rows.length+')');
assert.ok(rows[0].title.endsWith('भाग एक'),'the first row shows the end of its own title ('+JSON.stringify(rows[0].title.slice(-18))+')');
assert.ok(rows[1].title.endsWith('भाग दो'),'the second row shows the end of its own title ('+JSON.stringify(rows[1].title.slice(-18))+')');
assert.notEqual(rows[0].title,rows[1].title,'the two rows do not read the same ('+JSON.stringify([rows[0].title.slice(-16),rows[1].title.slice(-16)])+')');
assert.equal(rows[2].title.includes('\u2026'),false,'a short title is not elided ('+JSON.stringify(rows[2].title)+')');
assert.ok(rows[0].titleH<=40&&rows[1].titleH<=40,'a split title still takes two lines ('+rows[0].titleH+', '+rows[1].titleH+')');
// The long-duration meta: the total goes, the two facts a person acts on stay, and nothing is cut off the end.
assert.ok(rows[0].meta.includes('1:02:34'),'the long row still says where you are ('+JSON.stringify(rows[0].meta)+')');
assert.equal(rows[0].meta.includes('2:15:00'),false,'the long row dropped the total it could not fit ('+JSON.stringify(rows[0].meta)+')');
assert.ok(/left$/.test(rows[0].meta),'the long row still ends with how much is left ('+JSON.stringify(rows[0].meta)+')');
// The short-duration meta fits, so its total must stay - the fix is a measurement, not a rule that always drops it.
assert.ok(rows[1].meta.includes('30:00'),'a meta that fits keeps its total ('+JSON.stringify(rows[1].meta)+')');
assert.ok(/left$/.test(rows[1].meta),'and still ends with how much is left ('+JSON.stringify(rows[1].meta)+')');
const spill=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,vw:window.innerWidth}));
assert.ok(spill.sw<=spill.vw+1,'nothing pushes the page sideways ('+spill.sw+' vs '+spill.vw+')');

// The path a person meets when the shelf is not on screen: this card is rebuilt from a dozen places, some while it is
// hidden, and a row with no box has nothing to measure. Rebuild it hidden, show it, and the split has to arrive then.
await p.evaluate(()=>{ const w=document.getElementById('continueWrap'); if(w) w.style.display='none'; const b=document.getElementById('contSortBtn'); if(b) b.click(); });
await p.waitForTimeout(400);
const hiddenCase=await p.evaluate(()=>({rows:document.querySelectorAll('#continueList button.lib-open').length,split:document.querySelectorAll('#continueList .lib-t-split').length}));
assert.ok(hiddenCase.rows>=3,'the shelf is rebuilt while it is hidden ('+hiddenCase.rows+' rows)');
assert.equal(hiddenCase.split,0,'a row with no box is not split on a guess ('+hiddenCase.split+' split rows)');
await p.evaluate(()=>{ const w=document.getElementById('continueWrap'); if(w) w.style.display=''; });
await p.waitForTimeout(2500);
const shown=await p.evaluate(()=>{
  const visibleText=(root)=>{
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
  return Array.from(document.querySelectorAll('#continueList button.lib-open')).map((b)=>{ const box=b.querySelector('span'); const t=box&&box.children[0]; return t?visibleText(t):''; });
});
// The chip that rebuilt the shelf also re-sorted it, so the check names both rows by what they show, not by where they sit.
const endsA=shown.filter((t)=>t&&t.endsWith('भाग एक')).length, endsB=shown.filter((t)=>t&&t.endsWith('भाग दो')).length;
assert.equal(endsA,1,'the split arrives when the shelf is shown: one row shows its own end ('+JSON.stringify(shown.map((t)=>t.slice(-10)))+')');
assert.equal(endsB,1,'and the other row shows its own end ('+JSON.stringify(shown.map((t)=>t.slice(-10)))+')');
console.log('PASS a continue row shows the end of its title, and its meta keeps "left" when the total would cut it, hidden shelf included');
});
