// Round 6099 fix (w2): twelve rows in the shortcut sheet described what a key does for a video opened
// from a link, with no qualifier, while the same key does something else with a file open - T shows the
// time, S shuffles the queue, W is night sound, Y turns subtitles off, H lists the file keys, I shows the
// picture size, Z cycles Fit/Fill/Stretch, E shows time left, O repeats the file, V is mono, Q is picture
// in picture, and , / . step frames. The rows say "with a link open" now, the same way the file rows say
// "with a file open".
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const txt=async id=>p.evaluate(i=>{const e=document.getElementById(i);return e?e.textContent.replace(/\s+/g,' ').trim():null;},id);
const ROWS=['sc10','sc11','sc12','sc16','sc17','sc19','sc22','sc23','sc24','sc25','sc27','sc31'];
assert.equal(await txt('sc10'),'T with a link open: cinema mode on / off');
for(const r of ROWS) assert.match(await txt(r),/with a link open: /,r+' says which video it acts on');
assert.match(await txt('sc44'),/^" with a file open: add a chapter/,'a file row keeps its own qualifier');
assert.doesNotMatch(await txt('sc1'),/link open/,'a key that works on both is left alone');
await p.click('#langBtn');   // English -> Hindi
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
assert.equal(await txt('sc10'),'T लिंक खुला होने पर: सिनेमा मोड चालू / बंद');
for(const r of ROWS) assert.match(await txt(r),/लिंक खुला होने पर: /,r+' carries the Hindi qualifier');
await p.click('#langBtn');   // Hindi -> Gujarati
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.equal(await txt('sc10'),'T લિંક ખુલ્લી હોય ત્યારે: સિનેમા મોડ ચાલુ / બંધ');
for(const r of ROWS) assert.match(await txt(r),/લિંક ખુલ્લી હોય ત્યારે: /,r+' carries the Gujarati qualifier');
assert.deepEqual(errors,[]);
console.log('PASS the link-only shortcut rows say which video they act on, in all three languages');});
