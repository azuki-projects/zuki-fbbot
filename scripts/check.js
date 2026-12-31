import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const dirs = ['data', 'models', 'utils', 'handlers', 'cmds', 'public', 'scripts'];
const files = [];

if (fs.existsSync(path.join(root, 'server.js'))) {
  files.push(path.join(root, 'server.js'));
}

for (const dir of dirs) {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) continue;
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.js')) {
      files.push(path.join(full, entry.name));
    }
  }
}

let errors = 0;
for (const file of files) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    errors += 1;
    console.error(`Syntax error in ${path.relative(root, file)}:`);
    console.error(err.stderr?.toString() || err.message);
  }
}

if (errors > 0) {
  process.exit(1);
}

console.log(`Syntax check passed for ${files.length} JavaScript files.`);
