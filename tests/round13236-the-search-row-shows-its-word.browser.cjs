const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13236 (w17): a row is in the search results because of a word in its note, and the note line that explains it
// painted only the note's first 51 characters at 320 px - so when the word sat near the end of a 340-character note, the
// row gave no reason a person could see and the search looked wrong even though it was right. The line now shows a window
// of the note around the word: a little context before it, the word, and the rest of the line after it, with a leading
// ellipsis when the window starts mid-note.
// The guard uses two notes that differ ONLY in where the word sits, and asks both rows to show it - the second row is the
// one that cannot pass on the old code.
await p.setViewportSize({width:320,height:640});
const filler='यह एक लंबा नोट है जो बहुत सारी बातें बताता है और अंत तक चलता है ';
const EARLY='zebra '+filler.repeat(5);
// The word sits deep in the note with words on both sides of it, which is the case the fix must handle: the note's own
// beginning is what painted before, and the word was never on screen.
const LATE=filler.repeat(5)+' अंत में zebra और कुछ और शब्द हैं';
await c.addInitScript((d)=>{try{
  localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-library.v1',JSON.stringify({hist:[
    {id:'aaaaaaaaaaa',title:'Morning routine',t:0,dur:600},
    {id:'bbbbbbbbbbb',title:'Evening walk',t:0,dur:600}],favs:[],later:[],queue:[]}));
  localStorage.setItem('vp-notes.v1',JSON.stringify({aaaaaaaaaaa:d.early,bbbbbbbbbbb:d.late}));
}catch(e){}},{early:EARLY,late:LATE});
await boot();
await p.waitForTimeout(700);
// Include notes is turned on through its own chip, not by reaching into the store.
await p.evaluate(()=>{const b=document.getElementById('libNotesBtn'); if(b&&b.getAttribute('aria-pressed')!=='true') b.click();});
await p.waitForTimeout(300);
await p.fill('#libSearch','zebra').catch(async()=>{await p.evaluate(()=>{const i=document.getElementById('libSearch');i.value='zebra';i.dispatchEvent(new Event('input',{bubbles:true}));});});
await p.waitForTimeout(1400);
const rows=await p.evaluate(()=>{
  const vis=(root)=>{
    const box=root.getBoundingClientRect(); let out='';
    const walk=(n)=>{ if(n.nodeType===3){ const t=n.textContent||'';
        for(let i=0;i<t.length;i++){ const rg=document.createRange(); rg.setStart(n,i); rg.setEnd(n,i+1); const r=rg.getBoundingClientRect();
          if(r.height>0&&r.top>=box.top-1&&r.bottom<=box.bottom+1&&r.left>=box.left-1&&r.right<=box.right+1) out+=t[i]; }
        return; }
      Array.from(n.childNodes).forEach(walk); };
    walk(root); return out.replace(/\s+/g,' ').trim();
  };
  return Array.from(document.querySelectorAll('.lib-notehit5559')).map((el)=>{
    const li=el.closest('li')||el.parentElement;
    const painted=vis(el);
    const at=painted.toLowerCase().indexOf('zebra');
    return {row:(li&&(li.dataset.vid||li.dataset.libvid))||'?', painted:painted,
      before:at>0?painted.slice(Math.max(0,at-14),at):'', after:at>=0?painted.slice(at+5):''};
  });
});
const early=rows.find(r=>r.row==='aaaaaaaaaaa'), late=rows.find(r=>r.row==='bbbbbbbbbbb');
assert.ok(early,'the row whose note starts with the word shows a note line');
assert.ok(late,'the row whose note ends with the word shows a note line');
// The instrument can see the word when it is there: this is the row that always worked.
assert.ok(early.painted.toLowerCase().includes('zebra'),'the note line whose word comes first shows the word ('+JSON.stringify(early.painted.slice(0,40))+')');
// The row that matched on a word at the end of a long note must show that word too.
assert.ok(late.painted.toLowerCase().includes('zebra'),'the note line whose word comes last shows the word too ('+JSON.stringify(late.painted.slice(0,60))+')');
// And with context on both sides of it, not starting exactly at the word.
assert.ok(late.before.replace(/\u2026/g,'').trim().length>=3,'the window keeps a few characters of note before the word ('+JSON.stringify(late.before)+')');
assert.ok(late.after.trim().length>=1,'and some after it ('+JSON.stringify(late.after.slice(0,20))+')');
assert.ok(late.painted.includes('\u2026'),'the window says it starts mid-note ('+JSON.stringify(late.painted.slice(0,12))+')');
// The row whose word is first is not turned into a window, so the two rows still read like the same kind of line.
assert.equal(early.painted.includes('\u2026'),false,'a note whose word comes first is not windowed ('+JSON.stringify(early.painted.slice(0,24))+')');
console.log('PASS both rows show the word that put them in the results, with context around it');
});
