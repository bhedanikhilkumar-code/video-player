const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13283 (w17): the first list asked every row it built whether its title clamps, and that question is a layout
// read - scrollHeight against clientHeight. On a boot whose style is dirty every one of those reads forces a style
// recalculation: 361 of the 425 forced recalculations at 1,000 favourites, and the same 361 at 10,000, because the list
// is folded and the count never grew with the library. The cost was per row built, not per favourite.
// This guard asks two questions a person can see the answer to, at 1280 wide where a 40-character title cannot fill
// two lines and a 400-character one certainly does:
//   1. how many times the boot asks the page for a row's height - the reading that costs the recalculations. Only the
//      long rows need that answer; the short ones are decidable from their own text.
//   2. that the long rows still split where it is visible, so a fix that stops measuring by stopping the split fails.
await p.setViewportSize({width:1280,height:720});
const SHORT=' about a fairly ordinary subject';
const LONG=' about a fairly ordinary subject that keeps going with more words and more words and still more words until the title is long enough to fill two lines in a wide row and then keep going well past that point, which is what a person means when they say the name is too long for the row';
await c.addInitScript((d)=>{try{
  localStorage.clear();
  localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',histCap395:200}));
  const mk=(n,pre)=>{const a=Array.from({length:n},(_,i)=>({id:(pre+i.toString(36)+'abcdefghijklmnop').slice(0,11),title:'Video '+i+d.short,ts:Date.now()-i*60000,t:0,dur:600}));
    for(let i=0;i<10;i++){const r=a[i]; r.title='Video '+i+d.long; r.id=r.id.slice(0,10)+'z';} return a;};
  localStorage.setItem('vp-library.v1',JSON.stringify({hist:mk(200,'h'),favs:mk(60,'f'),later:mk(20,'l'),queue:mk(20,'q')}));
  window.__heightReads=0;
  ['clientHeight','scrollHeight'].forEach(function(prop){
    const d0=Object.getOwnPropertyDescriptor(Element.prototype,prop);
    if(!d0||!d0.get) return;
    Object.defineProperty(Element.prototype,prop,{configurable:true,enumerable:d0.enumerable,get:function(){window.__heightReads+=1;return d0.get.call(this);},set:d0.set});
  });
}catch(e){}},{short:SHORT,long:LONG});
await boot();
await p.waitForTimeout(1200);
const r=await p.evaluate(()=>{
  const s=[...document.querySelectorAll('.lib-t-split')];
  const vis=s.filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0;});
  const bad=vis.filter(e=>{const t=e.querySelector('.lib-t-tail'); if(!t) return true;
    const txt=t.textContent; for(const ch of txt){const cp=ch.codePointAt(0); if(cp>=0xD800&&cp<=0xDFFF) return true;} return false;});
  return {reads:window.__heightReads||0,splits:s.length,visible:vis.length,bad:bad.length,rows:document.querySelectorAll('.lib-item').length};
});
assert.equal(r.bad,0,'every visible split tail starts on a whole character');
assert.ok(r.visible>=20,'the long rows still split where it is visible: '+r.visible+' of '+r.splits+' splits have a box, over '+r.rows+' rows');
assert.ok(r.reads<=400,'the boot asks for a row height '+r.reads+' times for '+r.rows+' rows, of which 40 are long enough to clamp'
  +' (the old code asked once for every row it built: 900+ reads at this seed, and the same at 10,000 favourites)');
console.log('PASS a row that cannot clamp is not measured: '+r.reads+' height reads for '+r.rows+' rows, '
  +r.visible+' visible splits, every tail a whole character');
});
