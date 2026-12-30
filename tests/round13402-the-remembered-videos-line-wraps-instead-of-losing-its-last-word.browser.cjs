// Round 13402 (worker 8): the Remembered videos size line is a sentence, not a row's one-line meta, and at 320 in
// English it measured 234x17 with scrollWidth 238 against clientWidth 234 - four pixels over, so the ellipsis took the
// tail of "browser." on a card that had room for a second line. The clamp belongs to the row metas that share
// .cont-meta; this line wraps. Red on the base: the last word's rect runs past the box, and the box is four pixels short.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.setViewportSize({width:320,height:568});
await p.reload();
await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:120000});
await p.waitForTimeout(1200);
// the card lives in the player's controls panel, which carries the hidden attribute until a video is open
await p.evaluate(()=>{const ctl=document.getElementById('controls');if(ctl)ctl.hidden=false;document.querySelectorAll('details').forEach((d)=>{d.open=true;});});
await p.waitForTimeout(600);
const m=await p.evaluate(()=>{
  const el=document.getElementById('vmemSize13245');
  if(!el) return {missing:true};
  const cs=getComputedStyle(el), r=el.getBoundingClientRect(), txt=el.textContent||'';
  const words=txt.trimEnd().split(/\s+/), last=words[words.length-1]||'';
  let lastRight=null, inside=null;
  const tn=el.firstChild;
  if(tn&&tn.nodeType===3){
    const rg=document.createRange();
    const end=txt.trimEnd().length, start=end-last.length;
    rg.setStart(tn,start); rg.setEnd(tn,end);
    const lr=rg.getBoundingClientRect();
    lastRight=Math.round(lr.right*10)/10;
    inside=lr.right<=r.right+0.5&&lr.bottom<=r.bottom+0.5&&lr.left>=r.left-0.5;
  }
  const lineH=parseFloat(cs.lineHeight)||0;
  let clip=null;
  for(let n=el.parentElement;n&&n!==document.body;n=n.parentElement){
    const a=getComputedStyle(n);
    if(a.overflow!=='visible'||a.overflowY!=='visible'){
      const nr=n.getBoundingClientRect();
      if(nr.bottom<r.bottom-0.5||nr.right<r.right-0.5){clip=(n.id||String(n.className)||n.tagName);break;}
    }
  }
  const card=el.closest('.card,section,details')||el.parentElement;
  return {missing:false,text:txt,lastWord:last,lastRight:lastRight,inside:inside,
    w:Math.round(r.width),h:Math.round(r.height),sw:el.scrollWidth,cw:el.clientWidth,
    boxRight:Math.round(r.right*10)/10,whiteSpace:cs.whiteSpace,textOverflow:cs.textOverflow,
    lineH:lineH,lines:lineH?Math.round(r.height/lineH):null,
    cardH:card?Math.round(card.getBoundingClientRect().height):null,clippedByAncestor:clip,
    pageOverflow:document.documentElement.scrollWidth-innerWidth};
});
console.log('READ '+JSON.stringify(m));
assert.equal(m.missing,false,'the Remembered videos size line is on the page');
assert.ok(m.w>100,'the line has layout to measure (width '+m.w+')');
assert.ok(m.text.indexOf('Remembered videos take')===0,'the line reads in English on a fresh profile (got "'+m.text+'")');
assert.ok(m.inside,'the last word "'+m.lastWord+'" ends inside the line\'s box (last right '+m.lastRight+' vs box right '+m.boxRight+')');
assert.ok(m.sw<=m.cw+1,'the line is not horizontally cut (scrollWidth '+m.sw+' vs clientWidth '+m.cw+')');
assert.ok(m.pageOverflow<=1,'the page does not scroll sideways at 320 (overflow '+m.pageOverflow+')');
assert.equal(m.clippedByAncestor,null,'no ancestor clips the second line');
assert.deepEqual(errors,[]);
console.log('PASS the Remembered videos line wraps and keeps its last word ('+m.lines+' line(s), box '+m.w+'x'+m.h+', scrollWidth '+m.sw+' vs clientWidth '+m.cw+', "'+m.text+'")');
});
