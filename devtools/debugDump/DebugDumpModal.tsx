import React, { useMemo, useRef, useState } from 'react';
import { Camera, Copy, Download, RotateCcw, Trash2 } from 'lucide-react';
import {
  formatDumpShareMessage,
  triggerFileDownload,
  type PlaytestDumpPayload,
  type PlaytestUploadResponse,
} from './debugDump';
import { useModalFocusTrap } from '../../src/components/useModalFocusTrap';

type DumpTab = 'summary' | 'gameplay' | 'storage' | 'scene';

interface DebugDumpModalProps {
  isOpen: boolean;
  dump: PlaytestDumpPayload | null;
  screenshotDataUrl: string | null;
  uploadResult: PlaytestUploadResponse | null;
  isUploading: boolean;
  onClose: () => void;
  onRetakeScreenshot: (note: string) => Promise<void>;
  onSendWithNote: (note: string) => Promise<void>;
  onClearLocalState: () => void;
}

function getTabClass(active: boolean): string {
  return active
    ? 'px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-stone-950 shadow-sm cursor-pointer'
    : 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-stone-800/80 text-stone-300 hover:bg-stone-700 cursor-pointer';
}

export const DebugDumpModal: React.FC<DebugDumpModalProps> = ({
  isOpen,
  dump,
  screenshotDataUrl,
  uploadResult,
  isUploading,
  onClose,
  onRetakeScreenshot,
  onSendWithNote,
  onClearLocalState,
}) => {
  const [note, setNote] = useState(dump?.playtesterNote ?? '');
  const [activeTab, setActiveTab] = useState<DumpTab>('summary');
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [confirmClearState, setConfirmClearState] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const modalRef = useModalFocusTrap(isOpen, onClose, closeButtonRef);

  const shareMessage = useMemo(() => {
    if (!dump) return '';
    const mergedDump: PlaytestDumpPayload = note.trim()
      ? { ...dump, playtesterNote: note.trim() }
      : dump;
    return formatDumpShareMessage(mergedDump, uploadResult?.ok ? uploadResult : null);
  }, [dump, note, uploadResult]);

  if (!isOpen || !dump) return null;

  const handleDownloadJson = () => {
    const payload = note.trim() ? { ...dump, playtesterNote: note.trim() } : dump;
    const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    triggerFileDownload(url, `claws-dump-${dump.dumpId}.json`);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadPng = () => {
    if (!screenshotDataUrl) return;
    triggerFileDownload(screenshotDataUrl, `claws-screenshot-${dump.dumpId}.png`);
  };

  const handleCopyShareMessage = async () => {
    if (!shareMessage) return;
    try {
      await navigator.clipboard?.writeText(shareMessage);
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      setCopiedMsg(false);
    }
  };

  const handleSendNote = async () => {
    await onSendWithNote(note);
  };

  const handleRetake = async () => {
    await onRetakeScreenshot(note);
  };

  const handleClearStorage = () => {
    if (!confirmClearState) {
      setConfirmClearState(true);
      return;
    }
    setConfirmClearState(false);
    onClearLocalState();
  };

  return (
    <div
      data-testid="debug-dump-modal"
      data-debug-dump-ignore="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-stone-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="debug-dump-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-stone-900 text-stone-100 border border-amber-400/30 shadow-2xl overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-stone-950/80 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <span className="text-xl" aria-hidden="true">
              🐞
            </span>
            <div>
              <h2
                id="debug-dump-title"
                className="text-base sm:text-lg font-extrabold text-amber-300"
              >
                Playtest Debug Dump
              </h2>
              <p className="text-[11px] font-mono text-stone-400">
                {dump.dumpId} · {dump.view.activeScreen} · {dump.appVersion}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isUploading ? (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-500/20 text-sky-200 border border-sky-400/30">
                Saving to dev server...
              </span>
            ) : uploadResult?.ok ? (
              <span
                data-testid="debug-dump-saved-badge"
                className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-200 border border-emerald-400/35"
              >
                {uploadResult.sentForThisDump
                  ? `Saved & Sent (#${uploadResult.sendSequence ?? 1}): ${uploadResult.latestJsonPath}`
                  : `Saved: ${uploadResult.latestJsonPath}`}
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-200 border border-amber-400/35">
                {uploadResult ? uploadResult.error : 'Not uploaded yet'}
              </span>
            )}

            <button
              ref={closeButtonRef}
              type="button"
              data-testid="debug-dump-close-btn"
              onClick={onClose}
              aria-label="Close Debug Dump Modal"
              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
            >
              Close [Esc]
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="rounded-xl overflow-hidden border border-stone-700 bg-stone-950">
              <div className="flex items-center justify-between px-3 py-1.5 bg-stone-900/90 border-b border-stone-800 text-[11px] text-stone-300">
                <span>
                  Screenshot ({dump.screenshot.width}x{dump.screenshot.height})
                </span>
                <span className="font-mono text-amber-300">{dump.screenshot.method}</span>
              </div>
              {screenshotDataUrl ? (
                <img
                  src={screenshotDataUrl}
                  alt="Captured playtest viewport"
                  className="w-full aspect-video object-contain bg-stone-950"
                />
              ) : (
                <div className="w-full aspect-video flex items-center justify-center text-xs text-stone-400 p-4 text-center">
                  No screenshot image captured. Try Retake Clean Screenshot or Download JSON.
                </div>
              )}
              {dump.screenshot.warning && (
                <p className="px-3 py-1.5 text-[11px] text-amber-300 bg-amber-950/40 border-t border-stone-800">
                  Capture note: {dump.screenshot.warning}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="debug-dump-note" className="text-xs font-bold text-stone-200">
                Bug / Feedback Note (sent into dump for Antigravity)
              </label>
              <textarea
                id="debug-dump-note"
                data-testid="debug-dump-note-input"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe what happened, what looks wrong, or what should improve..."
                className="w-full rounded-xl bg-stone-950 border border-stone-700 px-3 py-2 text-xs text-stone-100 placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="debug-dump-send-btn"
                disabled={isUploading}
                onClick={handleSendNote}
                className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 text-xs font-extrabold cursor-pointer transition-colors"
              >
                <span>{isUploading ? 'Saving...' : 'Save & Send to Antigravity'}</span>
              </button>

              <button
                type="button"
                data-testid="debug-dump-retake-btn"
                disabled={isUploading}
                onClick={handleRetake}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 disabled:opacity-50 text-stone-100 text-xs font-bold cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Retake</span>
              </button>

              <button
                type="button"
                data-testid="debug-dump-copy-btn"
                onClick={handleCopyShareMessage}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 text-xs font-bold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedMsg ? 'Copied!' : 'Copy Summary'}</span>
              </button>

              <button
                type="button"
                data-testid="debug-dump-download-json-btn"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.json</span>
              </button>

              <button
                type="button"
                data-testid="debug-dump-download-png-btn"
                disabled={!screenshotDataUrl}
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 disabled:opacity-40 text-stone-100 text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.png</span>
              </button>

              <button
                type="button"
                data-testid="debug-dump-clear-state-btn"
                onClick={handleClearStorage}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  confirmClearState
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-rose-950/90 hover:bg-rose-900 text-rose-200 border border-rose-500/40'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{confirmClearState ? 'Confirm Wipe & Reload?' : 'Clear Local State'}</span>
              </button>
            </div>

            {uploadResult?.ok && (
              <p className="text-[11px] text-emerald-300/90 leading-relaxed bg-emerald-950/30 border border-emerald-500/20 rounded-xl px-3 py-2">
                Ready for Antigravity! Tell me to inspect{' '}
                <code className="font-mono text-emerald-200">{uploadResult.latestJsonPath}</code>{' '}
                and{' '}
                <code className="font-mono text-emerald-200">
                  {uploadResult.latestPngPath ?? 'the dump JSON'}
                </code>{' '}
                (or paste the copied summary).
              </p>
            )}
          </div>

          <div className="lg:col-span-7 flex flex-col gap-2 min-h-[280px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Dump sections">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'summary'}
                  onClick={() => setActiveTab('summary')}
                  className={getTabClass(activeTab === 'summary')}
                >
                  Summary
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'gameplay'}
                  onClick={() => setActiveTab('gameplay')}
                  className={getTabClass(activeTab === 'gameplay')}
                >
                  Game &amp; UI
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'storage'}
                  onClick={() => setActiveTab('storage')}
                  className={getTabClass(activeTab === 'storage')}
                >
                  localStorage ({dump.storage.localStorage.keyCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'scene'}
                  onClick={() => setActiveTab('scene')}
                  className={getTabClass(activeTab === 'scene')}
                >
                  3D &amp; Console ({dump.console.errorCount + dump.console.warnCount})
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {activeTab === 'storage' && (
                  <button
                    type="button"
                    data-testid="debug-storage-clear-btn"
                    onClick={handleClearStorage}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      confirmClearState
                        ? 'bg-rose-600 text-white'
                        : 'bg-rose-950/90 hover:bg-rose-900 text-rose-200 border border-rose-500/40'
                    }`}
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{confirmClearState ? 'Click again to Wipe' : 'Clear All Keys'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRetake}
                  disabled={isUploading}
                  title="Refresh dump & screenshot"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-[11px] text-stone-300 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            <pre className="flex-1 max-h-[420px] overflow-auto rounded-xl bg-stone-950 border border-stone-800 p-3 text-[11px] leading-relaxed font-mono text-stone-200 whitespace-pre-wrap break-words">
              {activeTab === 'summary' && shareMessage}
              {activeTab === 'gameplay' &&
                JSON.stringify(
                  {
                    view: dump.view,
                    gameplay: dump.gameplay,
                    settings: dump.settings,
                  },
                  null,
                  2
                )}
              {activeTab === 'storage' && JSON.stringify(dump.storage, null, 2)}
              {activeTab === 'scene' &&
                JSON.stringify(
                  {
                    scene3d: dump.scene3d,
                    telemetry: dump.telemetry,
                    console: dump.console,
                  },
                  null,
                  2
                )}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
