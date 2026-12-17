import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function main(): void {
  const rootDir = process.cwd();
  const distDir = path.join(rootDir, 'dist');
  const indexHtmlPath = path.join(distDir, 'index.html');

  if (!fs.existsSync(distDir) || !fs.existsSync(indexHtmlPath)) {
    console.error('dist/index.html not found. Run `vite build` before packaging.');
    process.exit(1);
  }

  const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  if (/(?:src|href)=["']\/assets\//.test(indexHtml)) {
    console.error('dist/index.html contains absolute /assets/ paths; itch.io requires ./ paths.');
    process.exit(1);
  }

  const releaseDir = path.join(rootDir, 'release');
  fs.mkdirSync(releaseDir, { recursive: true });
  const zipPath = path.join(releaseDir, 'claws-in-the-sand-itch.zip');
  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath);
  }

  if (process.platform === 'win32') {
    execFileSync(
      'powershell',
      ['-NoProfile', '-Command', `Compress-Archive -Path * -DestinationPath "${zipPath}" -Force`],
      { cwd: distDir, stdio: 'inherit' },
    );
  } else {
    execFileSync('zip', ['-r', zipPath, '.'], { cwd: distDir, stdio: 'inherit' });
  }

  const stats = fs.statSync(zipPath);
  console.log(
    JSON.stringify(
      {
        ok: true,
        zipPath: 'release/claws-in-the-sand-itch.zip',
        sizeMb: Number((stats.size / (1024 * 1024)).toFixed(2)),
      },
      null,
      2,
    ),
  );
}

main();
