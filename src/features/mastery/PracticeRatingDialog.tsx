import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../ui/Button';
import { DialogFrame } from '../../ui/DialogFrame';
import { useDismiss } from '../../ui/useDismiss';
import { useAppStore } from '../../store/useAppStore';
import { PracticeRatingFields } from './PracticeRatingFields';
import { announceRating } from './practiceActions';
import { kindOfSubject, withRating } from './mastery';
import { useRatingPrompt } from './ratingPrompt';

function RatingDialog({ sessionId, onClose }: { sessionId: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose);
  const session = useAppStore((s) => s.studySessions.find((x) => x.id === sessionId));
  const kind = useAppStore((s) => kindOfSubject(session?.subjectId ?? '', s.subjects));
  const upsert = useAppStore((s) => s.upsertStudySession);
  const [level, setLevel] = useState(session?.level);
  const [note, setNote] = useState(session?.note ?? '');
  if (!session) return null;

  function save() {
    if (!session || (level === undefined && !note.trim())) return onClose();
    const rated = withRating(session, { level, note });
    upsert(rated);
    announceRating(rated);
    onClose();
  }

  return createPortal(
    <DialogFrame ref={ref} labelledBy="rating-title" describedBy="rating-hint">
      <h2 id="rating-title" className="text-heading text-brand">
        Noter cet entraînement
      </h2>
      <p id="rating-hint" className="mb-4 mt-1 text-sm text-muted">
        Quel niveau as-tu atteint ? Tu peux aussi noter la forme et le contenu. Le chapitre ne change pas tout seul.
      </p>
      <PracticeRatingFields kind={kind} level={level} note={note} onLevel={setLevel} onNote={setNote} idPrefix="rating" />
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" className="min-h-[44px]" onClick={onClose}>
          Plus tard
        </Button>
        <Button className="min-h-[44px]" disabled={level === undefined && !note.trim()} onClick={save}>
          Enregistrer
        </Button>
      </div>
    </DialogFrame>,
    document.body,
  );
}

/** Mounted once in the shell: opens after a practice exam of a literary subject has been timed. */
export function PracticeRatingHost() {
  const sessionId = useRatingPrompt((s) => s.sessionId);
  const close = useRatingPrompt((s) => s.close);
  return sessionId ? <RatingDialog key={sessionId} sessionId={sessionId} onClose={close} /> : null;
}
