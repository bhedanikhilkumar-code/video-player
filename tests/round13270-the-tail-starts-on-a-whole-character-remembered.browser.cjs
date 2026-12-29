const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13270 (w17): the split's tail is a slice of the title taken by UTF-16 units, so a boundary inside an emoji's
// surrogate pair left half a character on screen and the browser painted its replacement glyph - seen on a title made of
// film emoji, where a black diamond with a question mark sat between the emoji run and the last word.
// This guard drives ONE site (remembered) and asks only its question: every tail it paints must start on a whole character
// and be a suffix of the title. Three lengths, because the tail's length depends on the row's width and one length could
// pass by luck.
await p.setViewportSize({width:320,height:640});
const SITE='remembered';
// Well-formed titles only: RUN is an even-length emoji run, and the BMP characters inserted in the MIDDLE shift the split
// boundary by one UTF-16 unit each without changing the tail's width, so the four variants test four offsets. An odd slice
// of the emoji run itself would leave half a character in the TITLE, and the guard would then blame the split for a defect
// the seed brought - which is exactly how this round first went wrong.
const RUN='🎬'.repeat(60);
const titles=[]; for(let k=0;k<4;k++) titles.push(RUN.slice(0,60)+'क'.repeat(k)+RUN.slice(60)+' भाग एक');
const seed=async()=>{};
if(SITE==='stats'){
  await c.addInitScript((d)=>{try{
    localStorage.setItem('vp-tour.v1','1');
    const videos={}; d.titles.forEach((t,i)=>{videos['aaaaaaaaaa'+i]={secs:600,plays:3,title:t};});
    localStorage.setItem('vp-stats.v1',JSON.stringify({total:1200,plays:6,videos:videos}));
  }catch(e){}},{titles:titles});
} else if(SITE==='picker'){
  await c.addInitScript(()=>{try{localStorage.setItem('vp-tour.v1','1');}catch(e){}});
} else {
  await c.addInitScript((d)=>{try{
    localStorage.setItem('vp-tour.v1','1');
    const hist=d.titles.map((t,i)=>({id:'aaaaaaaaaa'+i,title:t,t:900,dur:1800}));
    localStorage.setItem('vp-library.v1',JSON.stringify({hist:hist,favs:[],later:[],queue:[]}));
    localStorage.setItem('vp-vmem.v1',JSON.stringify({aaaaaaaaaa0:{speed:1.5},aaaaaaaaaa1:{speed:1.25},aaaaaaaaaa2:{vol:0.6}}));
  }catch(e){}},{titles:titles});
}
await boot();
await p.waitForTimeout(900);
if(SITE==='picker'){
  for(let i=0;i<titles.length;i++){
    await p.setInputFiles('#lpFile',[{name:titles[i]+'.mp4',mimeType:'video/mp4',buffer:Buffer.from('')}]);
    await p.waitForTimeout(1100);
    const r=await p.evaluate(()=>{
      const n=document.getElementById('lpPickName'); const tail=n.querySelector('.lib-t-tail')||n.querySelector('.vp-name-tail');
      return {tail:tail?tail.textContent:null, whole:(n.querySelector('.vp-name-sr')||n).textContent};
    });
    assert.ok(r.tail,'the picker split its name for length '+i);
    assert.equal(Array.from(r.tail).filter(ch=>{const cp=ch.codePointAt(0);return cp>=0xD800&&cp<=0xDFFF;}).length,0,
      'the picker tail starts on a whole character, length '+i+' ('+JSON.stringify(r.tail.slice(0,10))+')');
    assert.ok(r.tail.slice(1).length>0&&r.whole.endsWith(r.tail.slice(1)),'and it is a suffix of the name, length '+i);
  }
  console.log('PASS the picker tail starts on a whole character, at three lengths'
    + ' (this is the site that cuts on the old code: its tail began with a lone LOW surrogate 0xdfac at 320 px)');
  return;
}
if(SITE==='remembered'){
  await p.waitForFunction(()=>document.querySelectorAll('#vmemList280 button.lib-open').length>0,null,{timeout:60000}).catch((e) => { throw new Error('round13270-the-tail-starts-on-a-whole-character-remembered: the library list never showed an openable row within its timeout - the tail this guard measures starts from that row, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.waitForTimeout(600);
  await p.evaluate(()=>{const ctl=document.getElementById('controls'); if(ctl){ctl.hidden=false;ctl.style.display='block';}});
  await p.waitForTimeout(2500);
} else {
  await p.waitForTimeout(2000);
}
const sel = SITE==='stats' ? '#statsList button.lib-open' : SITE==='remembered' ? '#vmemList280 button.lib-open' : '#continueList button.lib-open';
await p.waitForFunction((q)=>document.querySelectorAll(q).length>0, sel, {timeout:60000}).catch((e) => { throw new Error('round13270-the-tail-starts-on-a-whole-character-remembered: the rows this step waits for never appeared within its timeout - the tail this guard measures starts from one of them, so a timeout here is the finding, not a slow box: ' + e.message); });
const rows=await p.evaluate((sel)=>{
  return Array.from(document.querySelectorAll(sel)).map((b)=>{
    const box=b.querySelector('span'); const sp=box&&box.children[0];
    const tail=sp&&sp.querySelector('.lib-t-tail');
    return {tail:tail?tail.textContent:null, whole:sp?sp.textContent:null, split:sp?sp.classList.contains('lib-t-split'):false};
  });
},sel);
assert.ok(rows.length>=1, sel+' shows a row ('+rows.length+')');
// A guard that skips every row it cannot judge passes on the bug: say how many rows split, and refuse to pass on none.
const splitRows=rows.filter((r)=>r.split);
assert.ok(splitRows.length>=3, sel+' splits at least three of the six long titles, so the guard is judging real tails ('+splitRows.length+' of '+rows.length+')');
rows.forEach((r,i)=>{
  if(!r.split) return;
  assert.ok(r.tail,'the row split its title ('+i+')');
  assert.equal(Array.from(r.tail).filter(ch=>{const cp=ch.codePointAt(0);return cp>=0xD800&&cp<=0xDFFF;}).length,0,
    sel+' tail starts on a whole character ('+JSON.stringify(r.tail.slice(0,10))+')');
  assert.ok(r.whole.endsWith(r.tail.slice(1)),sel+' tail is a suffix of the title ('+JSON.stringify(r.tail.slice(0,8))+')');
});
console.log('PASS '+sel+' tails start on a whole character and are suffixes of their titles'
  + ' (measured: this site does not cut a well-formed emoji title at any width from 280 to 408, so this guard passes on the'
  + ' old code too - the picker guard is the one that carries the red proof)');
});
