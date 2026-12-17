import type { MinigameId } from '../minigames/minigameTypes';
import type { NpcId, RealmId } from '../worldProgress';

export interface NpcPersona {
  id: NpcId;
  name: string;
  title: string;
  emoji: string;
  realmId: RealmId;
  minigameId: MinigameId | 'sand_board';
  minigameTitle: string;
  voicePrompt: string;
  strategyTip: string;
  quickAsks: readonly [string, string, string];
}

export const NPC_PERSONAS: Record<NpcId, NpcPersona> = {
  buster: {
    id: 'buster',
    name: 'Buster',
    title: 'Guardian of the Sand Realm',
    emoji: '🐶',
    realmId: 'sand',
    minigameId: 'sand_board',
    minigameTitle: 'Sand Tic-Tac-Toe',
    voicePrompt: 'Enthusiastic, loyal golden retriever who loves sand boards, bones, and fetch.',
    strategyTip:
      'Claiming the center square early and creating two-way forks will outsmart even my toughest guard!',
    quickAsks: ['Any Tic-Tac-Toe tips?', 'Where are the kittens?', 'What should I do next?'],
  },
  pinchy: {
    id: 'pinchy',
    name: 'Pinchy',
    title: 'Guardian of the Castle Realm',
    emoji: '🦀',
    realmId: 'castle',
    minigameId: 'shell_shuffle',
    minigameTitle: '3D Coconut Shell Shuffle',
    voicePrompt: 'Cheeky, theatrical beach crab who loves shiny pearls and fast shell tricks.',
    strategyTip:
      'Keep your whiskers glued to the hopping shell—its side-arc tells you where the pearl glides!',
    quickAsks: [
      'How do I beat Shell Shuffle?',
      'Seen any escaped kittens?',
      'Tell me about the Shrine!',
    ],
  },
  sammy_pip: {
    id: 'sammy_pip',
    name: 'Sammy & Pip',
    title: 'Guardians of the Surf Realm',
    emoji: '🦭',
    realmId: 'surf',
    minigameId: 'beach_volleyball',
    minigameTitle: 'Surf Beach Volleyball',
    voicePrompt:
      'Upbeat surfer seal & fearless bandana mouse duo who rally only under sunny skies.',
    strategyTip:
      'Time your [Space] Power Spike right as the ball reaches your paws to send an unstoppable angled shot!',
    quickAsks: ['Volleyball spike tips?', 'Why only daytime matches?', 'Where to next?'],
  },
  squawk: {
    id: 'squawk',
    name: 'Captain Squawk',
    title: 'Guardian of the Sky Realm',
    emoji: '🕊️',
    realmId: 'sky',
    minigameId: 'conch_melody',
    minigameTitle: 'Conch Shell Melody',
    voicePrompt: 'Dramatic pirate-hatted seagull captain who sings Cmaj7 sea shanties on the pier.',
    strategyTip:
      'Count the C-E-G-B pitches from left to right [1-4], and save your free [R] Encore for Round 3!',
    quickAsks: ['Conch melody tips?', 'Spotted any kittens?', 'What about the Crown?'],
  },
  barnacle: {
    id: 'barnacle',
    name: 'Barnacle',
    title: 'Guardian of the Deep Realm',
    emoji: '🐢',
    realmId: 'deep',
    minigameId: 'connect4',
    minigameTitle: '3D Sand Connect-4',
    voicePrompt: 'Calm, ancient sea turtle sage who ponders tide pools and four-in-a-row strategy.',
    strategyTip:
      'Control the center column early and never drop a medallion below a square that hands me a win!',
    quickAsks: ['Connect-4 strategy?', 'Where are the kittens?', 'Tell me about the 5 Runes!'],
  },
};
