/* Round 17706 (w3-storage): a note longer than the editor's 600-character box is kept whole. The box grows to hold the note
   it was given, so the limit only stops it growing past that length. Measured at 390x844 before this round: a restored
   10,000-character note loaded in full, counted "10000 / 600", and the first typed character cut the box and the store to
   600 - 9,400 characters gone under a line that said the note was cut. Now the note stays exactly as it is. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd();
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
  const p=await ctx.newPage();p.setDefaultTimeout(25000);
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await p.evaluate(()=>{localStorage.clear();localStorage.setItem('vp-tour.v1','1');
    localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));
    localStorage.setItem('vp-library.v1',JSON.stringify({queue:[],favs:[{id:'fffffffffff',title:'Long Note Row',t:1},{id:'ggggggggggg',title:'Short Note Row',t:2}],later:[],hist:[],pls:[]}));
    localStorage.setItem('vp-notes.v1',JSON.stringify({fffffffffff:'A'.repeat(10000),ggggggggggg:'B'.repeat(300)}));});
  await p.reload({waitUntil:'load'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await p.waitForTimeout(900);
  const tryEval=async(fn,arg)=>{for(let i=0;i<8;i++){try{return await p.evaluate(fn,arg);}catch(e){await p.waitForTimeout(900);}}return null;};
  const load=async(id)=>{await tryEval((id)=>{const i=document.getElementById('linkInput');if(i){i.value='https://www.youtube.com/watch?v='+id;i.dispatchEvent(new Event('input',{bubbles:true}));}const b=document.getElementById('loadBtn');if(b)b.click();return 1;},id);
    await p.waitForTimeout(2400);};
  const box=()=>tryEval(()=>{const t=document.getElementById('noteBox');return t?{len:t.value.length,max:t.maxLength,count:String((document.getElementById('noteCount')||{}).textContent||'').trim(),status:String((document.getElementById('noteStatus')||{}).textContent||'').trim()}:null;});
  const storeLen=(id)=>tryEval((id)=>String((JSON.parse(localStorage.getItem('vp-notes.v1')||'{}'))[id]||'').length,id);
  let fail=0;
  const check=(n,c,d)=>{if(c)console.log('PASS '+n);else{console.log('FAIL '+n+' :: '+d);fail++;}};
  try{
    await load('fffffffffff');
    const b0=await box();
    check('the long note loads whole',b0&&b0.len===10000,JSON.stringify(b0));
    check('the box grew to hold it',b0&&b0.max>=10000,JSON.stringify(b0));
    check('the line says the note is longer than the limit and kept as it is',/kept exactly as it is/i.test(String(b0&&b0.status)),JSON.stringify(b0));
    check('the counter names the limit the box really has',b0&&new RegExp('10000 / '+b0.max).test(String(b0.count)),JSON.stringify(b0));
    check('the store still holds all 10000',(await storeLen('fffffffffff'))===10000,String(await storeLen('fffffffffff')));
    // one real keystroke at the end of the box
    await tryEval(()=>{const t=document.getElementById('noteBox');if(t){t.focus();t.setSelectionRange(t.value.length,t.value.length);}return 1;});
    await p.keyboard.type('Z');
    await p.waitForTimeout(1200);
    const b1=await box();
    check('a keystroke does not cut the note',(await storeLen('fffffffffff'))>=10000,String(await storeLen('fffffffffff')));
    check('the box still holds at least what it held',b1&&b1.len>=10000,JSON.stringify(b1));
    // a deletion is the edit that used to cut the note to 600
    await tryEval(()=>{const t=document.getElementById('noteBox');if(t){t.focus();t.setSelectionRange(t.value.length,t.value.length);}return 1;});
    await p.keyboard.press('Backspace');
    await p.waitForTimeout(1200);
    const delLen=await storeLen('fffffffffff');
    check('a backspace does not cut the note to the limit',delLen>=9900,String(delLen));
    // a short note keeps the ordinary 600 box
    await load('ggggggggggg');
    const b2=await box();
    check('a short note still has the 600 box',b2&&b2.max===600,JSON.stringify(b2));
    check('a short note is shown whole',b2&&b2.len===300,JSON.stringify(b2));
    await tryEval(()=>{const t=document.getElementById('noteBox');if(t){t.focus();t.setSelectionRange(t.value.length,t.value.length);}return 1;});
    await p.keyboard.type('Z');
    await p.waitForTimeout(1200);
    check('typing in a short note is saved',(await storeLen('ggggggggggg'))===301,String(await storeLen('ggggggggggg')));
  } finally { await br.close(); srv.close(); }
  if(fail){console.log('FAILED '+fail);process.exit(1);}
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
