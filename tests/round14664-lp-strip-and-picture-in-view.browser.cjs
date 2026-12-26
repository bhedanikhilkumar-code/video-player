const assert=require('node:assert/strict');
// Round 14664 (worker 8): the local player's picture comes into view, and its control rows are strips, not walls.
//
// Two measured defects on the same card at 320x568 on 14652:
// 1. Pressing Play link scrolled the direct-link ROW into view, and the picture lands further down the card - the row
//    sat at the viewport centre while #lpVideo sat at 14,482px, about 9,000px below the fold, so the person who had
//    just started a video was looking at the row and no video at all.
// 2. The control row (.row.music-controls) carries 268 chips and .row wraps, so at 320 wide it stood 13,216px tall -
//    268 rows of one chip - and the local player card 16,220px. The chips stay exactly as they are; the row is a
//    strip now, one row of chips that scrolls sideways, every chip still there and still reachable.
//
// This pins both: after a link plays the video is inside the viewport, and on a phone the control row is one chip row
// tall with all of its chips reachable by scrolling it sideways.
require('./round445-harness.cjs')(async({p,origin})=>{
 const CHIP_ROW_MAX = 120; // one row of 44-48px chips plus the row's own padding
 const measure=()=>p.evaluate(()=>{
  const row=document.querySelector('.row.music-controls');
  const kids=row?[].slice.call(row.children):[];
  const rr=row?row.getBoundingClientRect():null;
  const shown=kids.filter(k=>{const r=k.getBoundingClientRect();return r.width>0&&r.height>0;});
  let lastReach=false, firstId=null, lastId=null;
  if(row&&kids.length){
   firstId=kids[0].id||null; lastId=kids[kids.length-1].id||null;
   row.scrollLeft=row.scrollWidth; // the far end of the strip
   const lk=kids[kids.length-1].getBoundingClientRect(), rr2=row.getBoundingClientRect();
   lastReach=lk.width>0&&lk.left>=rr2.left-1&&lk.right<=rr2.right+1;
   row.scrollLeft=0;
  }
  const v=document.getElementById('lpVideo'), rv=v?v.getBoundingClientRect():null;
  return {rowH:rr?Math.round(rr.height):null,chips:kids.length,shown:shown.length,
   scrollW:row?row.scrollWidth:null,clientW:row?row.clientWidth:null,
   firstId,lastId,lastReach,videoInView:!!rv&&rv.height>0&&rv.top>=-0.5&&rv.bottom<=innerHeight+0.5,
   videoTop:rv?Math.round(rv.top):null,vh:innerHeight};
 });
 const openAt=async(w,h)=>{
  await p.setViewportSize({width:w,height:h});
  await p.goto(origin+'/?cb=14664-linkscroll-'+w);
  await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(1200);
  await p.fill('#lpLinkIn303',origin+'/tests/round9218-thirty-seconds.mp4');
  await p.click('#lpLinkGo303');
  await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!!v.currentSrc&&v.readyState>=2;},null,{timeout:20000});
  let m=await measure();
  for(let i=0;i<25&&!m.videoInView;i++){await p.waitForTimeout(200);m=await measure();}
  return m;
 };
 await p.addInitScript(()=>{localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));});
 for (const [w,h] of [[320,568],[390,844]]) {
  const m=await openAt(w,h);
  assert.equal(m.videoInView,true,'after Play link the picture has to be on the screen at '+w+'x'+h+': '+JSON.stringify(m));
  assert.ok(m.rowH!==null&&m.rowH<=CHIP_ROW_MAX,'the local player\'s control row is one chip row at '+w+'x'+h+', not a wall of wrapped chips: '+JSON.stringify(m));
  assert.ok(m.chips>=200,'the control row still carries its chips at '+w+'x'+h+': '+JSON.stringify(m));
  assert.ok(m.shown>=m.chips-2,'no chip is hidden to make the row short at '+w+'x'+h+' (the app hides two of its own chips already): '+JSON.stringify(m));
  assert.equal(m.firstId,'lpPrev','the first chip is still lpPrev at '+w+'x'+h+': '+JSON.stringify(m));
  assert.equal(m.lastId,'lpClose','the last chip is still lpClose at '+w+'x'+h+': '+JSON.stringify(m));
  assert.ok(m.scrollW>m.clientW,'the row scrolls sideways, so every chip stays reachable at '+w+'x'+h+': '+JSON.stringify(m));
  assert.equal(m.lastReach,true,'the last chip can be scrolled into view at '+w+'x'+h+': '+JSON.stringify(m));
 }
 console.log('PASS round 14664: the picture is on screen after Play link, and the control row is one chip row that scrolls sideways with all its chips reachable, at 320x568 and 390x844');
}).catch(e=>{console.error(e);process.exitCode=1;});
