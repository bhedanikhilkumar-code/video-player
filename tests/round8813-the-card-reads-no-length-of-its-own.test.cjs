// Round 8813 (source shape): the loop card reads no length of its own.
// The behaviour test drives the card on a file the element cannot measure; this one holds the shape that makes
// that work - between the start of loopText and the start of frameStep there is not one read of vid.duration, so a
// sixth length question cannot be added to that card without failing here. Round 8812 found five copies of the
// same question in one round; this is the guard against the sixth.
// Run: node tests/round8813-the-card-reads-no-length-of-its-own.test.cjs
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');

const start=src.indexOf('function loopText(){');
const end=src.indexOf('function frameStep(d){');
assert.ok(start>0,'the loop card was found in the source');
assert.ok(end>start,'and its end marker comes after its start');
const card=src.slice(start,end);

const reads=(card.match(/vid\.duration/g)||[]);
assert.deepEqual(reads,[],'the loop card reads vid.duration nowhere ('+reads.length+' reads)');
assert.ok(/loopLen8813\(\)/.test(card),'it asks loopLen8813() instead');
const asks=(card.match(/loopLen8813\(\)/g)||[]).length;
assert.ok(asks>=6,'and it asks it at every length site it has ('+asks+' asks)');

// the one function itself, and the element-vs-record question, live outside the card
assert.ok(/function loopLen8813\(\)/.test(src),'loopLen8813 is defined once');
assert.ok(/function knownLen8812\(\)/.test(src),'and it is built on knownLen8812, the answer 8812 introduced');
const defs=(src.match(/function loopLen8813\(\)/g)||[]).length;
assert.equal(defs,1,'loopLen8813 is defined exactly once ('+defs+')');

console.log('PASS the loop card reads no length of its own: zero vid.duration reads between loopText and frameStep, '+asks+' asks of loopLen8813(), which is defined once on top of knownLen8812');
