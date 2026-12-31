const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13173 (w17): the Watch stats list clamps a long title to two lines and shows only its beginning, and the
// beginning is where two titles agree - the episode number, the date, the part that tells them apart is at the end. Two
// videos whose 250-character Hindi titles differ only after character 240 rendered as the same two lines, both 36 px
// tall, both 55 visible characters, so a person choosing between them was choosing blind. The row now shows its first
// line and the last stretch of the same name with a leading ellipsis, trimmed from the left until it fits the line.
// The guard asserts the property, not the mechanism: two titles that differ only after the visible text must not render
// the same visible text, each row must show the end of its own title, and a short title must not change.
await p.setViewportSize({width:320,height:640});
const base='बहुत लंबा शीर्षक जो पहले दो सौ चालीस अक्षरों तक बिल्कुल एक जैसा है और अंत में अलग होता है '.repeat(3);
const A=base.slice(0,240)+' भाग एक', B=base.slice(0,240)+' भाग दो';
await c.addInitScript((d)=>{try{
  localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-stats.v1',JSON.stringify({total:1200,plays:6,videos:{
    aaaaaaaaaaa:{secs:600,plays:3,title:d.a},
    bbbbbbbbbbb:{secs:600,plays:2,title:d.b},
    ccccccccccc:{secs:60,plays:1,title:'Short one'}}}));
}catch(e){}},{a:A,b:B});
await boot();
await p.waitForFunction(()=>document.getElementById('statsList')&&document.querySelectorAll('#statsList button.lib-open').length>0,null,{timeout:60000});
await p.waitForTimeout(1200);
// The text a person can actually SEE inside one element: for every text node, each character's range rect must fall
// inside the box that clips it - both vertically (the clamp's line box) and horizontally (the row's width). A reader
// that only checked one direction would count characters the box has already cut off.
const rows=await p.evaluate(()=>{
  const visibleText=(root)=>{
    const box=root.getBoundingClientRect();
    let out='';
    const walk=(n)=>{
      if(n.nodeType===3){
        const t=n.textContent||'';
        for(let i=0;i<t.length;i++){
          const rg=document.createRange(); rg.setStart(n,i); rg.setEnd(n,i+1);
          const r=rg.getBoundingClientRect();
          if(r.height>0&&r.top>=box.top-1&&r.bottom<=box.bottom+1&&r.left>=box.left-1&&r.right<=box.right+1) out+=t[i];
        }
        return;
      }
      Array.from(n.childNodes).forEach(walk);
    };
    walk(root);
    return out.replace(/\s+/g,' ').trim();
  };
  return Array.from(document.querySelectorAll('#statsList button.lib-open')).map((b)=>{
    const t=b.querySelector('.stats-li-title'), n=b.querySelector('.stats-li-nums');
    const tr=t?t.getBoundingClientRect():null, nr=n?n.getBoundingClientRect():null;
    const rb=b.getBoundingClientRect();
    return {
      title: t?visibleText(t):'',
      titleH: tr?Math.round(tr.height):0,
      nums: n?n.textContent.trim():'',
      numsInside: !!(nr&&nr.height>0&&nr.width>0&&nr.right<=rb.right+1&&nr.bottom<=rb.bottom+1)
    };
  });
});
assert.ok(rows.length>=3,'the stats list shows the three seeded rows ('+rows.length+')');
const endsWith=(row,tail)=>row.title.endsWith(tail);
assert.ok(endsWith(rows[0],'भाग एक'),'the first row shows the end of its own title ('+JSON.stringify(rows[0].title.slice(-24))+')');
assert.ok(endsWith(rows[1],'भाग दो'),'the second row shows the end of its own title ('+JSON.stringify(rows[1].title.slice(-24))+')');
assert.notEqual(rows[0].title,rows[1].title,'the two rows do not read the same ('+JSON.stringify([rows[0].title.slice(-20),rows[1].title.slice(-20)])+')');
assert.ok(rows[2].title.includes('Short one'),'a short title is still shown whole ('+JSON.stringify(rows[2].title)+')');
assert.equal(rows[2].title.includes('\u2026'),false,'a short title is not elided');
assert.ok(rows[0].titleH<=40&&rows[1].titleH<=40,'a split title still takes two lines, not three ('+rows[0].titleH+', '+rows[1].titleH+')');
assert.ok(rows[0].numsInside&&rows[0].nums.length>0,'the time and play count are still on the row ('+JSON.stringify(rows[0].nums)+')');
assert.ok(rows[1].numsInside&&rows[1].nums.length>0,'and on the second row ('+JSON.stringify(rows[1].nums)+')');
const spill=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,vw:window.innerWidth}));
assert.ok(spill.sw<=spill.vw+1,'the split does not push the page sideways ('+spill.sw+' vs '+spill.vw+')');

// The same property on the path a person meets when the panel is closed: this list is written while the stats panel can be
// hidden (renderStats runs during playback), and a row with no box has nothing to measure. Rebuild it with the panel
// hidden, show it, and the split has to arrive then - a fix that only works when the row happens to be on screen is the
// defect one level up.
await p.evaluate(()=>{ const box=document.getElementById('statsBox'); if(box) box.style.display='none'; const b=document.getElementById('statsPlaysBtn'); if(b) b.click(); });
await p.waitForTimeout(400);
const hiddenCase=await p.evaluate(()=>({rows:document.querySelectorAll('#statsList button.lib-open').length,split:document.querySelectorAll('#statsList .lib-t-split').length}));
assert.ok(hiddenCase.rows>=3,'the list is rebuilt while the panel is hidden ('+hiddenCase.rows+' rows)');
assert.equal(hiddenCase.split,0,'a row with no box is not split on a guess ('+hiddenCase.split+' split rows)');
await p.evaluate(()=>{ const box=document.getElementById('statsBox'); if(box) box.style.display=''; });
await p.waitForTimeout(1600);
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
  return Array.from(document.querySelectorAll('#statsList button.lib-open')).map((b)=>{ const t=b.querySelector('.stats-li-title'); return t?visibleText(t):''; });
});
assert.ok(shown[0]&&shown[0].endsWith('भाग एक'),'the split arrives when the panel opens ('+JSON.stringify((shown[0]||'').slice(-18))+')');
assert.notEqual(shown[0],shown[1],'and the two rows still read differently after the deferred split');
console.log('PASS two long stats titles that differ only at the end no longer render the same, closed panel included');
});
