const fs = require('fs');
const path = require('path');
const p = path.join(__dirname, '..', 'app', '(tabs)', 'Logged_In', 'admintools.jsx');
const s = fs.readFileSync(p, 'utf8');
let stack = [];
for (let i = 0; i < s.length; i++) {
  const ch = s[i];
  if (ch === '(') stack.push(i);
  if (ch === ')') {
    if (stack.length === 0) {
      console.log('Extra ) at', i);
      process.exit(0);
    }
    stack.pop();
  }
}
if (stack.length > 0) {
  console.log('Unmatched ( count', stack.length);
  // print last few unmatched positions
  const last = stack[stack.length-1];
  console.log('first unmatched at', stack[0]);
  console.log('last unmatched at', last);
  for (let j = 0; j < Math.min(5, stack.length); j++) {
    const idx = stack[j];
    console.log(j, 'at', idx, 'context:', s.slice(Math.max(0, idx-40), Math.min(s.length, idx+40)).replace(/\n/g,'\\n'));
  }
  console.log('...');
  for (let j = Math.max(0, stack.length-5); j < stack.length; j++) {
    const idx = stack[j];
    console.log(j, 'at', idx, 'context:', s.slice(Math.max(0, idx-40), Math.min(s.length, idx+40)).replace(/\n/g,'\\n'));
  }
} else {
  console.log('No unmatched ( found');
}
