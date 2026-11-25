import { useState } from 'react';
import { Check, ExternalLink, MessageCircleQuestion } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { copyText } from '../../lib/clipboard';
import { currentTimeLocal, todayLocal } from '../../lib/dates';
import { pickData, useAppStore } from '../../store/useAppStore';
import { buildCoachRequest, COACH_QUESTIONS, type CoachQuestion } from './coach';

/**
 * Asks Claude for advice: copies the context, the revision activity and a ready-made question, to paste
 * in the Claude project. Nothing leaves the device by itself.
 */
export function CoachCard({ className = '' }: { className?: string }) {
  const data = useAppStore(useShallow(pickData));
  const [copied, setCopied] = useState<CoachQuestion | null>(null);
  const [failed, setFailed] = useState(false);

  async function copy(kind: CoachQuestion) {
    const ok = await copyText(buildCoachRequest(kind, data, todayLocal(), currentTimeLocal()));
    setCopied(ok ? kind : null);
    setFailed(!ok);
  }

  return (
    <Card className={className} aria-labelledby="coach-title">
      <h2 id="coach-title" className="flex items-center gap-2 text-heading text-brand">
        <MessageCircleQuestion size={18} className="text-primary" aria-hidden="true" /> Demander conseil à Claude
      </h2>
      <p className="mt-1 text-sm text-muted">
        Copie ton bilan (révisions faites et manquées, chapitres à revoir, prochaines échéances, planning, bilans du soir) avec
        une question, puis colle-le dans ton Projet Claude.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {(Object.keys(COACH_QUESTIONS) as CoachQuestion[]).map((kind) => (
          <Button key={kind} variant={kind === 'ce-soir' ? 'primary' : 'secondary'} onClick={() => copy(kind)}>
            {copied === kind && <Check size={16} aria-hidden="true" />}
            {COACH_QUESTIONS[kind]}
          </Button>
        ))}
      </div>
      <p className="mt-3 min-h-5 text-sm" role="status">
        {copied && (
          <span className="text-success">
            Copié. Colle-le dans une conversation de ton Projet Claude.{' '}
            <a
              href="https://claude.ai"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2"
            >
              Ouvrir Claude <ExternalLink size={13} aria-hidden="true" />
            </a>
          </span>
        )}
        {failed && <span className="text-danger">La copie n’a pas marché : réessaie, ou copie le contexte depuis Importer.</span>}
      </p>
    </Card>
  );
}
