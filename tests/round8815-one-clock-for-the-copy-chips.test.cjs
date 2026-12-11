// Round 8815 (source shape): the local player has one clock for its copy chips.
// Round 94's length chip carried an hour-aware clock and round 123's total-length chip carried its own m:ss one, so
// the same length read "1:01:40" from one chip and "61:40" from the other. Both ask lpClock8815 now; this holds
// that shape so a third copy cannot appear, and it counts the copies the way 8813 counted the length questions.
// Run: node tests/round8815-one-clock-for-the-copy-chips.test.cjs
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');

// the function itself, defined once
const defs=(src.match(/function lpClock8815\(/g)||[]);
assert.equal(defs.length,1,'lpClock8815 is defined exactly once ('+defs.length+')');
assert.ok(/h = Math\.floor\(n \/ 3600\)/.test(src.slice(src.indexOf('function lpClock8815('),src.indexOf('function lpClock8815(')+400)),
  'and it is the one that keeps the hour');

// the two chips, sliced by their own comment markers so the check is about those handlers and nothing else
const lenStart=src.indexOf('var lpCl94 = $("lpCopyLenBtn")');
const endStart=src.indexOf('var lpCe123 = $("lpCopyEndBtn")');
assert.ok(lenStart>0&&endStart>lenStart,'both copy-chip handlers are in the source');
const lenChip=src.slice(lenStart,src.indexOf('\n',lenStart));
const endChip=src.slice(endStart,src.indexOf('\n',endStart));

for(const [name,body] of [['Copy video length',lenChip],['Copy total length with time',endChip]]){
  assert.ok(/lpClock8815\(/.test(body),name+' asks lpClock8815 ('+body.slice(0,80)+')');
  const own=(body.match(/Math\.floor\([^)]*\/ 60\)/g)||[]);
  assert.deepEqual(own,[],name+' keeps no clock of its own ('+own.length+' inline minute divisions)');
}

// and the whole player keeps just the two call sites this round gave it, plus the definition
const calls=(src.match(/lpClock8815\(/g)||[]).length;
assert.equal(calls,4,'two chips, two calls in the total-length chip, one definition, nothing else ('+calls+')');

console.log('PASS the copy chips ask one clock: lpClock8815 defined once and hour-aware, '+calls+' mentions, neither chip carrying an inline m:ss of its own');
