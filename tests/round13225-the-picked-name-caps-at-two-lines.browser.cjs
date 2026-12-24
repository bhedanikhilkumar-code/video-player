const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13225 (w17): the name under the Choose files chips grew with the name - a 300-character Hindi name painted
// seven lines and made the row 276 px tall at 320 px, which pushes the chips under it off a 640 px screen. It is capped at
// two lines now, with the same head-and-tail treatment the lists give a clamped title, and the whole name stays in the
// element's text so the live region still announces the file's name once and in full.
// The guard measures three things a person or a screen reader gets: the card's height does not grow with the name, the
// painted name shows the end of the file's own name, and the announcement is the whole name once - not a slice, and not
// the name three times.
await p.setViewportSize({width:320,height:640});
// Three lengths that need two lines and one that does not: the row may be as tall as two lines of name and no taller,
// whatever the name's length, so the 300, 120 and 60 character names must all give the same row height.
const SEED='बहुत लंबा हिंदी फ़ाइल नाम जो अंत में कुछ और कहता है ';
const LONG=SEED.repeat(9).slice(0,300)+'.mp4';
const MID=SEED.repeat(4).slice(0,120)+'.mp4';
const TWO=SEED.repeat(2).slice(0,60)+'.mp4';
const SHORT='clip.mp4';
await c.addInitScript(()=>{try{localStorage.setItem('vp-tour.v1','1');}catch(e){}});
await boot();
await p.waitForTimeout(600);
const read=async()=>p.evaluate(()=>{
  const vis=(root)=>{
    if(!root) return '';
    const box=root.getBoundingClientRect(); let out='';
    const walk=(n)=>{ if(n.nodeType===3){ const t=n.textContent||'';
        for(let i=0;i<t.length;i++){ const rg=document.createRange(); rg.setStart(n,i); rg.setEnd(n,i+1); const r=rg.getBoundingClientRect();
          if(r.height>0&&r.top>=box.top-1&&r.bottom<=box.bottom+1&&r.left>=box.left-1&&r.right<=box.right+1) out+=t[i]; }
        return; }
      Array.from(n.childNodes).forEach(walk); };
    walk(root); return out.replace(/\s+/g,' ').trim();
  };
  // What a screen reader gets: the element's text minus anything aria-hidden or not rendered. The painted halves are
  // aria-hidden, so this must come back as the whole name exactly once.
  const a11y=(root)=>{
    let out='';
    const walk=(x)=>{
      if(!x) return;
      if(x.nodeType===3){ out+=x.textContent||''; return; }
      if(x.nodeType!==1) return;
      const cs=getComputedStyle(x);
      if(x.getAttribute('aria-hidden')==='true'||cs.display==='none'||cs.visibility==='hidden') return;
      Array.from(x.childNodes).forEach(walk);
    };
    walk(root); return out;
  };
  const n=document.getElementById('lpPickName');
  const row=document.getElementById('lpPickRow');
  const halves=n?Array.from(n.querySelectorAll('.vp-name-head,.vp-name-tail')):[];
  const sr=n?n.querySelector('.vp-name-sr'):null;
  return {painted:vis(n), text:(n?n.textContent:''), a11y:n?a11y(n):'', srText:sr?sr.textContent:null,
    split:n?n.classList.contains('vp-name-split'):false,
    halvesHidden:halves.length===2&&halves.every(h=>h.getAttribute('aria-hidden')==='true'),
    nameH:n?Math.round(n.getBoundingClientRect().height):0,
    rowH:row?Math.round(row.getBoundingClientRect().height):0,
    lines:n?Math.round((parseFloat(getComputedStyle(n).lineHeight)||21)):0,
    spill:document.documentElement.scrollWidth-window.innerWidth};
});
await p.setInputFiles('#lpFile',[{name:LONG,mimeType:'video/mp4',buffer:Buffer.from('')}]);
await p.waitForTimeout(1200);
const L=await read();
await p.setInputFiles('#lpFile',[{name:MID,mimeType:'video/mp4',buffer:Buffer.from('')}]);
await p.waitForTimeout(1000);
const M=await read();
await p.setInputFiles('#lpFile',[{name:TWO,mimeType:'video/mp4',buffer:Buffer.from('')}]);
await p.waitForTimeout(1000);
const T=await read();
await p.setInputFiles('#lpFile',[{name:SHORT,mimeType:'video/mp4',buffer:Buffer.from('')}]);
await p.waitForTimeout(900);
const S=await read();
// 1. the row does not grow with the name
assert.equal(L.rowH,T.rowH,'the row is the same height for a 300-character name and a 60-character one ('+L.rowH+' vs '+T.rowH+')');
assert.equal(L.rowH,M.rowH,'and the same for a 120-character one ('+L.rowH+' vs '+M.rowH+')');
assert.ok(T.split===false,'a 60-character name already fits two lines, so it is not split ('+T.split+')');
assert.ok(T.nameH<=L.nameH,'and it takes the same two lines ('+T.nameH+' vs '+L.nameH+')');
// 2. the painted name shows the end of the file's own name
assert.ok(L.painted.endsWith('.mp4'),'the painted name still ends with the file extension ('+JSON.stringify(L.painted.slice(-12))+')');
assert.ok(L.painted.includes('\u2026'),'a name too long for two lines is marked with an ellipsis ('+JSON.stringify(L.painted.slice(-24))+')');
assert.ok(L.painted.endsWith(LONG.slice(-8)),'and it shows the last characters of its own name ('+JSON.stringify(L.painted.slice(-14))+' vs '+JSON.stringify(LONG.slice(-8))+')');
// 3. the announcement is the whole name, once
assert.equal(L.srText,LONG,'the whole name is still in the element a screen reader reads');
assert.equal(L.a11y,LONG,'and a screen reader gets it once, not once per painted half ('+JSON.stringify(L.a11y.slice(-14))+' / '+L.a11y.length+' chars)');
assert.ok(L.text.length>LONG.length,'the painted halves are in the element but hidden from it ('+L.text.length+' chars in the DOM)');
assert.ok(L.halvesHidden,'the painted halves are hidden from the screen reader, so the name is not announced three times');
// 4. a short name is untouched
assert.equal(S.split,false,'a short name is not split');
assert.equal(S.painted,SHORT,'a short name paints exactly as it is');
assert.ok(S.nameH<=26,'and stays on one line ('+S.nameH+' px)');
assert.equal(S.text,SHORT,'and its announcement is unchanged');
// 5. nothing pushes the page sideways
assert.ok(L.spill<=1&&S.spill<=1,'no name pushes the page sideways ('+L.spill+', '+S.spill+')');
console.log('PASS the picked name caps at two lines, keeps its end, and is announced whole once');
});
