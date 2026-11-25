import { type SouvenirType } from './souvenirs';
import { type TimeOfDay } from '../threeJSAssets/environment/beachEnvironment';

export const TIME_MODE_NOTICES: Record<TimeOfDay, string> = {
  sunny: '☀️ Sunny Tropical Cove!',
  sunset: '🌅 Golden Sunset Glow!',
  starlight: '🌙 Starlight Bioluminescent Cove!',
};

export const SOUVENIR_DROP_NOTICES: Record<SouvenirType, string> = {
  fish: '🐟 The tide left a fresh fish! Click or press Space to snack!',
  kitten: '🐱 The tide left a souvenir kitten in a shell! Click or press Space!',
  bone: '🦴 The tide left a bone for Buster! Click or press Space!',
};

export const SOUVENIR_COLLECT_NOTICES: Record<SouvenirType, string> = {
  fish: '🐟 Yummy! Taboon enjoyed the fresh snack. Ready for next match!',
  kitten: '🐱 Rescued! An adorable kitten souvenir added to your beach bag!',
  bone: '🦴 Buster wagged his tail and happily snatched the bone!',
};

export const PET_NOTICES: Record<'cat' | 'dog', string> = {
  cat: '😻 Purrrr! Taboon wiggled pink toe beans happily!',
  dog: '🐶 Woof! Buster did a happy hop and wagged his tail!',
};

export const BUDDY_COMBO_NOTICE = '💖 Best Beach Buddies! Taboon & Buster cheered together!';

export const KEY_HINTS_NOTICES = {
  shown: '🔢 Grid number hints [1-9] shown! Press [H] anytime to hide.',
  hidden: '🏖️ Clean sand view restored! Press [H] anytime to show keys [1-9].',
} as const;
