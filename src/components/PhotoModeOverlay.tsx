import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEffects } from '../audio/soundEffects';
import { PHOTO_QUESTS } from '../game/rpg/rpgActivities';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

export interface PhotoModeOverlayProps {
  visible: boolean;
  shutterSignal?: number;
  completedPhotoQuests: readonly string[];
  onCaptureShot: () => { matchedQuests: string[]; canvasDataUrl: string | null };
  onClose: () => void;
}

/**
 * [K] Photo Mode Viewfinder (#50, #52, #70):
 * - Clean rule-of-thirds viewfinder with companion photo pose active
 * - Shutter validates Eastshade-style frustum Photo Quests (#52)
 * - Framed PNG Postcard export ("Greetings from Sunny Beach Cove" #70)
 */
export function PhotoModeOverlay({
  visible,
  shutterSignal = 0,
  completedPhotoQuests,
  onCaptureShot,
  onClose,
}: PhotoModeOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(containerRef, visible);
  const [flashActive, setFlashActive] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Frame a landmark or companion and press [Space] or click Shutter!',
  );
  const [lastPostcardUrl, setLastPostcardUrl] = useState<string | null>(null);

  const buildFramedPostcard = useCallback((rawDataUrl: string): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const w = Math.min(1280, Math.max(640, img.width));
        const h = Math.round((w * img.height) / Math.max(1, img.width));
        const pad = 28;
        const footerH = 68;
        const canvas = document.createElement('canvas');
        canvas.width = w + pad * 2;
        canvas.height = h + pad + footerH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.fillStyle = '#fffbeb';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, pad, pad, w, h);
        ctx.strokeStyle = '#d4a664';
        ctx.lineWidth = 4;
        ctx.strokeRect(pad, pad, w, h);

        ctx.fillStyle = '#5f3612';
        ctx.font = 'bold 28px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('Greetings from Sunny Beach Cove 🐾', canvas.width / 2, h + pad + 44);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
  }, []);

  const handleShutter = useCallback(() => {
    soundEffects.playUiClick();
    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 180);

    const { matchedQuests, canvasDataUrl } = onCaptureShot();
    if (matchedQuests.length > 0) {
      const titles = matchedQuests
        .map((id) => PHOTO_QUESTS.find((q) => q.id === id)?.title ?? id)
        .join(', ');
      setStatusMessage(`✨ Photo Quest Stamped: ${titles}!`);
    } else {
      setStatusMessage('📸 Cozy cove snapshot captured! Export as a postcard below.');
    }

    if (canvasDataUrl) {
      void buildFramedPostcard(canvasDataUrl).then((url) => setLastPostcardUrl(url));
    }
  }, [onCaptureShot, buildFramedPostcard]);

  const lastSignalRef = useRef(shutterSignal);
  useEffect(() => {
    const prev = lastSignalRef.current;
    lastSignalRef.current = shutterSignal;
    if (shutterSignal > prev && visible) {
      const id = window.setTimeout(() => handleShutter(), 0);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [shutterSignal, visible, handleShutter]);

  if (!visible) return null;

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Beach Photo Mode"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleShutter();
      }}
      className="pointer-events-auto fixed inset-0 z-30 flex flex-col justify-between p-4"
    >
      {/* Shutter flash */}
      {flashActive && (
        <div aria-hidden="true" className="fixed inset-0 bg-white/65 transition-opacity" />
      )}

      {/* Subtle rule-of-thirds viewfinder corners */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-6 rounded-2xl border-2 border-amber-50/60"
      />

      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="sand-carved-pill font-sand-title rounded-full px-4 py-1.5 text-sm font-bold">
          📷 Photo Mode · {completedPhotoQuests.length}/{PHOTO_QUESTS.length} Quests
        </div>

        <button
          type="button"
          onClick={onClose}
          className="sand-carved-pill font-sand-title pointer-events-auto min-h-10 rounded-full px-4 py-1 text-sm font-bold hover:scale-[1.03]"
        >
          ✕ Exit [K / ESC]
        </button>
      </div>

      {/* Bottom Shutter & Postcard Export Controls */}
      <div className="flex flex-col items-center gap-2.5">
        <div className="sand-carved-pill font-sand-hand rounded-full px-4 py-1 text-center text-sm font-semibold">
          {statusMessage}
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            data-testid="photo-mode-shutter"
            onClick={handleShutter}
            className="sand-carved-pill font-sand-title min-h-11 rounded-full px-6 py-2 text-base font-bold shadow-md hover:scale-[1.03]"
          >
            📸 Snap Photo [Space]
          </button>

          {lastPostcardUrl && (
            <a
              href={lastPostcardUrl}
              download="sunny-beach-cove-postcard.png"
              className="sand-carved-pill font-sand-hand inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-bold hover:scale-[1.03]"
            >
              ✉️ Download Postcard PNG
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
