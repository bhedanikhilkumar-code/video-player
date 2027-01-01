const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),s=require('./page-source.cjs')(),a=s.indexOf('  // Round 810: validate a'),b=s.indexOf('  // Round 811: exchange translations.',a),c={window:{}};vm.runInNewContext(s.slice(a,b),c);const f=c.window.VPExcerptSnapshot810;
test('snapshot copies exact valid boundaries',()=>{const r=f(.2,1,2);assert.equal(r.start,.2);assert.equal(r.end,1);assert.equal(f(0,1.0005,1).end,1)});
test('invalid ranges cannot replace a snapshot',()=>{for(const args of [[0,.01,2],[NaN,1,2],[-1,1,2],[0,61,100],[0,3,2]])assert.throws(()=>f(...args),/range/)});
test('snapshots are independent values',()=>{const a=f(0,1,2),b=f(.2,1.2,2);a.start=.5;assert.equal(b.start,.2);assert.equal(f(0,1,2).start,0)});
