const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Boost reset key": ["बूस्ट रीसेट कुंजी", "બૂસ્ટ રીસેટ કી"]'));
console.log('PASS Boost reset key has Hindi and Gujarati names');
