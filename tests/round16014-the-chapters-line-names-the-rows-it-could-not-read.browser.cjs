/* Round (w6): a chapter row the import cannot read is dropped with no word - the file with one good chapter and one broken
   one said "Chapters restored: 1." and nothing about the row that went missing. The line now names those rows, and a file
   whose chapters are all readable gets no such sentence. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
require(path.join(process.cwd(),'tests/local-fixture.cjs'))();
const root=process.cwd();
const ID=(p,i)=>(p+i.toString(36)+'abcdefghijklmnop').slice(0,11);
const mkFile=(name,chapters)=>{
  const d={app:'video-player',version:2,queue:[],favourites:[],later:[],playlists:[],moments:{},notes:{},lyrics:{},lyricSync:{},practiceLoops:{},history:[],stats:{},channels:[],chanSpeeds:{},chanQuals:{},chanVols:{},chanCcs:{},ratings:{},dlHistory:[],bin:[],settings:{prefs:{lang:'en'}},unreadable:false};
  if (chapters !== undefined) d.settings['vp-chapters.v1']=chapters;
  const f='/tmp/ch-'+name+'.json'; fs.writeFileSync(f, JSON.stringify(d)); return f;};
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const mk=async()=>{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
    await ctx.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;localStorage.setItem('vp-tour.v1','1');
      if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en'}));});
    const p=await ctx.newPage();p.setDefaultTimeout(20000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(1200);
    return {ctx,p};
  };
  const run=async(file)=>{
    const B=await mk(), p=B.p;
    await p.setInputFiles('#libImportFile',file); await p.waitForTimeout(2000);
    await p.evaluate(()=>{const d=document.getElementById('vpAskBg'); if(!d)return; const b=[...d.querySelectorAll('button')].find(x=>/^\s*Import\s*$/.test(x.textContent)); if(b)b.click();});
    /* the line goes blank while the settings reload runs, so poll for the sentence that comes back */
    await p.waitForFunction(()=>{const m=document.getElementById('libBackupMsg'); const t=m?(m.innerText||'').trim():''; return t && !/Reloading to apply/.test(t);},null,{timeout:15000}).catch(()=>{});
    await p.waitForTimeout(400);
    const line=await p.evaluate(()=>{const m=document.getElementById('libBackupMsg'); return m?(m.innerText||'').replace(/\s+/g,' ').trim():'';});
    await B.ctx.close();
    return {line};
  };
  let fail=0; const check=(n,c,d)=>{ if(c) console.log('PASS '+n); else { console.log('FAIL '+n+' :: '+d); fail++; } };
  try{
    const broken = mkFile('broken', {[ID('c',1)]:[{t:5,label:'Ch one'},{t:'bad',label:'Broken'}]});
    const r1 = await run(broken);
    check('the line says the chapter it restored', /Chapters restored: 1\./.test(r1.line), r1.line.slice(0,240));
    check('the line names the row it could not read', /could not be read: 1 chapter\./.test(r1.line), r1.line.slice(0,240));

    const clean = mkFile('clean', {[ID('c',2)]:[{t:5,label:'Ch one'},{t:9,label:'Ch two'}]});
    const r2 = await run(clean);
    check('a file whose chapters all read gets no such sentence', /Chapters restored: 2\./.test(r2.line) && !/could not be read/.test(r2.line), r2.line.slice(0,240));

    const onlyBroken = mkFile('onlybroken', {[ID('c',3)]:[{t:'bad',label:'Broken'}]});
    const r3 = await run(onlyBroken);
    check('a file whose only chapter row is broken names it and claims nothing restored', /could not be read: 1 chapter\./.test(r3.line) && !/Chapters restored/.test(r3.line), r3.line.slice(0,240));
  } finally { await br.close(); srv.close(); }
  if (fail) { console.log('FAILED '+fail); process.exit(1); }
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
