const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3402: the Continue watching chip row sat under its own visible heading but was not a named
// group, so a screen reader read six controls with nothing tying them to the list they act on (and
// "Copy list" said nothing about what it copies). The row is now a group named by that heading, so
// the name follows the app language without a new string.
await p.evaluate(()=>{localStorage.setItem('vp-library.v1',JSON.stringify({queue:[],later:[],favs:[],
 hist:[{id:'dQw4w9WgXcQ',title:'Seed video',t:30,dur:300}]}));});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1600);
const row=await p.evaluate(()=>{
 const wrap=document.getElementById('continueWrap');
 const r=wrap&&wrap.querySelector('.lib-head span.row');
 const h=document.getElementById('lhContinue');
 return r?{role:r.getAttribute('role')||'',lb:r.getAttribute('aria-labelledby')||'',
  headId:h?h.id:'',headText:h?h.textContent.trim():'',hidden:!!wrap.hidden,
  chips:r.querySelectorAll('button').length}:null;
});
assert.ok(row,'the Continue watching row is on the page once there is history');
assert.equal(row.hidden,false,'the row is showing');
assert.ok(row.chips>=4,'the row holds its chips ('+row.chips+')');
assert.equal(row.role,'group','the chip row is a named group, not bare buttons ('+JSON.stringify(row)+')');
assert.equal(row.lb,row.headId,'the group takes its name from the row\'s own visible heading ('+row.lb+')');
assert.ok(row.headText.length>3,'that heading has text to name the group with ('+row.headText+')');
const snap=await p.locator('#continueWrap .lib-head span.row').ariaSnapshot();
assert.ok(/^- group "/.test(snap),'the accessibility tree shows a named group ('+snap.split('\n')[0]+')');
assert.ok(snap.includes(row.headText),'the group name is the visible heading text ('+snap.split('\n')[0]+')');
assert.deepEqual(errors,[]);
console.log('PASS the Continue watching chip row is a group named by its own heading');
});
