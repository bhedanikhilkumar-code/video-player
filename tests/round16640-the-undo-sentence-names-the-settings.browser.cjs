/* Round (w6): the sentence the undo leaves behind named the lists only, so an import that carried nothing but settings - the
   language, the theme - was undone and answered "the lists are back" about lists that never changed. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
const base={app:'hd-video-player',version:2,queue:[],favourites:[],later:[],playlists:[],moments:{},notes:{},lyrics:{},
  lyricSync:{},practiceLoops:{},history:[],stats:{},channels:[],chanSpeeds:{},chanQuals:{},chanVols:{},chanCcs:{},
  ratings:{},dlHistory:[],bin:[],unreadable:false};
const only='/tmp/undoline-set.json';
const rows='/tmp/undoline-rows.json';
fs.writeFileSync(only, JSON.stringify(Object.assign({},base,{settings:{prefs:{lang:'hi'}}})));
fs.writeFileSync(rows, JSON.stringify(Object.assign({},base,{queue:[{id:'imp1abcdefg',title:'Imported queue row'}]})));
(async()=>{
  const srv=http.createServer((q,r)=>{try{const p=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',p.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(p));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise(res=>srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port)));
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const run=async(file)=>{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
    await ctx.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;localStorage.setItem('vp-tour.v1','1');
      if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'}));
      if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],favs:[],later:[],queue:[{id:'own1abcdefg',title:'My own row'}]}));});
    const p=await ctx.newPage(); p.setDefaultTimeout(20000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(1200);
    await p.setInputFiles('#libImportFile',file);
    await p.waitForFunction(()=>{const d=document.getElementById('vpAskBg');return !!(d&&!d.hidden);},null,{timeout:8000}).catch(()=>{});
    await p.evaluate(()=>{const d=document.getElementById('vpAskBg'); if(!d)return; const b=[...d.querySelectorAll('button')].find(x=>/^\s*Import\s*$/.test(x.textContent)); if(b)b.click();});
    await p.waitForTimeout(3500);
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000}).catch(()=>{});
    await p.waitForTimeout(1200);
    const before=await p.evaluate(()=>({chip:(()=>{const u=document.getElementById('libUndoImport');return u?(!u.hidden?'shown':'hidden'):'missing';})()}));
    const clicked=await p.evaluate(()=>{const u=document.getElementById('libUndoImport'); if(!u||u.hidden)return false; u.click(); return true;});
    await p.waitForTimeout(3500);
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000}).catch(()=>{});
    await p.waitForTimeout(1500);
    const after=await p.evaluate(()=>({
      lang:(()=>{try{return JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').lang||'';}catch(e){return 'x';}})(),
      chip:(()=>{const u=document.getElementById('libUndoImport');return u?(!u.hidden?'shown':'hidden'):'missing';})(),
      q:(()=>{try{return (JSON.parse(localStorage.getItem('vp-library.v1')||'{}').queue||[]).map(r=>r.title);}catch(e){return [];}})(),
      line:((document.getElementById('libBackupMsg')||{}).innerText||'').replace(/\s+/g,' ').trim()}));
    await ctx.close();
    return {before,clicked,after};
  };
  let fail=0; const check=(n,c,d)=>{ if(c) console.log('PASS '+n); else { console.log('FAIL '+n+' :: '+String(d).slice(0,240)); fail++; } };
  try{
    const A=await run(only);
    check('the settings import leaves the undo chip up', A.before.chip==='shown', A.before.chip);
    check('the undo puts the language back', A.after.lang==='en', A.after.lang);
    check('the sentence names the settings it also put back', /and so are the settings/.test(A.after.line), A.after.line);
    check('the sentence still says the import was undone', /Import undone - the lists are back/.test(A.after.line), A.after.line);
    const B=await run(rows);
    check('a rows import undoes the same way', B.clicked && B.after.q.join('|')==='My own row', B.after.q.join('|'));
    const plainB=/the lists are back/.test(B.after.line);
    check('a rows import says what came back, honestly', /Import undone/.test(B.after.line) && (!plainB || /and so are the settings/.test(B.after.line)), B.after.line);
    check('the chip is gone after each undo', A.after.chip==='hidden' && B.after.chip==='hidden', A.after.chip+'/'+B.after.chip);
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
