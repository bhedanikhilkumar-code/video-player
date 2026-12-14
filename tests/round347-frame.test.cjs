const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const h=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
// Round 7604 put the measured step in front of the hand-picked one, so the slice starts at that helper.
// The hand-picked case below is the original round 347 expectation and it must keep measuring 5.04 s.
const start=h.indexOf('  var lpFpsPicked7604=false;');
const from=h.indexOf('  function frameStep(d)',start);
const code=h.slice(start,h.indexOf('\n',from));
function run(extra){
  // Round 8850 gave frameStep a length guard it reads through loopLen8813, which falls back to the
  // media duration; the slice carries neither helper, so the context supplies the length the file
  // reports. Without it frameStep returns before it moves anything and this file read 5.0 for a step
  // that works in the page.
  const c={lpFpsPicked7604:true,window:{},paused:0,cancelled:0,loopLen8813:()=>90,controls:{lpFps:{value:'25'},lpJumpMsg:{}},
    vid:{duration:90,videoWidth:640,currentTime:5,pause(){throw Error('Delayed pause must not run');}},
    cancelSoft346:()=>c.cancelled++,origPause283:()=>c.paused++,resetLocalLoop(){},$:id=>c.controls[id]};
  Object.assign(c,extra);
  if(extra&&extra.window)Object.assign(c.window,extra.window);
  vm.runInContext(code,vm.createContext(c));
  return c;
}
const c=run();
c.frameStep(1);
assert.equal(c.vid.currentTime,5.04);
assert.equal(c.paused,1);
assert.equal(c.cancelled,1);
c.vid.videoWidth=0;
c.frameStep(1);
assert.equal(c.paused,1);
console.log('Round 347 frame step cancels a pending soft pause and pauses immediately before seeking.');
// Round 7604: with the frame size measured from the file and no size picked by hand, the step is that frame.
const m=run({lpFpsPicked7604:false,window:{__vpFrameMs7604:{get:()=>83}}});
m.frameStep(1);
assert.equal(m.vid.currentTime,5.083,'the measured 83 ms frame is the step when no size was picked');
m.frameStep(-1);
assert.equal(m.vid.currentTime,5,'and a step back returns to where it started');
console.log('Round 7604 frame step uses the file\'s measured frame size when no size was picked by hand.');
