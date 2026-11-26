import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const distDir = path.resolve('dist');
const outZip = path.resolve('claws-in-the-sand-itch.zip');

if (!fs.existsSync(distDir)) {
  throw new Error('dist/ directory not found. Run vite build first.');
}
if (fs.existsSync(outZip)) {
  fs.unlinkSync(outZip);
}

if (process.platform === 'win32') {
  execSync(
    `powershell -NoProfile -Command "Compress-Archive -Path '${distDir}\\*' -DestinationPath '${outZip}' -Force"`,
    { stdio: 'inherit' }
  );
} else {
  execSync(`cd "${distDir}" && zip -r "${outZip}" .`, { stdio: 'inherit' });
}

const sizeMb = (fs.statSync(outZip).size / (1024 * 1024)).toFixed(2);
console.log(`Packaged itch.io bundle: ${outZip} (${sizeMb} MB)`);
