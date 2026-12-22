import React, { useEffect, useRef, useState } from 'react';
import { type TimeOfDay } from '../threeJSAssets/environment/beachEnvironment';
import { type AiEngineStatus, npcAiManager } from '../game/ai/npcAiManager';
import { NPC_PROFILES } from '../game/ai/npcPersonas';
import {
  REALM_METADATA,
  type NpcId,
  type RealmId,
  type WorldProgressState,
} from '../game/worldProgress';

interface ChatTurn {
  sender: 'player' | 'npc';
  text: string;
}

interface NpcDialogueModalProps {
  npcId: NpcId;
  worldProgress: WorldProgressState;
  timeOfDay: TimeOfDay;
  onSendMemory: (npcId: NpcId, summary: string) => void;
  onPlayMinigame: (realmId: RealmId, forceSunny?: boolean) => void;
  onClose: () => void;
}

const STATUS_BADGE: Record<AiEngineStatus, { label: string; cls: string }> = {
  idle: { label: 'Fast Mode', cls: 'bg-amber-200 text-amber-950' },
  warming: { label: 'Warming up AI...', cls: 'bg-sky-200 text-sky-950' },
  ready: { label: 'Local AI Ready', cls: 'bg-emerald-200 text-emerald-950' },
  fallback: { label: 'Fast Mode', cls: 'bg-amber-200 text-amber-950' },
};

/**
 * Sand-and-seashell styled Free-Text NPC Chat UI with prominent "Play Mini-Game" CTA.
 */
export const NpcDialogueModal: React.FC<NpcDialogueModalProps> = ({
  npcId,
  worldProgress,
  timeOfDay,
  onSendMemory,
  onPlayMinigame,
  onClose,
}) => {
  const profile = NPC_PROFILES[npcId];
  const realm = REALM_METADATA[profile.realmId];
  const [aiStatus, setAiStatus] = useState<AiEngineStatus>(() => npcAiManager.getStatus());
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const isNightVolleyballClosed = profile.realmId === 'surf' && timeOfDay === 'starlight';
  const [messages, setMessages] = useState<ChatTurn[]>(() => [
    {
      sender: 'npc',
      text: isNightVolleyballClosed
        ? 'Whoa, hold up kitty! Too dark in the waves for volleyball at night—someone could bonk a fin! Switch to Sunny skies and wade right in with us!'
        : worldProgress.isKingOfTheBeach
          ? `All hail King Whiskers! ${profile.greeting}`
          : profile.greeting,
    },
  ]);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    npcAiManager.warmup();
    const unsub = npcAiManager.subscribeStatus(setAiStatus);
    // Defer focus to next animation frame so the triggering [E] key event
    // never types a stray 'e' character into the chat input.
    const rafId = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      unsub();
    };
  }, []);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isGenerating) return;
    setMessages((prev) => [...prev, { sender: 'player', text: trimmed }]);
    setIsGenerating(true);
    try {
      const reply = await npcAiManager.generateReply(npcId, trimmed, worldProgress, timeOfDay);
      setMessages((prev) => [...prev, { sender: 'npc', text: reply }]);
      onSendMemory(npcId, trimmed.slice(0, 48));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isGenerating) return;
    const text = input;
    setInput('');
    await sendMessage(text);
  };

  const quickPrompts = [
    { id: 'tip', label: '💡 Strategy Tip', query: 'Give me a tip to win!' },
    { id: 'quest', label: '🗺️ Quest & Runes', query: 'Where are the next runes and shrine?' },
    { id: 'kittens', label: '🐾 Escaped Kittens', query: 'Any clues on escaped kittens?' },
  ];

  const badge = STATUS_BADGE[aiStatus];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chat with ${profile.name}`}
      data-testid="npc-dialogue-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-amber-950/45 backdrop-blur-xs p-3 sm:p-4"
    >
      <div className="w-full max-w-lg rounded-3xl bg-amber-50 border-2 border-amber-400 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 bg-amber-100/90 border-b border-amber-300 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{profile.emoji}</span>
            <div>
              <h2 className="font-sand-title text-lg font-bold text-amber-950 leading-tight">
                {profile.name}
              </h2>
              <p className="text-xs text-amber-800">{profile.role}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}>
              {badge.label}
            </span>
            <button
              type="button"
              data-testid="npc-close-btn"
              onClick={onClose}
              className="rounded-full bg-amber-200 hover:bg-amber-300 text-amber-950 px-2.5 py-1 text-xs font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Chat History */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 text-sm">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.sender === 'player' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2 leading-snug ${
                  m.sender === 'player'
                    ? 'bg-amber-500 text-white rounded-br-xs'
                    : 'bg-white border border-amber-200 text-amber-950 rounded-bl-xs shadow-xs'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {isGenerating && (
            <div className="text-xs text-amber-700 italic">{profile.name} is thinking...</div>
          )}
        </div>

        {/* Quick-Ask Story Chips + Free-Text Input + Play Mini-Game CTA */}
        <div className="border-t border-amber-200 bg-amber-100/60 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {quickPrompts.map((q) => (
              <button
                key={q.id}
                type="button"
                data-testid={`npc-quick-${q.id}`}
                disabled={isGenerating}
                onClick={() => void sendMessage(q.query)}
                className="rounded-full bg-amber-200/80 hover:bg-amber-300/90 disabled:opacity-50 text-amber-950 px-2.5 py-1 text-xs font-bold cursor-pointer transition-colors"
              >
                {q.label}
              </button>
            ))}
          </div>
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              data-testid="npc-chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask ${profile.name} anything...`}
              className="flex-1 rounded-full bg-white border border-amber-300 px-3.5 py-1.5 text-sm text-amber-950 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <button
              type="submit"
              data-testid="npc-chat-send"
              disabled={!input.trim() || isGenerating}
              className="rounded-full bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white px-4 py-1.5 text-sm font-bold cursor-pointer"
            >
              Send
            </button>
          </form>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-amber-900">
              Reward: <strong>{realm.runeName}</strong>
            </span>
            <button
              type="button"
              data-testid="npc-play-minigame-btn"
              onClick={() => onPlayMinigame(profile.realmId, isNightVolleyballClosed)}
              className="rounded-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-xs sm:text-sm px-4 py-1.5 shadow-md cursor-pointer"
            >
              {isNightVolleyballClosed
                ? '☀️ Switch to Sunny & Play Volleyball'
                : `🎮 Play ${realm.minigameTitle}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
