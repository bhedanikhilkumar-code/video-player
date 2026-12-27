const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
// Round 13304 (w17): the "starts ~" clock under a queued row counts each row ahead of it by its FULL length, while
// the row itself says "Resume 1:02:05" - so a part-watched row ahead pushes every later clock an hour late, and the
// gap grows with each one. The function already subtracts the playing row's watched time; this guard asks that a
// queued row gets the same treatment, by comparing two queues that differ ONLY in the first row's saved position.
await p.setViewportSize({width:390,height:720});
const DUR1=5400, WATCHED=3725;   // 90 min queued, 62 min of it watched
const seed=async(t1)=>{await p.evaluate((d)=>{try{
  localStorage.clear(); localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',histCap395:200}));
  localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],favs:[],later:[],queue:[
    {id:'qaaaaaaaaa1',title:'first queued video',ts:Date.now(),t:d.t1,dur:d.dur},
    {id:'qaaaaaaaaa2',title:'second queued video',ts:Date.now(),t:0,dur:600}]}));
}catch(e){}},{t1:t1,dur:DUR1});};
const read=async()=>await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('#queueList .lib-item')];
  const pick=(li)=>{const s=li.querySelector('.q-start'); if(!s) return null;
    const m=s.textContent.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i); if(!m) return null;
    let h=Number(m[1])%12; if(/pm/i.test(m[3])) h+=12; return h*60+Number(m[2]);};
  return {row1:rows[0]?pick(rows[0]):null,row2:rows[1]?pick(rows[1]):null,
    resume1:rows[0]&&rows[0].querySelector('button.lib-open')?(rows[0].querySelector('button.lib-open').textContent.match(/Resume[^·]*/)||[null])[0]:null};
});
await c.addInitScript(()=>{});
await seed(0); await boot(); await p.waitForTimeout(900);
const A=await read();
await seed(WATCHED); await p.reload({waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:120000});
await p.waitForTimeout(1200);
const B=await read();
assert.ok(A.row2!==null&&B.row2!==null,'both queues paint a start clock under the second row (A='+JSON.stringify(A)+' B='+JSON.stringify(B)+')');
assert.ok(B.resume1,'the first row says what is left of it: '+JSON.stringify(B.resume1));
const gap=A.row2-B.row2;
assert.ok(Math.abs(gap-Math.round(WATCHED/60))<=4,
  'the second row starts '+Math.round(WATCHED/60)+' minutes sooner when the first row has that much watched'
  +' (unwatched: '+A.row2+' min-of-day, watched: '+B.row2+' min-of-day, gap '+gap+' min)');
assert.ok(Math.abs(A.row1-B.row1)<=4,'the first row itself does not move: '+(A.row1-B.row1)+' min');
console.log('PASS a queued row is counted by what is left of it: row 2 moves '+gap+' min earlier when row 1 has '
  +Math.round(WATCHED/60)+' min watched, and row 1 does not move');
});
