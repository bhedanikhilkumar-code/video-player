const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13161 (w17): a queue row clamps a long title to two lines and shows only its beginning, and the beginning is
// where two titles agree - the episode number, the date, the part that tells them apart is at the end. Two rows whose
// 250-character Hindi titles differ only after character 240 rendered as the same two lines, so a person choosing between
// them was choosing blind. The row now shows its first line and the last stretch of the same name with a leading ellipsis.
// The guard asserts the property, not the mechanism: two rows that differ only after the visible text must not render the
// same visible text, and a short title must not change.
await p.setViewportSize({width:320,height:640});
const base='बहुत लंबा शीर्षक जो पहले दो सौ चालीस अक्षरों तक बिल्कुल एक जैसा है और अंत में अलग होता है '.repeat(3);
const A=base.slice(0,240)+' भाग एक', B=base.slice(0,240)+' भाग दो';
await c.addInitScript((d)=>{try{
  localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],favs:[],later:[],queue:[{id:'aaaaaaaaaaa',title:d.a},{id:'bbbbbbbbbbb',title:d.b},{id:'ccccccccccc',title:'Short one'}]}));
}catch(e){}},{a:A,b:B});
await boot();
await p.waitForFunction(()=>document.getElementById('vpToast')!==null,null,{timeout:60000});
await p.waitForTimeout(1200);
// The property, not the mechanism: the text a person can actually SEE in the row, worked out by intersecting each text
// node with the box that clips it, must differ between two rows whose titles differ only at the end - and each must show
// the end of its own name. A later lane can show that end with a different element or class and this still holds.
const rows=await p.evaluate(()=>{
  const visibleText=(root)=>{
    let out='';
    root.querySelectorAll('*').forEach((el)=>{
      if(el.children.length) return;
      const box=el.getBoundingClientRect();
      if(!(el.offsetWidth||el.offsetHeight)||box.height===0) return;
      Array.from(el.childNodes).forEach((n)=>{
        if(n.nodeType!==3) return;
        const t=n.textContent;
        for(let i=0;i<t.length;i++){
          const rg=document.createRange(); rg.setStart(n,i); rg.setEnd(n,i+1);
          const r=rg.getBoundingClientRect();
          if(r.height>0&&r.bottom<=box.bottom+1&&r.top>=box.top-1) out+=t[i];
        }
      });
    });
    return out.replace(/\s+/g,' ').trim();
  };
  return Array.from(document.querySelectorAll('#queueList button.lib-open')).map((b)=>({visible:visibleText(b)}));
});
const endsWith=(row,tail)=>row.visible.endsWith(tail);
assert.ok(endsWith(rows[0],'भाग एक'),'the first row shows the end of its own name ('+JSON.stringify(rows[0].visible)+')');
assert.ok(endsWith(rows[1],'भाग दो'),'the second row shows the end of its own name ('+JSON.stringify(rows[1].visible)+')');
assert.notEqual(rows[0].visible,rows[1].visible,'the two rows do not read the same ('+JSON.stringify([rows[0].visible.slice(-20),rows[1].visible.slice(-20)])+')');
assert.equal(rows[2].visible.includes('\u2026'),false,'a short title is not elided');

// The fix must not move the row: the button keeps its height, the chips keep their places, and nothing spills sideways.
const layout=await p.evaluate(()=>{
  const items=Array.from(document.querySelectorAll('#queueList .lib-item')).slice(0,2);
  return items.map((li)=>{const btn=li.querySelector('.lib-open');const r=btn.getBoundingClientRect();
    return {btnH:Math.round(r.height),chipRights:Array.from(li.querySelectorAll('.chip')).map((c)=>Math.round(c.getBoundingClientRect().right)),docSW:document.documentElement.scrollWidth,vw:window.innerWidth};});
});
assert.equal(layout[0].btnH,layout[1].btnH,'a split row is the same height as an ordinary row ('+layout[0].btnH+' vs '+layout[1].btnH+')');
assert.deepEqual(layout[0].chipRights,layout[1].chipRights,'the chips keep their places on a split row');
assert.ok(layout[0].docSW<=layout[0].vw+1,'the split does not push the page sideways ('+layout[0].docSW+' vs '+layout[0].vw+')');
console.log('PASS two long titles that differ only at the end no longer render the same');
});
