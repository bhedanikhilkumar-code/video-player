const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3369: the Back to top button floated at the bottom left of the viewport, where it sat on top of
// whatever card text was scrolling past - at 320 it covered the first characters of the line under it
// ("peed ramp is off"). Every fixed corner of the page has content behind it, so the button now lives in
// the sticky feature strip: the strip's own background is under it, never page text.
const probe=async(w,h,mini)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 if(mini)await p.evaluate(()=>{window.__vpCarVideo432=true;window.dispatchEvent(new Event('scroll'));});
 await p.evaluate(()=>window.scrollTo(0,1400));
 await p.waitForTimeout(700);
 return p.evaluate(()=>{
  const b=document.getElementById('toTop'),nav=document.getElementById('featNav');
  const br=b.getBoundingClientRect(),nr=nav.getBoundingClientRect();
  const cs=getComputedStyle(b);
  // everything painted at nine points inside the button
  const hits=new Set();
  for(const fx of [0.2,0.5,0.8])for(const fy of [0.2,0.5,0.8]){
   const el=document.elementFromPoint(Math.round(br.left+br.width*fx),Math.round(br.top+br.height*fy));
   if(el)hits.add(el.id||el.tagName.toLowerCase());
  }
  const dock=document.getElementById('playerDock');
  const dr=dock?dock.getBoundingClientRect():null;
  const dockFixed=dock?getComputedStyle(dock).position==='fixed':false;
  const overlap=dockFixed&&dr?!(br.right<dr.left||br.left>dr.right||br.bottom<dr.top||br.top>dr.bottom):false;
  return {btn:{l:Math.round(br.left),r:Math.round(br.right),t:Math.round(br.top),b:Math.round(br.bottom),w:Math.round(br.width),h:Math.round(br.height)},
   nav:{l:Math.round(nr.left),r:Math.round(nr.right),t:Math.round(nr.top),b:Math.round(nr.bottom),h:Math.round(nr.height)},
   inside:br.left>=nr.left-1&&br.right<=nr.right+1&&br.top>=nr.top-1&&br.bottom<=nr.bottom+1,
   visible:cs.opacity==='1'&&!b.inert&&b.tabIndex===0,
   hits:[...hits],overDock:overlap,navTop:Math.round(nr.top),scrollY:Math.round(window.scrollY)};
 });
};
const seen=[];
for(const [w,h] of [[320,568],[390,844]]){
 const r=await probe(w,h,false);
 seen.push(w+'px button '+r.btn.w+'x'+r.btn.h+' in a '+r.nav.h+'px strip');
 assert.equal(r.visible,true,'the button is visible, focusable and announced once the page is scrolled at '+w+'x'+h);
 assert.equal(r.inside,true,'the button sits inside the sticky feature strip at '+w+'x'+h+' (button '+JSON.stringify(r.btn)+', strip '+JSON.stringify(r.nav)+')');
 assert.equal(r.navTop,8,'the strip is pinned while the button is shown at '+w+'x'+h+' (top '+r.navTop+')');
 assert.deepEqual(r.hits.filter(x=>x!=='toTop'&&x!=='featNav'),[],'nothing but the strip is painted under the button at '+w+'x'+h+' ('+r.hits.join(', ')+')');
 assert.equal(r.overDock,false,'the button does not sit over the player at '+w+'x'+h);
}
const mini=await probe(320,568,true);
assert.equal(mini.visible,true,'the button stays available with the mini player up (nothing to collide with at the top)');
assert.equal(mini.overDock,false,'the button never sits over the mini player ('+JSON.stringify(mini.btn)+' vs dock)');
assert.deepEqual(errors,[]);
console.log('PASS the Back to top button lives in the sticky strip and covers no text ('+seen.join('; ')+')');
});
