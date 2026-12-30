const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3465: both colour keys are flex rows whose items are spaced by CSS gaps, and nothing separated
// the words in the text, so the key read "LessMore" (and "LessMore\u00b7 full square = daily goal") to a
// screen reader and to a copy-paste even though it looked right on screen. The words are now separated
// by real whitespace, which a flex row ignores on screen.
await p.setViewportSize({width:390,height:844});
// Seed a few watched days and a daily goal so the stats calendar and its goal note really render.
await p.evaluate(()=>{
 const P='vp-prefs.v1';const v=JSON.parse(localStorage.getItem(P)||'{}');v.goalMin=15;v.lang='en';localStorage.setItem(P,JSON.stringify(v));
 const days={};const hours={};const now=new Date();
 for(let i=1;i<=5;i++){const d=new Date(now.getTime()-i*86400000);
  const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  days[k]=660;hours[k]=660;}
 // the loader only accepts an object with a numeric total and a videos map
 localStorage.setItem('vp-stats.v1',JSON.stringify({total:3300,plays:5,videos:{},days,hours}));
});
await p.reload({waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__vpMainOk325);
await p.waitForTimeout(1500);
await p.evaluate(()=>window.scrollTo(0,9000));
await p.waitForTimeout(900);
const read=()=>p.evaluate(()=>{
 const ac=document.querySelector('#actCalCard .ac-legend');
 const st=document.querySelector('.stats-cal-legend');
 const rects=el=>[...el.children].map(c=>{const r=c.getBoundingClientRect();return Math.round(r.left)+','+Math.round(r.width);}).join('|');
 return {ac:ac?ac.textContent:null,acRects:ac?rects(ac):null,acKids:ac?ac.children.length:0,
  st:st?st.textContent:null,stRects:st?rects(st):null,stKids:st?st.children.length:0};
});
const before=await read();
assert.ok(before.ac,'the activity calendar colour key is on the page');
assert.doesNotMatch(before.ac,/LessMore/,'the activity calendar key still runs its words together: "'+before.ac+'"');
assert.match(before.ac,/^Less\s+More$/,'the activity calendar key does not read as two words: "'+before.ac+'"');
assert.ok(before.st,'the stats calendar colour key is on the page');
assert.doesNotMatch(before.st,/LessMore/,'the stats calendar key still runs its words together: "'+before.st+'"');
assert.match(before.st,/Less\s+More/,'the stats calendar key does not separate its words: "'+before.st+'"');
if(/full square/.test(before.st))assert.match(before.st,/More\s+\u00b7\s*full square = daily goal/,'the goal note runs into "More": "'+before.st+'"');
// The words are separated by whitespace only: with those text nodes removed the row measures the same.
const stripped=await p.evaluate(()=>{
 const rects=el=>[...el.children].map(c=>{const r=c.getBoundingClientRect();return Math.round(r.left)+','+Math.round(r.width);}).join('|');
 const out={};
 for(const [k,sel] of [['ac','#actCalCard .ac-legend'],['st','.stats-cal-legend']]){
  const el=document.querySelector(sel);
  const keep=[...el.childNodes].filter(n=>n.nodeType===3);
  keep.forEach(n=>n.remove());
  out[k]=rects(el);
  keep.forEach(n=>el.appendChild(n));
 }
 return out;
});
assert.equal(stripped.ac,before.acRects,'the whitespace changed the activity key layout: '+stripped.ac+' against '+before.acRects);
assert.equal(stripped.st,before.stRects,'the whitespace changed the stats key layout: '+stripped.st+' against '+before.stRects);
assert.deepEqual(errors,[]);
console.log('PASS: both colour keys read as separate words ("'+before.ac.trim()+'" and "'+before.st.trim()+'") and the whitespace that separates them costs no layout.');
});
