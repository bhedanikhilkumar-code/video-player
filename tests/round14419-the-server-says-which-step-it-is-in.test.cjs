const { execFileSync } = require('node:child_process');
const path = require('node:path');
const guard = path.join(__dirname, 'round14419-the-server-says-which-step-it-is-in_test.py');
try {
  execFileSync('python3', [guard], { stdio: 'inherit' });
} catch (e) {
  console.error('round 14419: the server guard failed - the task does not say which step it is in');
  process.exit(1);
}
console.log('PASS the server says which step it is in');
