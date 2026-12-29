const assert=require('node:assert/strict');
// Round 13929 (worker 8): the mini dock's title is drawn whole in both dock sizes.
//
// The standard mini dock's title button is 15.39px tall against 26px of content - no stylesheet rule matching #miniTitle
// sets a height in either state, and the dock is a fixed-height flex column with the button at flex:0 1 auto, so the flex
// item is shrunk below its own line box and the glyphs are cut through the middle (screenshots at
// /downloads/dock455-title-std.png cut, /downloads/dock455-title-cmp.png whole). Nothing measured it: round455 measures the
// compact dock's total height and never looks inside the row, and no guard compares a client box to its scroll box.
//
// So this pins the shape rather than the number: a title that is one line and shown must have clientHeight at least its
// scrollHeight, in the standard dock and in the compact one, because a row that clips its own text is the defect whatever
// height the dock adds up to.
require('./round445-harness.cjs')(async({p,origin})=>{
 await p.addInitScript(()=>{localStorage.setItem('vp-library.v1',JSON.stringify({queue:[{id:'dQw4w9WgXcQ',title:'Video One'},{id:'9bZkp7q19f0',title:'Video Two'},{id:'kJQP7kiw5Fk',title:'Video Three'}],later:[],favourites:[],history:[]}));});
 await p.goto(origin+'/?cb=13929-t&url=https://youtu.be/dQw4w9WgXcQ');
 await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(2500);
 // dock the mini player
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(1200);
 const read=()=>p.evaluate(()=>{
  const t=document.getElementById('miniTitle'),d=document.getElementById('playerDock');
  const cs=getComputedStyle(t);
  // the painted lines, grouped by top within 2px: several fragments with the same top are one wrapped line
  const rg=document.createRange();rg.selectNodeContents(t);
  const tops=[];
  for(const q of [...rg.getClientRects()]) if(q.width>0.5&&q.height>0.5&&!tops.some(v=>Math.abs(v-q.top)<=2)) tops.push(q.top);
  const tools=document.getElementById('miniTools');
  return {clientH:t.clientHeight,scrollH:t.scrollHeight,boxH:Math.round(t.getBoundingClientRect().height),
   lines:tops.length,lineHeight:cs.lineHeight,padTop:cs.paddingTop,display:cs.display,flex:cs.flex,
   dockH:Math.round(d.getBoundingClientRect().height),dockCls:d.className,
   toolsH:tools?Math.round(tools.getBoundingClientRect().height):null,
   toolsScrollH:tools?tools.scrollHeight:null,toolsOverflowY:tools?getComputedStyle(tools).overflowY:null};
 });
 const docked=await p.evaluate(()=>document.getElementById('playerDock').classList.contains('is-mini'));
 assert.equal(docked,true,'mini player docks on scroll');
 const std=await read();
 assert.equal(std.display,'block','the mini title is shown in the standard dock');
 assert.equal(std.lines,1,'the standard mini title is one line, got '+std.lines);
 assert.ok(std.clientH>=std.scrollH,'the standard mini title is not clipped: clientHeight '+std.clientH+' against scrollHeight '+std.scrollH+' (box '+std.boxH+', line-height '+std.lineHeight+', padding-top '+std.padTop+', flex '+std.flex+')');
 // Round 13929, from main: the title must not be fixed by eating the scroller's space. Measured on the fixed tree at
 // 390x844, #miniTools is 189-198 tall in the standard dock and 56 in the compact one; the floors below are the
 // measured value with room for a font metric, not a target.
 assert.ok(std.toolsH>=185,'the standard dock keeps its tools scroller: #miniTools '+std.toolsH+'px, and a title fixed by taking the scroller\'s space is the next defect (scrollHeight '+std.toolsScrollH+', overflow-y '+std.toolsOverflowY+')');
 // cycle std -> lg -> cmp, the same way round455 reaches the compact dock
 const chip=await p.locator('#miniSizeBtn304');
 await chip.click();
 await chip.click();
 await p.waitForTimeout(600);
 const cmp=await read();
 assert.equal(cmp.dockCls.includes('mini-cmp455'),true,'compact class on dock');
 assert.equal(cmp.lines,1,'the compact mini title is one line, got '+cmp.lines);
 assert.ok(cmp.clientH>=cmp.scrollH,'the compact mini title is not clipped: clientHeight '+cmp.clientH+' against scrollHeight '+cmp.scrollH+' (box '+cmp.boxH+', line-height '+cmp.lineHeight+', padding-top '+cmp.padTop+')');
 assert.ok(cmp.toolsH>=52,'the compact dock keeps its tools scroller: #miniTools '+cmp.toolsH+'px, and a title fixed by taking the scroller\'s space is the next defect');
 console.log('PASS round 13929: the mini title is drawn whole in both dock sizes (standard '+std.clientH+'/'+std.scrollH+' of '+std.boxH+'px with #miniTools '+std.toolsH+'px, compact '+cmp.clientH+'/'+cmp.scrollH+' of '+cmp.boxH+'px with #miniTools '+cmp.toolsH+'px)');
}).catch(e=>{console.error(e);process.exitCode=1;});
