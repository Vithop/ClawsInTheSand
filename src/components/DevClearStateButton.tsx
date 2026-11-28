import React, { useEffect, useState } from 'react';

export function clearLocalStateAndReload(): void {
  try {
    window.localStorage?.clear();
    window.sessionStorage?.clear();
  } catch {
    // ignore storage errors
  }
  window.location.reload();
}

export function stripUrlQueryParams(keys: string[]): void {
  try {
    const url = new URL(window.location.href);
    let changed = false;
    for (const k of keys) {
      if (url.searchParams.has(k)) {
        url.searchParams.delete(k);
        changed = true;
      }
    }
    if (changed) window.history.replaceState({}, '', url.toString());
  } catch {
    // ignore URL errors
  }
}

interface DevClearStateButtonProps {
  onClearLocalState: () => void;
  testId?: string;
}

/**
 * Compact dev-only 2-click button to wipe localStorage/sessionStorage and reload fresh.
 * Must only be rendered behind compile-time `__ENABLE_DEVTOOLS__` checks.
 */
export const DevClearStateButton: React.FC<DevClearStateButtonProps> = ({
  onClearLocalState,
  testId = 'dev-clear-state-btn',
}) => {
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const id = window.setTimeout(() => setConfirming(false), 3200);
    return () => window.clearTimeout(id);
  }, [confirming]);

  const handleClick = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    onClearLocalState();
  };

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={
        confirming ? 'Confirm Clear Local State and Reload' : 'Clear State (Debug local storage)'
      }
      title="Clear all localStorage & sessionStorage keys and reload fresh (Dev only)"
      onClick={handleClick}
      className={`flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold shadow-lg backdrop-blur-md cursor-pointer transition-colors ${
        confirming
          ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-200'
          : 'bg-rose-950/85 hover:bg-rose-900 text-rose-200 border-rose-400/50'
      }`}
    >
      <span aria-hidden="true">🧹</span>
      <span>{confirming ? 'Confirm Clear?' : 'Clear State'}</span>
    </button>
  );
};
