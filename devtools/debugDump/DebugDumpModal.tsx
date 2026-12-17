import { useState } from 'react';
import { buildDebugDumpPayload, postDebugDump, type DebugDumpPayload } from './debugDump';

interface DebugDumpModalProps {
  captureCanvasPng: () => string | null;
  onClose: () => void;
}

export function DebugDumpModal({ captureCanvasPng, onClose }: DebugDumpModalProps) {
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [lastPayload, setLastPayload] = useState<DebugDumpPayload | null>(null);
  const [clearArmed, setClearArmed] = useState(false);

  const handleCaptureAndPost = async () => {
    const payload = buildDebugDumpPayload(note, captureCanvasPng);
    setLastPayload(payload);
    try {
      const res = await postDebugDump(payload);
      if (res.ok) {
        setStatus(`Saved dump: ${res.jsonPath ?? 'ok'}`);
      } else {
        setStatus(`Dump error: ${res.error ?? 'unknown'}`);
      }
    } catch {
      setStatus('Captured locally (POST /__debug/dump unavailable in preview).');
    }
  };

  const handleCopyJson = async () => {
    const payload = lastPayload ?? buildDebugDumpPayload(note, captureCanvasPng);
    setLastPayload(payload);
    const json = JSON.stringify({ ...payload, screenshotDataUrl: undefined }, null, 2);
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(json).catch(() => {});
    }
    setStatus('Copied schema 1.0.0 JSON to clipboard.');
  };

  const handleClearLocalState = () => {
    if (!clearArmed) {
      setClearArmed(true);
      setStatus('Click Clear Local State again to confirm.');
      return;
    }
    window.localStorage.clear();
    setClearArmed(false);
    setStatus('Local state cleared.');
  };

  return (
    <div
      data-testid="debug-dump-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Debug Dump"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 text-slate-100"
    >
      <div className="flex w-full max-w-lg flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-700 pb-2">
          <h2 className="font-bold text-amber-300">Debug Dump [F8 / Shift+D]</h2>
          <button
            type="button"
            data-testid="debug-dump-close-btn"
            onClick={onClose}
            className="rounded bg-slate-700 px-2.5 py-1 text-xs font-semibold hover:bg-slate-600"
          >
            Close
          </button>
        </div>

        <label className="flex flex-col gap-1 text-xs">
          <span className="text-slate-300">Playtest Note</span>
          <textarea
            data-testid="debug-dump-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Describe what happened..."
            className="w-full rounded border border-slate-600 bg-slate-800 p-2 text-slate-100"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="debug-dump-capture-btn"
            onClick={() => void handleCaptureAndPost()}
            className="rounded bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
          >
            Capture &amp; Save Dump
          </button>
          <button
            type="button"
            data-testid="debug-dump-copy-btn"
            onClick={() => void handleCopyJson()}
            className="rounded bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-500"
          >
            Copy JSON
          </button>
          <button
            type="button"
            data-testid="clear-local-state-btn"
            onClick={handleClearLocalState}
            className={`ml-auto rounded px-3 py-1.5 text-xs font-bold ${
              clearArmed
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-slate-700 text-rose-300 hover:bg-slate-600'
            }`}
          >
            {clearArmed ? 'Confirm Clear Local State' : 'Clear Local State'}
          </button>
        </div>

        {status && (
          <p data-testid="debug-dump-status" className="text-xs text-amber-200">
            {status}
          </p>
        )}

        {lastPayload?.screenshotDataUrl && (
          <img
            src={lastPayload.screenshotDataUrl}
            alt="Captured WebGL frame"
            className="max-h-40 w-full rounded border border-slate-700 object-contain"
          />
        )}
      </div>
    </div>
  );
}
