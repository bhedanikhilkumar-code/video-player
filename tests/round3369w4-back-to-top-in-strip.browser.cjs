const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3369: the Back to top button used to float at the bottom left, on top of whatever card text was
// scrolling past ("peed ramp is off"). It now lives in the sticky feature pill - but the first attempt
// pinned it inside the chip scroller, where it covered the start of the chip that rested under it
// ("Local file" read as "file", "Study workspace" as "kspace"). The pill is now a band holding the
// arrow and the scroller side by side, so nothing is ever behind the arrow and the first visible chip
// keeps its whole label.
const probe=async(w,h,mini,y)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 if(mini)await p.evaluate(()=>{window.__vpCarVideo432=true;window.dispatchEvent(new Event('scroll'));});
 await p.evaluate(y=>window.scrollTo(0,y||9000),y); // deep enough that the strip's scroll-spy has moved
 await p.waitForTimeout(1500); // the strip smooth-scrolls to the section, then settles on a chip edge
 return p.evaluate(()=>{
  const b=document.getElementById('toTop'),band=document.getElementById('featBand'),nav=document.getElementById('featNav');
  const br=b.getBoundingClientRect(),nr=nav.getBoundingClientRect(),dr2=band.getBoundingClientRect();
  const cs=getComputedStyle(b);
  const hits=new Set();
  for(const fx of [0.2,0.5,0.8])for(const fy of [0.2,0.5,0.8]){
   const el=document.elementFromPoint(Math.round(br.left+br.width*fx),Math.round(br.top+br.height*fy));
   if(el)hits.add(el.id||el.tagName.toLowerCase());
  }
  // the leftmost chip still inside the scroller's window, and whether anything covers its label
  const chips=[...nav.children].filter(c=>c.tagName==='A');
  const vis=chips.map(c=>{const r=c.getBoundingClientRect();return {t:(c.textContent||'').trim(),l:Math.round(r.left-nr.left),r:Math.round(r.right-nr.left),el:c};})
   .filter(c=>c.l>=-1&&c.r<=nav.clientWidth+1); // chips the row shows whole; a chip clipped by the row's own edge is the sideways scroll, not the arrow
  const first=vis[0]||null;
  let covered=null;
  if(first){
   const rect=first.el.getBoundingClientRect();
   const pts=[[rect.left+6,rect.top+rect.height/2],[rect.left+rect.width/2,rect.top+rect.height/2],[rect.right-6,rect.top+rect.height/2]];
   for(const [x,y] of pts){
    const el=document.elementFromPoint(Math.round(x),Math.round(y));
    if(el&&el!==first.el&&!first.el.contains(el)){covered=(el.id||el.tagName.toLowerCase());break;}
   }
  }
  const dock=document.getElementById('playerDock'),dk=dock?dock.getBoundingClientRect():null;
  const dockFixed=dock?getComputedStyle(dock).position==='fixed':false;
  const overDock=dockFixed&&dk?!(br.right<dk.left||br.left>dk.right||br.bottom<dk.top||br.top>dk.bottom):false;
  return {btn:{l:Math.round(br.left),r:Math.round(br.right),t:Math.round(br.top),b:Math.round(br.bottom),w:Math.round(br.width),h:Math.round(br.height)},
   band:{l:Math.round(dr2.left),r:Math.round(dr2.right),t:Math.round(dr2.top),b:Math.round(dr2.bottom),h:Math.round(dr2.height)},
   scroller:{l:Math.round(nr.left),r:Math.round(nr.right),t:Math.round(nr.top),b:Math.round(nr.bottom)},
   insideBand:br.left>=dr2.left-1&&br.right<=dr2.right+1&&br.top>=dr2.top-1&&br.bottom<=dr2.bottom+1,
   clearsScroller:br.right<=nr.left+1||br.left>=nr.right-1,
   visible:cs.opacity==='1'&&!b.inert&&b.tabIndex===0,
   hits:[...hits],firstChip:first?{t:first.t,l:first.l,r:first.r}:null,covered,overDock,bandTop:Math.round(dr2.top),
   scrollLeft:Math.round(nav.scrollLeft),scrollMax:Math.round(nav.scrollWidth-nav.clientWidth),
   active:(()=>{const a=nav.querySelector('a.feat.active');if(!a)return null;const r=a.getBoundingClientRect();
    return {t:(a.textContent||'').trim(),l:Math.round(r.left-nr.left),r:Math.round(r.right-nr.left),w:Math.round(nav.clientWidth)};})(),
   ring:(()=>{const pb=getComputedStyle(b,'::before');return {w:Math.round(parseFloat(pb.width)),h:Math.round(parseFloat(pb.height)),btnW:Math.round(br.width),btnH:Math.round(br.height)};})(),
   hintHidden:(()=>{const cap=band.previousElementSibling;return cap&&cap.classList.contains('nav-caption')?cap.lastElementChild.hidden:null;})()};
 });
};
const seen=[];
for(const [w,h] of [[320,568],[390,844]]){
 const r=await probe(w,h,false);
 seen.push(w+'px: arrow '+r.btn.w+'x'+r.btn.h+', first chip "'+(r.firstChip?r.firstChip.t:'none')+'" at '+JSON.stringify(r.firstChip));
 assert.equal(r.visible,true,'the button is visible, focusable and announced once the page is scrolled at '+w+'x'+h);
 assert.equal(r.insideBand,true,'the button sits inside the sticky pill at '+w+'x'+h+' ('+JSON.stringify(r.btn)+' vs '+JSON.stringify(r.band)+')');
 assert.equal(r.bandTop,8,'the pill is pinned while the button is shown at '+w+'x'+h+' (top '+r.bandTop+')');
 assert.equal(r.clearsScroller,true,'the button never overlaps the chip scroller at '+w+'x'+h+' (button right '+r.btn.r+', scroller left '+r.scroller.l+')');
 assert.deepEqual(r.hits.filter(x=>x!=='toTop'&&x!=='featBand'),[],'nothing but the pill is painted under the button at '+w+'x'+h+' ('+r.hits.join(', ')+')');
 assert.ok(r.firstChip,'the row still shows a whole chip at '+w+'x'+h+' ('+JSON.stringify(r.firstChip)+')');

 assert.equal(r.covered,null,'nothing covers the first whole chip\'s label at '+w+'x'+h+' (covered by '+r.covered+')');
 assert.equal(r.overDock,false,'the button does not sit over the player at '+w+'x'+h);
 assert.ok(Math.abs(r.ring.w-(r.ring.btnW+4))<=2&&Math.abs(r.ring.h-(r.ring.btnH+4))<=2,'the scroll-progress ring wraps the arrow, not the whole strip, at '+w+'x'+h+' ('+JSON.stringify(r.ring)+')');
 assert.ok(r.scrollLeft>0,'the chip scroller still follows the section in view at '+w+'x'+h+' (scrollLeft '+r.scrollLeft+' of '+r.scrollMax+')');
 assert.ok(r.active&&r.active.l>=-1&&r.active.l<r.active.w,'the current section chip is brought into the row at '+w+'x'+h+' ('+JSON.stringify(r.active)+')');
 assert.equal(r.hintHidden,false,'the swipe hint stays on while the strip has more chips at '+w+'x'+h);
}
const mini=await probe(320,568,true);
assert.equal(mini.visible,true,'the button stays available with the mini player up (nothing to collide with at the top)');
assert.equal(mini.overDock,false,'the button never sits over the mini player');
assert.deepEqual(errors,[]);
console.log('PASS the Back to top arrow sits beside the chip scroller and covers nothing ('+seen.join('; ')+')');
});
