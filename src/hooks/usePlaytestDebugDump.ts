import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collectPlaytestDump,
  sendPlaytestDumpToServer,
  type PlaytestDumpPayload,
  type PlaytestSettingsSnapshot,
  type PlaytestUiSnapshot,
  type PlaytestUploadResponse,
} from '../game/debugDump';
import { captureGameScreenshotDataUrl } from '../game/debugScreenshot';
import { type RoundState } from '../game/roundStateMachine';
import { type BeachScene3D } from '../game/three/beachScene3D';

interface UsePlaytestDebugDumpOptions {
  sceneRef: React.MutableRefObject<BeachScene3D | null>;
  editorCaptureRef: React.MutableRefObject<(() => string | null) | null>;
  roundStateRef: React.MutableRefObject<RoundState>;
  settings: PlaytestSettingsSnapshot;
  ui: PlaytestUiSnapshot;
  setBannerNotice: (msg: string | null) => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function waitTwoFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

export function usePlaytestDebugDump({
  sceneRef,
  editorCaptureRef,
  roundStateRef,
  settings,
  ui,
  setBannerNotice,
}: UsePlaytestDebugDumpOptions) {
  const [isOpen, setIsOpen] = useState(false);
  const [isHiddenForRetake, setIsHiddenForRetake] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [dump, setDump] = useState<PlaytestDumpPayload | null>(null);
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<PlaytestUploadResponse | null>(null);

  const settingsRef = useRef(settings);
  const uiRef = useRef(ui);
  const isOpenRef = useRef(isOpen);

  useEffect(() => {
    settingsRef.current = settings;
    uiRef.current = ui;
    isOpenRef.current = isOpen;
  }, [settings, ui, isOpen]);

  const runCapture = useCallback(
    async (customNote = '', hideModalFirst = false) => {
      if (isCapturing) return;
      setIsCapturing(true);

      try {
        if (hideModalFirst) {
          setIsHiddenForRetake(true);
          await waitTwoFrames();
        }

        const currentUi = uiRef.current;
        const currentSettings = settingsRef.current;
        const currentRound = roundStateRef.current;
        const inEditor = currentUi.isAnimalEditorOpen;

        // Grab synchronous WebGL pixels before any React modal state renders over the frame.
        const webglDataUrl = inEditor
          ? (editorCaptureRef.current?.() ?? null)
          : (sceneRef.current?.captureCanvasDataUrl() ?? null);
        const scene3d = inEditor ? null : (sceneRef.current?.getDebugState() ?? null);
        const telemetry = inEditor ? null : (sceneRef.current?.getTelemetrySnapshot() ?? null);

        const shot = await captureGameScreenshotDataUrl({
          webglDataUrl,
          fallbackLabel: `Claws in the Sand | ${inEditor ? 'Studio' : currentUi.inTitleScreen ? 'Title' : currentRound.gameOutcome} | ${currentSettings.cameraMode}`,
        });

        const payload = collectPlaytestDump({
          roundState: currentRound,
          settings: currentSettings,
          ui: currentUi,
          scene3d,
          telemetry,
          screenshotMeta: {
            captured: Boolean(shot.dataUrl),
            method: shot.method,
            width: shot.width,
            height: shot.height,
            warning: shot.warning,
          },
          playtesterNote: customNote,
        });

        setDump(payload);
        setScreenshotDataUrl(shot.dataUrl);
        setIsHiddenForRetake(false);
        setIsOpen(true);
        if (typeof document !== 'undefined' && document.pointerLockElement) {
          document.exitPointerLock?.();
        }

        setIsUploading(true);
        const upload = await sendPlaytestDumpToServer(payload, shot.dataUrl, false);
        setUploadResult(upload);
        if (upload.ok && !currentUi.inTitleScreen && !inEditor) {
          setBannerNotice(`Debug dump saved (${upload.latestJsonPath}) 🐞`);
        }
      } finally {
        setIsHiddenForRetake(false);
        setIsCapturing(false);
        setIsUploading(false);
      }
    },
    [editorCaptureRef, isCapturing, roundStateRef, sceneRef, setBannerNotice]
  );

  const triggerDebugDump = useCallback(() => {
    void runCapture('', false);
  }, [runCapture]);

  const retakeScreenshot = useCallback(
    async (note: string) => {
      await runCapture(note, true);
    },
    [runCapture]
  );

  const sendWithNote = useCallback(
    async (note: string) => {
      if (!dump) return;
      const updatedDump: PlaytestDumpPayload = {
        ...dump,
        playtesterNote: note.trim(),
      };
      setDump(updatedDump);
      setIsUploading(true);
      try {
        const upload = await sendPlaytestDumpToServer(updatedDump, screenshotDataUrl, true);
        setUploadResult(upload);
        if (upload.ok && !uiRef.current.inTitleScreen && !uiRef.current.isAnimalEditorOpen) {
          setBannerNotice(`Sent dump #${upload.sendSequence ?? 1} to Antigravity companion! 🐞`);
        }
      } finally {
        setIsUploading(false);
      }
    },
    [dump, screenshotDataUrl, setBannerNotice]
  );

  const closeDebugDump = useCallback(() => {
    setIsOpen(false);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target)) return;
      const isShiftD =
        e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'd';
      const isF9 = !e.ctrlKey && !e.metaKey && !e.altKey && e.key === 'F9';
      if (!isShiftD && !isF9) return;
      if (isOpenRef.current) return;

      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation?.();
      void runCapture('', false);
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [runCapture]);

  return {
    isDebugModalOpen: isOpen && !isHiddenForRetake,
    isDebugOpenRaw: isOpen,
    isCapturing,
    isUploading,
    dump,
    screenshotDataUrl,
    uploadResult,
    triggerDebugDump,
    retakeScreenshot,
    sendWithNote,
    closeDebugDump,
  };
}
