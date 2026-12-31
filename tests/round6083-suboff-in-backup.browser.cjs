// Round 6083 fix (w2): the per-file subtitle timing corrections (vp-suboff.v1) were in no
// backup, so exporting on one device and restoring on another brought back the videos and their
// positions but forgot how far each subtitle line had been nudged. The store rides the backup
// now, the way the resume record, the lyrics choices and the voice notes already do.
const assert=require('node:assert/strict'),fs=require('fs');
require('./round538-harness.cjs')(async({p,errors})=>{
const KEY='a.mp4|12345|1700000000000';
await p.evaluate(k=>localStorage.setItem('vp-suboff.v1',JSON.stringify({[k]:-0.5})),KEY);
const [dl]=await Promise.all([
  p.waitForEvent('download',{timeout:20000}),
  p.click('#libExport')
]);
const file=await dl.path();
const data=JSON.parse(fs.readFileSync(file,'utf8'));
const s=(data.settings||data);
assert.ok(s['vp-suboff.v1'],'the backup carries the subtitle timing store: '+Object.keys(s).slice(0,12).join(','));
assert.equal(s['vp-suboff.v1'][KEY],-0.5,'and the shift itself');
assert.deepEqual(errors,[]);
console.log('PASS subtitle timing rides the backup');});
