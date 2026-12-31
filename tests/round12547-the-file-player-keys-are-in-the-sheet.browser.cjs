const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 12541 (w17): the file player listens for N, P, O, T, I, H, Z and Q, and the sheet named none of them with a
// file open. Four of the eight are letters the sheet already gives another meaning with a link open, so a reader who
// learned those meanings got the opposite of what they were taught. Seven rows say what each does now, and the test is
// the property rounds 6056, 6125 and 9153 settled: the row a reader would look at answers the key it names.
const want=[['sc62','N'],['sc62','P'],['sc63','O'],['sc64','T'],['sc65','I'],['sc66','H'],['sc67','Z'],['sc68','Q']];
const rows=await p.evaluate(()=>['sc62','sc63','sc64','sc65','sc66','sc67','sc68'].map(id=>{
  const el=document.getElementById(id);return el?el.textContent.replace(/\s+/g,' ').trim():null;}));
assert.equal(rows.length,7);
rows.forEach((t,i)=>{assert.ok(t,'row sc'+(62+i)+' is in the sheet');assert.match(t,/with a file open/,'row sc'+(62+i)+' says which context it is for');});
assert.match(rows[1],/YouTube/,'the O row says what O does with a link open, so the collision is a fact and not a surprise');
assert.match(rows[2],/cinema/,'the T row names cinema mode as the other meaning');
assert.match(rows[4],/Favourites/,'the H row names Favourites as the other meaning');
assert.match(rows[6],/queue/,'the Q row names the queue as the other meaning');
const total=await p.evaluate(()=>document.querySelectorAll('#scBox li[id^="sc"]').length);
assert.ok(total>=70,'the sheet grew by seven rows, it holds '+total);

// all three languages carry the new rows
const fs=require('node:fs'),path=require('node:path');
const root=process.env.VP_TEST_ROOT||process.cwd();
const bundle=fs.readdirSync(root).filter(f=>/^app-1\..*\.js$/.test(f)).map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
['sc62','sc63','sc64','sc65','sc66','sc67','sc68'].forEach(id=>{
  assert.ok(bundle.includes('["#'+id+'",'),'the Hindi row for '+id+' is there');
  assert.ok(bundle.includes('"#'+id+'": '),'the Gujarati row for '+id+' is there');
});

// and each key lights the row a reader would look at
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>lpVideo.readyState>=2);
for(const [key,id,idx] of [['n','sc62',0],['p','sc62',1],['o','sc63',0],['t','sc64',0],['i','sc65',0],['h','sc66',0],['z','sc67',0],['q','sc68',0]]){
  await p.evaluate(()=>document.querySelectorAll('#scBox b.key-echo').forEach(b=>b.classList.remove('key-echo')));
  await p.keyboard.press(key);await p.waitForTimeout(200);
  const lit=await p.evaluate(([id,idx])=>{const b=document.querySelectorAll('#scBox #'+id+' b')[idx];return !!(b&&b.classList.contains('key-echo'));},[id,idx]);
  assert.equal(lit,true,'with a file open, '+key+' lights the cap in '+id);
}
// O also still lights its link-context row: a key holds every row that names it
await p.evaluate(()=>document.querySelectorAll('#scBox b.key-echo').forEach(b=>b.classList.remove('key-echo')));
await p.keyboard.press('o');await p.waitForTimeout(200);
assert.equal(await p.evaluate(()=>document.querySelectorAll('#scBox #sc27 b')[0].classList.contains('key-echo')),true,'O still lights its link row (sc27)');
assert.deepEqual(errors,[]);
console.log('PASS the file player keys are in the sheet, in three languages, and each lights its row');
});
