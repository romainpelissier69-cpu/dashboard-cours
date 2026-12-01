// « Noter cet entraînement »: asked right after a practice exam of a literary subject is saved by the timer.
// Global (not in the timer controls) because the timer bar disappears as soon as the timer is stopped.
import { create } from 'zustand';

type RatingPromptState = { sessionId: string | null; ask: (sessionId: string) => void; close: () => void };

export const useRatingPrompt = create<RatingPromptState>((set) => ({
  sessionId: null,
  ask: (sessionId) => set({ sessionId }),
  close: () => set({ sessionId: null }),
}));
