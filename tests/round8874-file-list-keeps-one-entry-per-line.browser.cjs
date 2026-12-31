// A human-readable list should keep unusual names intact without breaking its numbered rows.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p}) => {
  const names = ['first\nsecond.mp4','has\ta tab.mp4','a "quote".mp4','   ','plain.mp4'];
  await p.evaluate(names => {
    const dt = new DataTransfer();
    names.forEach(name => dt.items.add(new File(['fixture'],name,{type:'video/mp4',lastModified:20})));
    const input = document.getElementById('lpFile');
    input.files = dt.files; input.dispatchEvent(new Event('change',{bubbles:true}));
    window.vpCopySafe = (text,callback) => { window.copied8874=text; callback(true); };
  }, names);
  assert.deepEqual(await p.locator('#lpQueue .file-name').allTextContents(),names);
  await p.locator('#lpCopyBtn').click();
  const copy = await p.evaluate(() => window.copied8874);
  const [download] = await Promise.all([p.waitForEvent('download'),p.locator('#lpTxtBtn').click()]);
  const saved = require('node:fs').readFileSync(await download.path(),'utf8');
  assert.equal(copy.split('\n').length,names.length,'the copied text has exactly one numbered line per file');
  assert.equal(saved,copy+'\n','Copy and Save text share the same format');
  await p.evaluate(text=>{const box=document.createElement('textarea');box.id='paste8874';document.body.appendChild(box);box.value=text;},copy);
  const pasted = await p.locator('#paste8874').inputValue();
  assert.deepEqual(pasted.split('\n').map((line,i)=>{
    assert.ok(line.startsWith(`${i+1}. `));
    const name=line.slice(`${i+1}. `.length).replace(/ \(0\.0 MB\)$/,'');
    return name.startsWith('"') ? JSON.parse(name) : name;
  }),names,'pasted numbered text retains all five exact names in order');
  console.log('PASS copied and saved file lists preserve all names as one numbered entry each');
}).catch(error=>{console.error(error);process.exitCode=1;});
