const assert=require('node:assert/strict');
// Round 14236 (worker 8): on a phone held sideways the dock's transport row must be reachable without scrolling the strip.
//
// The landscape dock is a grid (round 9296) whose second column is #miniTools, a wrapping scroller capped at two whole
// rows (round 13006). That column is 200px wide, which fits three 44px chips per row, and the first row is Back, Close
// and the grip - so Prev/Rew/Play take row two and Fwd/Next/Mute row three. Measured at 568x320 on the fixed tree:
// #miniTools [351,101 200x106], miniPrev/Rew/Play at y157, miniFwd/Next/Mute at y207 against a box that ends at 207,
// and a tap at miniFwd's centre landed on #miniBar [351,207 200x44] instead of the chip. The strip scrolls, so nothing
// was cut; but a transport control that needs a scroll inside the dock, and a tap that lands on the seek bar, is a real
// loss on the one screen where the dock is the player.
//
// This pins the outcome: at 568x320 each of the six transport chips sits wholly inside the strip's box and a tap at its
// centre reaches it, and the dock still fits the screen it is on.
require('./round445-harness.cjs')(async({p,origin})=>{
 await p.setViewportSize({width:320,height:568});
 await p.addInitScript(()=>{localStorage.setItem('vp-library.v1',JSON.stringify({queue:[{id:'dQw4w9WgXcQ',title:'Video One'},{id:'9bZkp7q19f0',title:'Video Two'}],later:[],favourites:[],history:[]}));});
 await p.goto(origin+'/?cb=14236-land&url=https://youtu.be/dQw4w9WgXcQ');
 await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(2500);
 await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,2400);});await p.waitForTimeout(1000);
 await p.setViewportSize({width:568,height:320});await p.waitForTimeout(1200);
 const r=await p.evaluate(()=>{
  const tools=document.getElementById('miniTools'),dock=document.getElementById('playerDock');
  const tb=tools.getBoundingClientRect(),db=dock.getBoundingClientRect();
  const ids=['miniPrev','miniRew','miniPlay','miniFwd','miniNext','miniMute'];
  const rows=ids.map(id=>{const e=document.getElementById(id),b=e.getBoundingClientRect();
   const cx=b.left+b.width/2,cy=b.top+b.height/2;const h=document.elementFromPoint(cx,cy);
   return {id,box:[Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)],
    inside:b.top>=tb.top-0.5&&b.bottom<=tb.bottom+0.5&&b.left>=tb.left-0.5&&b.right<=tb.right+0.5,
    hit:h?(h.id||h.tagName.toLowerCase()):null,self:!!h&&(h===e||e.contains(h))};});
  return {vp:[window.innerWidth,window.innerHeight],toolsBox:[Math.round(tb.left),Math.round(tb.top),Math.round(tb.width),Math.round(tb.height)],
   toolsScroll:[tools.scrollHeight,tools.clientHeight],dockBox:[Math.round(db.left),Math.round(db.top),Math.round(db.width),Math.round(db.height)],rows};
 });
 const bad=r.rows.filter(x=>!x.inside||!x.self);
 assert.deepEqual(bad,[],'at 568x320 every transport chip must sit inside #miniTools ('+JSON.stringify(r.toolsBox)+') and a tap at its centre must reach it: '+JSON.stringify(bad));
 assert.ok(r.dockBox[1]+r.dockBox[3]<=r.vp[1]-8,'the dock still fits the screen: box '+JSON.stringify(r.dockBox)+' in '+JSON.stringify(r.vp));
 console.log('PASS round 14236: at 568x320 all six transport chips are inside the strip ('+JSON.stringify(r.toolsBox)+', scroll '+r.toolsScroll.join('/')+') and a tap reaches each one; dock '+JSON.stringify(r.dockBox)+' in '+JSON.stringify(r.vp));
}).catch(e=>{console.error(e);process.exitCode=1;});
