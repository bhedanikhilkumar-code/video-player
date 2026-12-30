/* Round (w6): after a backup import the Undo chip is on screen, and Alt+Z did nothing - the key only ever looked at the
   toast note, never at the card's chip. The result line beside the chip never said an undo was there either. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
const file='/tmp/altundo-b.json';
fs.writeFileSync(file, JSON.stringify({app:'video-player',version:2,
  queue:[{id:'imp1abcdefg',title:'Imported queue row'}],favourites:[],later:[],playlists:[],moments:{},
  notes:{imp1abcdefg:'imported note'},lyrics:{},lyricSync:{},practiceLoops:{},history:[],stats:{},
  channels:[],chanSpeeds:{},chanQuals:{},chanVols:{},chanCcs:{},ratings:{},dlHistory:[],bin:[],unreadable:false}));
(async()=>{
  const srv=http.createServer((q,r)=>{try{const p=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',p.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(p));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise(res=>srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port)));
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
  await ctx.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;localStorage.setItem('vp-tour.v1','1');
    if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'}));
    if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],favs:[],later:[],queue:[{id:'own1abcdefg',title:'My own row'},{id:'own2abcdefg',title:'My second row'}]}));
    if(!localStorage.getItem('vp-notes.v1'))localStorage.setItem('vp-notes.v1',JSON.stringify({own2abcdefg:'my own note'}));});
  const p=await ctx.newPage(); p.setDefaultTimeout(20000);
  const state=()=>p.evaluate(()=>{
    const u=document.getElementById('libUndoImport');
    const vis=!!u && !u.hidden && u.offsetParent!==null;
    let q=[],n=[];
    try{q=(JSON.parse(localStorage.getItem('vp-library.v1')||'{}').queue||[]).map(r=>r.title||r.id);}catch(e){}
    try{n=Object.values(JSON.parse(localStorage.getItem('vp-notes.v1')||'{}'));}catch(e){}
    const m=document.getElementById('libBackupMsg');
    return {chip:vis,line:(m?m.innerText:'').replace(/\s+/g,' ').trim(),q:q,n:n,ae:(document.activeElement||{}).tagName||''};
  });
  let fail=0; const check=(n,c,d)=>{ if(c) console.log('PASS '+n); else { console.log('FAIL '+n+' :: '+String(d).slice(0,300)); fail++; } };
  try{
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(1500);
    const b0=await state();
    check('the seed queue is there before the import', b0.q.join('|')==='My own row|My second row', b0.q.join('|'));
    check('no undo chip before any import', b0.chip===false, 'chip '+b0.chip);

    await p.setInputFiles('#libImportFile',file);
    await p.waitForFunction(()=>{const d=document.getElementById('vpAskBg');return d&&!d.hidden;},null,{timeout:15000});
    await p.evaluate(()=>{const d=document.getElementById('vpAskBg');const b=[...d.querySelectorAll('button')].find(x=>/^\s*Import\s*$/.test(x.textContent));if(b)b.click();});
    await p.waitForFunction(()=>{const m=document.getElementById('libBackupMsg');const t=m?(m.innerText||'').trim():'';return t&&!/Reloading to apply/.test(t);},null,{timeout:20000}).catch(()=>{});
    await p.waitForTimeout(600);
    const s1=await state();
    check('the import still lands', s1.q.join('|')==='My own row|My second row|Imported queue row', s1.q.join('|'));
    check('the undo chip is on screen', s1.chip===true, 'chip '+s1.chip+' line '+s1.line);
    check('the line says Alt+Z undoes it', /Press Alt\+Z to undo it\./.test(s1.line), s1.line);

    /* the key is pressed from the page, not from a field: a hidden file input keeps no focus of its own */
    await p.evaluate(()=>{const a=document.activeElement;if(a&&a.blur)a.blur();});
    await p.keyboard.press('Alt+z');
    await p.waitForFunction(()=>{const m=document.getElementById('libBackupMsg');const t=m?(m.innerText||''):'';return /Import undone/.test(t);},null,{timeout:20000}).catch(()=>{});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000}).catch(()=>{});
    await p.waitForTimeout(1200);
    const s2=await state();
    check('Alt+Z puts the queue back the way it was', s2.q.join('|')==='My own row|My second row', s2.q.join('|'));
    check('Alt+Z puts the notes back the way they were', s2.n.join('|')==='my own note', s2.n.join('|'));
    check('the chip is gone after the undo', s2.chip===false, 'chip '+s2.chip+' line '+s2.line);
    check('the line says the import was undone', /Import undone/.test(s2.line), s2.line);
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
