import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { savePlaytestDumpToDisk } from '../../scripts/vitePlaytestDumpPlugin';

const ONE_PIXEL_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe('vitePlaytestDumpPlugin persistence', () => {
  it('writes archive and rolling latest.json / latest.png files safely', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'claws-dump-test-'));
    try {
      const result = await savePlaytestDumpToDisk(tmpRoot, {
        dump: {
          dumpId: '../../evil_id_1234',
          gameplay: { gameOutcome: 'tie' },
        },
        screenshotDataUrl: ONE_PIXEL_PNG,
      });

      expect(result.ok).toBe(true);
      expect(result.dumpId).toBe('evil_id_1234');
      expect(result.jsonPath).toBe('playtest-dumps/evil_id_1234-dump.json');
      expect(result.pngPath).toBe('playtest-dumps/evil_id_1234-dump.png');
      expect(result.bytesWritten.png).toBeGreaterThan(0);

      const latestJsonRaw = await fs.readFile(
        path.join(tmpRoot, 'playtest-dumps', 'latest.json'),
        'utf8'
      );
      const parsed = JSON.parse(latestJsonRaw) as {
        dumpId: string;
        gameplay: { gameOutcome: string };
      };
      expect(parsed.dumpId).toBe('evil_id_1234');
      expect(parsed.gameplay.gameOutcome).toBe('tie');

      const pngBytes = await fs.readFile(path.join(tmpRoot, 'playtest-dumps', 'latest.png'));
      expect(pngBytes.length).toBe(result.bytesWritten.png);
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it('saves JSON even when screenshotDataUrl is omitted', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'claws-dump-nopng-'));
    try {
      const result = await savePlaytestDumpToDisk(tmpRoot, {
        dump: { dumpId: 'dump_no_png' },
        screenshotDataUrl: null,
      });

      expect(result.pngPath).toBeNull();
      expect(result.latestPngPath).toBeNull();
      expect(result.bytesWritten.png).toBe(0);
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it('tracks captureSequence and only increments sendSequence when sendRequested is true', async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'claws-dump-seq-'));
    try {
      const preview = await savePlaytestDumpToDisk(tmpRoot, {
        dump: { dumpId: 'preview_01' },
        screenshotDataUrl: null,
        sendRequested: false,
      });
      expect(preview.captureSequence).toBe(1);
      expect(preview.sendSequence).toBe(0);
      expect(preview.sentForThisDump).toBe(false);

      const sent = await savePlaytestDumpToDisk(tmpRoot, {
        dump: { dumpId: 'preview_01', playtesterNote: 'Bug note' },
        screenshotDataUrl: null,
        sendRequested: true,
      });
      expect(sent.captureSequence).toBe(2);
      expect(sent.sendSequence).toBe(1);
      expect(sent.sentForThisDump).toBe(true);
      expect(sent.sendRequestedAt).toBeTruthy();

      const nextPreview = await savePlaytestDumpToDisk(tmpRoot, {
        dump: { dumpId: 'preview_02' },
        screenshotDataUrl: null,
        sendRequested: false,
      });
      expect(nextPreview.captureSequence).toBe(3);
      expect(nextPreview.sendSequence).toBe(1);
      expect(nextPreview.sentForThisDump).toBe(false);
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });
});
