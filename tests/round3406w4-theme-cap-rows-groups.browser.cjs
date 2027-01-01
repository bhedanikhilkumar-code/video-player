const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3406: two more chip rows whose chips cannot say what they set. The share-card themes read as
// "Midnight", "Sunrise", "Ocean", "Candy" and the speed ceiling as "No cap", "1.25x", "1.5x", "2x" -
// with no group name a screen reader hears style words and multipliers with no subject. Both rows now
// take the label they already show as their group name.
const read=()=>p.evaluate(()=>{
 document.querySelectorAll('details').forEach(d=>{d.open=true;});
 const one=(sel,labSel)=>{const r=document.querySelector(sel),l=document.querySelector(labSel);
  if(!r)return null;
  return {role:r.getAttribute('role')||'',lb:r.getAttribute('aria-labelledby')||'',
   labelId:l?l.id:'',labelText:l?l.textContent.trim():'',
   chips:[...r.querySelectorAll('button')].map(b=>({t:(b.textContent||'').trim().slice(0,12),al:(b.getAttribute('aria-label')||'').trim()}))};};
 return {theme:one('#cardThemeChips','#cardThemeLab'),cap:one('#speedCapRow294','#speedCapLab294')};
});
await p.waitForTimeout(1200);
const r=await read();
for(const [name,row] of [['share-card theme',r.theme],['speed ceiling',r.cap]]){
 assert.ok(row,'the '+name+' row is in the page');
 assert.ok(row.chips.length>=4,'it holds its chips ('+row.chips.length+')');
 assert.ok(row.chips.every(c=>!c.al),'its chips carry no names of their own, so the row has to ('+JSON.stringify(row.chips.slice(0,2))+')');
 assert.equal(row.role,'group','the '+name+' row is a named group ('+row.role+')');
 assert.equal(row.lb,row.labelId,'it takes its name from the label it already shows ('+row.lb+')');
 assert.ok(row.labelText.length>3,'that label has text ('+row.labelText+')');
}
// Both rows live in cards that only show once a video is open; unhide those ancestors so the test
// reads the real accessibility tree rather than only the attributes.
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}document.querySelectorAll('details').forEach(d=>{d.open=true;});},sel);
await reveal('#cardThemeChips');
await reveal('#speedCapRow294');
await p.waitForTimeout(400);
const themeSnap=await p.locator('#cardThemeChips').ariaSnapshot();
assert.ok(/^- group "Share card style:?"/.test(themeSnap),'the themes read as a group named Share card style ('+themeSnap.split('\n')[0]+')');
assert.ok(themeSnap.includes('Midnight'),'the chips stay inside the group ('+themeSnap.split('\n')[0]+')');
const capSnap=await p.locator('#speedCapRow294').ariaSnapshot();
assert.ok(/^- group "Speed ceiling:?"/.test(capSnap),'the caps read as a group named Speed ceiling ('+capSnap.split('\n')[0]+')');
assert.deepEqual(errors,[]);
console.log('PASS the share-card theme and speed ceiling chip rows are groups named by their own labels');
});
