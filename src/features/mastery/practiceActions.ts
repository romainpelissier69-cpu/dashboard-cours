// What happens once a practice exam has been rated: a toast that may offer to move the chapter to that level.
import { showToast } from '../../ui/toast';
import type { StudySession } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { proposedChapterLevel, withLevel } from './mastery';

const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };

/** « Entraînement noté », with « Mettre le chapitre au niveau N » when the rating differs from the chapter (never automatic). */
export function announceRating(session: StudySession, fallbackMessage = 'Entraînement noté'): void {
  const store = useAppStore.getState();
  const chapter = session.chapterId ? store.chapters.find((c) => c.id === session.chapterId) : undefined;
  const proposal = proposedChapterLevel(session, chapter);
  if (chapter && proposal !== undefined) {
    showToast(fallbackMessage, {
      label: `Mettre le chapitre au niveau ${proposal}`,
      run: () => useAppStore.getState().upsertChapter(withLevel(chapter, proposal)),
    });
  } else showToast(fallbackMessage, undoAction);
}
