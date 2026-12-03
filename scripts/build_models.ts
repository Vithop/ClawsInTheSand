import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

interface AssetBuildTarget {
  id: string;
  script: string;
  glb: string;
  blend: string;
  maxSizeKb: number;
}

const TARGETS: AssetBuildTarget[] = [
  {
    id: 'sandcastle',
    script: 'scripts/blender/build_sandcastle.py',
    glb: 'public/models/environment/sandcastle.glb',
    blend: 'assets-src/blender/sandcastle.blend',
    maxSizeKb: 650,
  },
  {
    id: 'buster',
    script: 'scripts/blender/build_buster.py',
    glb: 'public/models/characters/buster.glb',
    blend: 'assets-src/blender/buster.blend',
    maxSizeKb: 950,
  },
  {
    id: 'taboon_paw',
    script: 'scripts/blender/build_taboon_paw.py',
    glb: 'public/models/characters/taboon_paw.glb',
    blend: 'assets-src/blender/taboon_paw.blend',
    maxSizeKb: 650,
  },
  {
    id: 'kitten',
    script: 'scripts/blender/build_kitten.py',
    glb: 'public/models/characters/kitten.glb',
    blend: 'assets-src/blender/kitten.blend',
    maxSizeKb: 750,
  },
  {
    id: 'shell_cradle',
    script: 'scripts/blender/build_shell_cradle.py',
    glb: 'public/models/souvenirs/shell_cradle.glb',
    blend: 'assets-src/blender/shell_cradle.blend',
    maxSizeKb: 550,
  },
];

function findBlenderExecutable(): string {
  if (process.env.BLENDER_BIN && fs.existsSync(process.env.BLENDER_BIN)) {
    return process.env.BLENDER_BIN;
  }

  if (process.platform === 'win32') {
    const roots = [
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Blender Foundation'),
      path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Blender Foundation'),
    ];
    for (const root of roots) {
      if (!fs.existsSync(root)) continue;
      const dirs = fs
        .readdirSync(root)
        .filter((d) => d.toLowerCase().startsWith('blender'))
        .sort()
        .reverse();
      for (const dir of dirs) {
        const candidate = path.join(root, dir, 'blender.exe');
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }

  return 'blender';
}

function main(): void {
  const filterArg = process.argv[2];
  const blenderBin = findBlenderExecutable();
  const rootDir = process.cwd();

  const selected = TARGETS.filter((t) => !filterArg || t.id === filterArg);
  if (selected.length === 0) {
    console.error(
      `Unknown model target "${filterArg}". Available: ${TARGETS.map((t) => t.id).join(', ')}`
    );
    process.exit(1);
  }

  const manifestEntries: Array<Record<string, unknown>> = [];

  for (const target of selected) {
    const scriptPath = path.resolve(rootDir, target.script);
    if (!fs.existsSync(scriptPath)) {
      console.log(`Skipping ${target.id} (script not yet authored: ${target.script})`);
      continue;
    }

    console.log(`\n=== Building Blender Hero Asset: ${target.id} ===`);
    const output = execFileSync(
      blenderBin,
      ['--background', '--python-exit-code', '1', '--python', scriptPath],
      {
        cwd: rootDir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'inherit'],
      }
    );

    const okLine = output.split(/\r?\n/).find((line) => line.startsWith('ASSET_EXPORT_OK:'));
    if (!okLine) {
      console.error(output);
      throw new Error(`Blender build for ${target.id} did not emit ASSET_EXPORT_OK`);
    }

    const parsed = JSON.parse(okLine.replace('ASSET_EXPORT_OK:', '').trim()) as {
      sizeKb: number;
      triangles: number;
      materials: number;
      bones: string[];
    };
    if (parsed.sizeKb > target.maxSizeKb) {
      throw new Error(
        `${target.id} GLB size ${parsed.sizeKb} KB exceeds budget ${target.maxSizeKb} KB`
      );
    }

    console.log(
      `  ✓ ${target.id}: ${parsed.triangles} tris, ${parsed.materials} mat(s), ${parsed.bones.length} bone(s), ${parsed.sizeKb} KB`
    );
    manifestEntries.push({ id: target.id, ...parsed });
  }

  // Write/merge manifest when building all targets
  if (!filterArg && manifestEntries.length > 0) {
    const manifestPath = path.resolve(rootDir, 'public/models/manifest.json');
    fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
    fs.writeFileSync(
      manifestPath,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          assets: manifestEntries,
        },
        null,
        2
      ) + '\n'
    );
    console.log(`\nWrote manifest: ${manifestPath}`);
  }
}

main();
