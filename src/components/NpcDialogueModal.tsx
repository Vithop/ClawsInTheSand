import React, { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import { npcAiManager, type ChatTurn, type NpcAiSnapshot } from '../game/ai/npcAiManager';
import { NPC_PERSONAS, getNpcGreeting } from '../game/ai/npcPersonas';
import { type NpcId, type WorldProgressState } from '../game/worldProgress';
import { useModalFocusTrap } from './useModalFocusTrap';

interface NpcDialogueModalProps {
  npcId: NpcId | null;
  worldProgress: WorldProgressState;
  onClose: () => void;
  onPlayMinigame: (npcId: NpcId) => void;
  onRecordMemory: (npcId: NpcId, note: string) => void;
}

const QUICK_PROMPTS = [
  'How do I play your game?',
  'Tell me a secret about the cove!',
  'Where are the lost kittens?',
];

const NpcDialogueBody: React.FC<{
  npcId: NpcId;
  worldProgress: WorldProgressState;
  onClose: () => void;
  onPlayMinigame: (npcId: NpcId) => void;
  onRecordMemory: (npcId: NpcId, note: string) => void;
}> = ({ npcId, worldProgress, onClose, onPlayMinigame, onRecordMemory }) => {
  const [aiSnapshot, setAiSnapshot] = useState<NpcAiSnapshot>(() => npcAiManager.getSnapshot());
  const [messages, setMessages] = useState<Array<ChatTurn & { source?: 'tiny-ai' | 'fallback' }>>(
    () => [{ role: 'assistant', content: getNpcGreeting(npcId, worldProgress), source: 'fallback' }]
  );
  const [inputText, setInputText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const modalRef = useModalFocusTrap(true, onClose, inputRef);

  useEffect(() => {
    return npcAiManager.subscribe(setAiSnapshot);
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  const persona = NPC_PERSONAS[npcId];

  const statusBadge =
    aiSnapshot.status === 'ready'
      ? `✨ Tiny-AI (${aiSnapshot.backend.toUpperCase()})`
      : aiSnapshot.status === 'loading'
        ? `⏳ Warming Tiny-AI (${aiSnapshot.progress}%)`
        : '🌴 Instant Island Brain';

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isGenerating) return;

    const userTurn: ChatTurn = { role: 'user', content: trimmed };
    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    setInputText('');
    setIsGenerating(true);

    try {
      const reply = await npcAiManager.generateReply(npcId, trimmed, messages, worldProgress);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: reply.text, source: reply.source },
      ]);
      onRecordMemory(npcId, `Whiskers asked "${trimmed.slice(0, 48)}"`);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="npc-dialogue-title"
      data-testid="npc-dialogue-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-stone-950/65 animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-gradient-to-b from-amber-50 via-orange-50 to-amber-100 border-3 border-amber-700/50 shadow-2xl overflow-hidden text-amber-950 flex flex-col max-h-[88vh] focus:outline-none"
      >
        <div className="px-4 py-3.5 bg-gradient-to-r from-amber-200/90 via-orange-100 to-amber-200/90 border-b-2 border-amber-700/25 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-3xl" aria-hidden="true">
              {persona.emoji}
            </span>
            <div>
              <h2 id="npc-dialogue-title" className="text-lg font-black leading-tight text-amber-950">
                {persona.name}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-amber-900">
                <span>{persona.title}</span>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="npc-ai-status"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-950/10 text-amber-950 text-[11px]"
                >
                  <Sparkles className="w-3 h-3 text-amber-700" />
                  <span>{statusBadge}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="npc-play-minigame-btn"
              onClick={() => onPlayMinigame(npcId)}
              className="px-3.5 py-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-amber-950 font-black text-xs sm:text-sm border-2 border-amber-800/40 shadow cursor-pointer touch-manipulation"
            >
              {persona.playButtonLabel}
            </button>
            <button
              type="button"
              aria-label="Close conversation"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-amber-900/15 hover:bg-amber-900/25 text-amber-950 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 min-h-[200px]">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm font-semibold shadow-xs leading-snug ${
                  msg.role === 'user'
                    ? 'bg-amber-800 text-amber-50 rounded-br-sm'
                    : 'bg-white/95 border border-amber-300 text-amber-950 rounded-bl-sm'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          {isGenerating && (
            <div className="flex justify-start">
              <div className="rounded-2xl px-3.5 py-2 text-xs font-bold bg-white/80 border border-amber-300 text-amber-900 italic">
                {persona.name} is thinking...
              </div>
            </div>
          )}
          <div ref={logEndRef} />
        </div>

        <div className="px-4 pb-2 flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isGenerating}
              onClick={() => void sendMessage(q)}
              className="px-2.5 py-1 rounded-full bg-amber-200/75 hover:bg-amber-300 text-amber-950 text-xs font-bold border border-amber-800/20 cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(inputText);
          }}
          className="p-3 border-t border-amber-700/20 bg-amber-100/80 flex items-center gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            data-testid="npc-chat-input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={`Ask ${persona.name} anything...`}
            maxLength={160}
            className="flex-1 rounded-full bg-white px-4 py-2 text-sm font-semibold text-amber-950 border-2 border-amber-700/30 placeholder:text-amber-800/55 focus:border-amber-700 focus:outline-none"
          />
          <button
            type="submit"
            data-testid="npc-chat-send-btn"
            disabled={!inputText.trim() || isGenerating}
            aria-label="Send message"
            className="px-4 py-2 rounded-full bg-amber-800 hover:bg-amber-900 disabled:opacity-45 text-amber-50 font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export const NpcDialogueModal: React.FC<NpcDialogueModalProps> = (props) => {
  if (!props.npcId) return null;
  return <NpcDialogueBody key={props.npcId} {...props} npcId={props.npcId} />;
};
