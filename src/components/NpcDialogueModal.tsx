import { Send, Sparkles, Sun, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AiWorkerStatus } from '../game/ai/npcAiManager';
import { getNpcFallbackReply, type NpcDialogueContext } from '../game/ai/npcFallbackBrain';
import { NPC_PERSONAS } from '../game/ai/npcPersonas';
import type { MinigameId } from '../game/minigames/minigameTypes';
import type { NpcId } from '../game/worldProgress';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

interface ChatMessage {
  role: 'npc' | 'player';
  text: string;
}

interface NpcDialogueModalProps {
  npcId: NpcId;
  aiStatus: AiWorkerStatus;
  dialogueContext: NpcDialogueContext;
  onAskNpc: (npcId: NpcId, message: string) => Promise<{ reply: string }>;
  onRecordMemory: (npcId: NpcId, memory: string) => void;
  onPlayMinigame: (minigameId: MinigameId | 'sand_board') => void;
  onSwitchToSunnyAndPlay: () => void;
  onClose: () => void;
}

export function NpcDialogueModal({
  npcId,
  aiStatus,
  dialogueContext,
  onAskNpc,
  onRecordMemory,
  onPlayMinigame,
  onSwitchToSunnyAndPlay,
  onClose,
}: NpcDialogueModalProps) {
  const persona = NPC_PERSONAS[npcId];
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useModalFocusTrap(dialogRef, true);

  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { role: 'npc', text: getNpcFallbackReply(npcId, '', dialogueContext) },
  ]);

  // rAF-deferred focus prevents leaked 'e' keypress from entering FP interact trigger
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [npcId]);

  const handleSend = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isSending) return;
    setInputText('');
    setMessages((prev) => [...prev, { role: 'player', text }]);
    setIsSending(true);
    try {
      const res = await onAskNpc(npcId, text);
      setMessages((prev) => [...prev, { role: 'npc', text: res.reply }]);
      onRecordMemory(npcId, text.slice(0, 64));
    } finally {
      setIsSending(false);
    }
  };

  const isStarlightVolleyball = npcId === 'sammy_pip' && dialogueContext.timeOfDay === 'starlight';

  const statusLabel =
    aiStatus === 'ready'
      ? 'Local AI Ready'
      : aiStatus === 'warming'
        ? 'Warming AI...'
        : 'Coastal Wisdom';

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Chat with ${persona.name}`}
      data-testid="npc-dialogue-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-amber-950/45 p-3 sm:p-6"
    >
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border-2 border-amber-950/40 bg-[#f7deb0] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-950/20 bg-[#eed096] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl" aria-hidden="true">
              {persona.emoji}
            </span>
            <div>
              <h2 className="font-sand-title text-lg leading-tight text-amber-950">
                {persona.name}
              </h2>
              <p className="font-sand-hand text-xs text-amber-900/80">{persona.title}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-950/25 bg-amber-50/80 px-2.5 py-0.5 font-sand-hand text-xs font-semibold text-amber-900">
              <Sparkles className="h-3 w-3 text-amber-600" />
              {statusLabel}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialogue"
              className="rounded-full p-1 text-amber-950 hover:bg-amber-950/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Chat transcript */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === 'player' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 font-sand-hand text-sm leading-snug shadow-sm ${
                  m.role === 'player'
                    ? 'bg-amber-700 text-amber-50'
                    : 'border border-amber-950/15 bg-[#fff7e2] text-amber-950'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
        </div>

        {/* Quick-Ask Chips */}
        <div className="flex flex-wrap gap-1.5 border-t border-amber-950/15 bg-[#f2d69f] px-4 py-2">
          {persona.quickAsks.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isSending}
              onClick={() => void handleSend(chip)}
              className="rounded-full border border-amber-950/25 bg-amber-50/85 px-2.5 py-1 font-sand-hand text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Free-text Input + Primary Game CTA */}
        <div className="space-y-2.5 border-t border-amber-950/20 bg-[#eed096] p-3.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend(inputText);
            }}
            className="flex gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`Ask ${persona.name} anything...`}
              data-testid="npc-dialogue-input"
              className="min-w-0 flex-1 rounded-xl border border-amber-950/30 bg-[#fffaf0] px-3 py-2 font-sand-hand text-sm text-amber-950 placeholder:text-amber-800/55 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
            <button
              type="submit"
              disabled={isSending || !inputText.trim()}
              data-testid="npc-dialogue-send"
              className="inline-flex items-center gap-1 rounded-xl border border-amber-950/30 bg-amber-500 px-3.5 py-2 font-sand-hand text-sm font-semibold text-amber-950 hover:bg-amber-400 disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
              Ask
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {isStarlightVolleyball ? (
              <button
                type="button"
                onClick={onSwitchToSunnyAndPlay}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-700/40 bg-sky-500 px-4 py-2 font-sand-hand text-sm font-bold text-white shadow hover:bg-sky-400"
              >
                <Sun className="h-4 w-4" />
                Switch to Sunny &amp; Play Volleyball
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onPlayMinigame(persona.minigameId)}
                className="flex-1 rounded-xl border border-emerald-800/40 bg-emerald-600 px-4 py-2 font-sand-hand text-sm font-bold text-white shadow hover:bg-emerald-500"
              >
                Play {persona.minigameTitle}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-amber-950/30 bg-amber-50/85 px-4 py-2 font-sand-hand text-sm font-semibold text-amber-950 hover:bg-amber-100"
            >
              Goodbye [Esc]
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
