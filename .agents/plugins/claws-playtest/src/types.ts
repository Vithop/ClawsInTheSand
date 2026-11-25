export interface CompanionPersistedState {
  lastForwardedSendSeq: number;
  lastForwardedDumpId: string | null;
  updatedAt: string | null;
}

export interface ArchivedDumpSummary {
  dumpId: string;
  capturedAt: string;
  playtesterNote: string;
  activeScreen: string;
  gameOutcome: string;
  currentTurn: string;
  captureSequence: number | null;
  sendSequence: number | null;
  jsonPath: string;
  pngPath: string | null;
}

export interface LatestPlaytestSnapshot {
  hasDump: boolean;
  workspaceRoot: string;
  dumpsDir: string;
  dump: Record<string, unknown> | null;
  summaryText: string;
  captureSequence: number;
  sendSequence: number;
  sentForThisDump: boolean;
  sendRequestedAt: string | null;
  screenshotDataUrl: string | null;
  screenshotBase64: string | null;
  companionState: CompanionPersistedState;
  archives: ArchivedDumpSummary[];
  latestJsonAbsPath: string;
  latestPngAbsPath: string | null;
}

