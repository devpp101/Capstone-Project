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
  console.log('Unmatched ( count', stack.length, 'first at index', stack[0]);
  // print surrounding context
  const idx = stack[0];
  console.log('context:', s.slice(Math.max(0, idx-80), Math.min(s.length, idx+80)).replace(/\n/g,'\\n'));
} else {
  console.log('No unmatched ( found');
}
