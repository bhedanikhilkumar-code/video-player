const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=require('./page-source.cjs')();
for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(m[1]);
function bodyAfter(marker,start,end){const block=html.slice(html.indexOf(marker));const i=block.indexOf(start);assert(i>=0,start);const j=block.indexOf(end,i);assert(j>=0,end);return block.slice(i,j+end.length);}
const exchange=html.slice(html.indexOf('// Round 276: local-only contact sheet'));
const validSrc=bodyAfter("box.id='localExchange276'",'function valid(p){','}\n    ');
const valid=vm.runInNewContext('('+validSrc.trim()+')');
const plan={format:'vp-local-playlist',version:1,files:[{name:'lecture.webm',size:100}],index:0,position:12};
assert.equal(valid(plan),true);
for(const patch of [{version:2},{files:[]},{index:-1},{index:1},{position:NaN},{position:Infinity},{position:-1},{files:[{name:'',size:100}]},{files:[{name:'a',size:-1}]},{files:[{name:'a',size:'100'}]}])assert.equal(valid({...plan,...patch}),false,JSON.stringify(patch));
assert.equal(valid({...plan,files:Array.from({length:501},()=>plan.files[0])}),false);
const stemSrc=bodyAfter("box.id='subtitleBatch276'",'function stem(n){','}');
const stem=vm.runInNewContext('('+stemSrc+')');
assert.equal(stem('EPISODE 01.SRT'),'episode 01');
assert.equal(stem('episode.01.webm'),'episode.01');
assert.equal(stem('E\u0301pisode.vtt'),stem('Épisode.webm'));
const nodes={};function node(id){return nodes[id]||(nodes[id]={hidden:false,textContent:'',value:'100',listeners:{},setAttribute(){},classList:{toggle(){}},addEventListener(k,fn){(this.listeners[k]||(this.listeners[k]=[])).push(fn);}});}
function emit(n,k){for(const f of n.listeners[k]||[])f.call(n);}
let gain={value:3};let tick;
const loudStart=html.indexOf('    var vid = $("lpVideo"), btn = $("lpLoudBtn")');
const loudCode=html.slice(loudStart,html.indexOf('  })();',loudStart));
const loudEnv={window:{__lpNode:{gain},__lpCtx:{},__lpRms275:()=>0.12},$:node,prefs:{loud275:true},T:x=>x,savePrefs(){},setInterval(fn){tick=fn;}};
vm.runInNewContext('(function(){'+loudCode+'})();',loudEnv);
// Round 9379 divides the measurement by the element's own volume before matching, so the stub
// carries a volume and a muted flag; without them the code divides by undefined and never moves
// the gain. The attenuation this test asks for is unchanged.
const video=node('lpVideo');Object.assign(video,{paused:false,ended:false,currentSrc:'blob:one',readyState:4,volume:1,muted:false});node('lpGain').value='300';
tick();assert(gain.value<3,'matching attenuates loud input');
emit(video,'loadstart');assert.equal(gain.value,3,'new file restores base gain');
tick();emit(video,'emptied');assert.equal(gain.value,3,'closing restores base gain');
// The real silence-skipping closure: own seeks keep the detection window,
// while a manual seek requires 1.5 seconds of new silence.
let silentTick;const snodes={};function snode(id){return snodes[id]||(snodes[id]={hidden:false,textContent:'',listeners:{},setAttribute(){},classList:{toggle(){}},addEventListener(k,f){(this.listeners[k]||(this.listeners[k]=[])).push(f);}});}
let now=0,hops=0;const sv=snode('lpVideo');Object.assign(sv,{paused:false,ended:false,currentSrc:'blob:silent',readyState:4,seeking:false,duration:100});Object.defineProperty(sv,'currentTime',{get(){return now;},set(v){now=v;hops++;emit(sv,'seeking');emit(sv,'seeked');}});
const silentStart=html.indexOf('    var vid = $("lpVideo"), btn = $("lpSilBtn")');
const silentCode=html.slice(silentStart,html.indexOf('  })();',silentStart));
const se={window:{__lpCtx:{},__lpMeterSource276:{}},$:snode,prefs:{sil275:true},T:x=>x,savePrefs(){},setInterval(f){silentTick=f;},Uint8Array,Math,isFinite};
// The analyser substitute reports whatever `amp` asks for, so the test can play one loud moment and
// then fall silent. Round 9378 judges silence against the loudest the file has played since it
// loaded (a fixed floor read a quiet listener's tone as silence), so a file that has never played
// anything is never skipped - the first tick below is what gives the detector something to compare
// against. The hop rule this test is about is unchanged.
let amp=60;
se.window.__lpCtx.createAnalyser=()=>({fftSize:2048,getByteTimeDomainData(a){a.fill(128+amp);}});se.window.__lpMeterSource276.connect=()=>{};
vm.runInNewContext('(function(){'+silentCode+'})();',se);
now+=0.25;silentTick();
assert.equal(hops,0,'a loud moment is not silence');
amp=0;
for(let i=0;i<24;i++){now+=0.25;silentTick();}
assert(hops>=3,'automatic hops no longer reset themselves');
now=10;emit(sv,'seeking');const oldHops=hops;for(let i=0;i<4;i++){now+=0.25;silentTick();}assert.equal(hops,oldHops,'manual seeks reset the window');
// Round 9378's own rule: with no loud moment ever heard, six seconds of reported silence must not
// move the playhead at all (a file with no audio track, or one silent throughout, used to race to
// the end).
{
  let never=0; const nodes2={};
  const node2=(id)=>nodes2[id]||(nodes2[id]={hidden:false,textContent:'',value:'100',listeners:{},setAttribute(){},classList:{toggle(){}},addEventListener(k,fn){(this.listeners[k]||(this.listeners[k]=[])).push(fn);}});
  let t2=0, tick2=null; const v2=node2('lpVideo');
  Object.assign(v2,{paused:false,ended:false,currentSrc:'blob:quiet',readyState:4,seeking:false,duration:100,volume:1,muted:false});
  Object.defineProperty(v2,'currentTime',{get(){return t2;},set(v){t2=v;never++;}});
  const se2={window:{__lpCtx:{},__lpMeterSource276:{}},$:node2,prefs:{sil275:true},T:x=>x,savePrefs(){},setInterval(fn){tick2=fn;},Uint8Array,Math,isFinite};
  se2.window.__lpCtx.createAnalyser=()=>({fftSize:2048,getByteTimeDomainData(a){a.fill(128);}});se2.window.__lpMeterSource276.connect=()=>{};
  vm.runInNewContext('(function(){'+silentCode+'})();',se2);
  for(let i=0;i<24;i++){t2+=0.25;tick2();}
  assert.equal(never,0,'a file that never played a sound is never skipped');
}
assert(html.includes('window.__lpMeterSource276.connect(analyser)'));
assert(!html.includes('window.__lpNode.connect(analyser)'));
assert(html.includes('return ctx.setSinkId(id)'));
assert(html.includes("['pause','seeking','emptied','loadstart'].forEach"));
assert(html.includes('output276.gain.setValueAtTime(0,ctx.currentTime);flushDelay276()'));
assert(html.includes('window.vpStorageWarning276 = storageWarn'));
// Round 13555 (w3): 12975 put the language-suffixed siblings beside the one exact match, and the comment it wrote after the
// opening brace is now the first thing in the block - so a pin that read the whole line as one string stopped reading the
// auto-load at all, while the page still loads exactly one exact match and never loads a suffixed one on its own. The pin
// reads the branch and the call, and states the part it used to imply: a suffixed match is offered, never loaded.
const AUTO_LOAD276 = /if\(exact\.length===1\)\{[\s\S]{0,900}?apply\(exact\[0\]\);return;\}/;
assert(AUTO_LOAD276.test(html),'only exact filenames may auto-load subtitles');
assert.equal((html.match(/apply\(exact\[0\]\)/g) || []).length, 1, 'and an exact match loads once');
assert.equal(/apply\(matches/.test(html), false, 'a suffixed match is offered, never loaded on its own');
// Round 13559 (w3), from main: the pin above reads the page's text, and a branch that was rewritten once will be rewritten
// again. This drives match() with the file list the card hands it and asserts what a person gets: an exact match loads
// itself, and nothing else is ever loaded on its own. The third case is the one that matters - suffixed-only means apply is
// never called, so the offer is an offer - and the second is 12975's point, that the count and the offer describe the same
// set: the siblings, and not the file that loaded.
const matchStart = html.indexOf('function match(){');
assert(matchStart >= 0, 'the subtitle matcher is in the page');
let matchEnd = -1, depth276 = 0;
for (let i = html.indexOf('{', matchStart); i < html.length; i++) {
  if (html[i] === '{') depth276++;
  else if (html[i] === '}') { depth276--; if (depth276 === 0) { matchEnd = i + 1; break; } }
}
assert(matchEnd > matchStart, 'and its body is closed');
const MATCH_SRC = html.slice(matchStart, matchEnd);
function drive276(names, videoName) {
  const applied = [];
  const box = {
    files: names.map((n) => ({ name: n })),
    v: { dataset: { fileName276: videoName } },
    window: { __vpSourceLocal: true },
    stem: (n) => String(n).replace(/\.[^.]+$/, ''),
    apply: (f) => applied.push(f.name),
    paint: () => {},
    matches: [], state: '', detail: '',
  };
  vm.runInNewContext('(' + MATCH_SRC + ')();', box);
  return { applied, matches: (box.matches || []).map((m) => m.name), state: box.state };
}
const onlyExact276 = drive276(['movie.srt'], 'movie.mkv');
assert.deepEqual(onlyExact276.applied, ['movie.srt'], 'one exact match loads itself: ' + JSON.stringify(onlyExact276));
const withSiblings276 = drive276(['movie.srt', 'movie.en.srt', 'movie.hi.srt'], 'movie.mkv');
assert.deepEqual(withSiblings276.applied, ['movie.srt'],
  'an exact match beside its siblings still loads only itself: ' + JSON.stringify(withSiblings276));
assert.deepEqual(withSiblings276.matches.slice().sort(), ['movie.en.srt', 'movie.hi.srt'],
  'while the row offers exactly the siblings, never the file that loaded: ' + JSON.stringify(withSiblings276.matches));
const suffixedOnly276 = drive276(['movie.en.srt'], 'movie.mkv');
assert.deepEqual(suffixedOnly276.applied, [], 'a suffixed match is offered, never loaded: ' + JSON.stringify(suffixedOnly276));
assert.deepEqual(suffixedOnly276.matches, ['movie.en.srt'], 'and it is in the offer: ' + JSON.stringify(suffixedOnly276));
assert.match(String(suffixedOnly276.state), /Choose a matching subtitle/,
  'with the row asking rather than telling: ' + suffixedOnly276.state);
const twoExact276 = drive276(['movie.srt', 'movie.srt'], 'movie.mkv');
assert.deepEqual(twoExact276.applied, [], 'two files with the same exact name load nothing: ' + JSON.stringify(twoExact276));
for(const name of ['Video contact sheet','Subtitle folder match','Audio sync delay','Local playlist exchange','Browse media folder'])assert(exchange.includes(name),name);
console.log('round276: script syntax, recipe validation, filename matching, real audio reset and silence-detector regression checks passed');
