// Round 13920 (w3-storage): the per-video memories say which of their two writes refused.
//
// The five per-video memories (A/B loop, speed, rotation, picture look, zoom) each wrote the memories and the order list that
// says which are oldest inside one try. A refusal on the order list was answered as a refusal of the memory, so the chip said
// "Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup." over a memory the
// store had already taken - a false failure - and the two stores disagreed about what was saved.
//
// Mutation check: put the two writes back in one try and the second case goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

const html = require('./page-source.cjs')();

// 1. Five memory stores, each writing its order list in a try of its own.
const ownTry = 'localStorage.setItem(KEY + ".o", JSON.stringify(order)); } catch (e2) {}';
assert.equal(html.split(ownTry).length - 1, 5,
  'all five memory stores write their order list in its own try: ' + (html.split(ownTry).length - 1));
assert.equal(html.includes('localStorage.setItem(KEY, JSON.stringify(mem)); localStorage.setItem(KEY + ".o"'),
  false, 'no memory store writes both in one try any more');

// 2. Behaviour: run one of the five persist() bodies with each write refusing in turn.
const at = html.indexOf('localStorage.setItem(KEY + ".o", JSON.stringify(order)); } catch (e2) {}');
assert.ok(at > 0, 'the memory store is where this guard expects it');
const start = html.lastIndexOf('function persist() {', at);
assert.ok(start > 0, 'its persist() begins where this guard can find it');
const body = html.indexOf('{', start);
let depth = 0, end = -1;
for (let k = body; k < html.length; k++) {
  if (html[k] === '{') depth++;
  else if (html[k] === '}') { depth--; if (depth === 0) { end = k + 1; break; } }
}
assert.ok(end > body, 'persist() closes where this guard can find it');
const src = html.slice(start, end);

function run(opts) {
  const store = {};
  const ctx = vm.createContext({
    KEY: 'vp-abmem.v1',
    mem: { aaaaaaaaaaa: { a: 1, b: 2 } },
    order: ['aaaaaaaaaaa'],
    localStorage: {
      setItem: (k, v) => {
        const isOrder = k === 'vp-abmem.v1.o';
        if ((isOrder && opts.order) || (!isOrder && opts.mem)) throw new Error('quota');
        store[k] = v;
      }
    }
  });
  vm.runInContext(src + '\n__r = persist();', ctx);
  return { result: ctx.__r, store };
}

const memRefused = run({ mem: true, order: false });
assert.equal(memRefused.result, false, 'a refused memory write answers false: ' + memRefused.result);
assert.equal(memRefused.store['vp-abmem.v1'], undefined, 'and nothing of the memory is stored');

const orderRefused = run({ mem: false, order: true });
assert.equal(orderRefused.result, true, 'an order list that refuses does not undo a stored memory: ' + orderRefused.result);
assert.ok(orderRefused.store['vp-abmem.v1'], 'the memory itself is stored');
assert.equal(orderRefused.store['vp-abmem.v1.o'], undefined, 'and the order list is the only thing missing');

console.log('PASS a refused memory write answers false, and a refused order list leaves the stored memory alone instead of reporting it lost');
