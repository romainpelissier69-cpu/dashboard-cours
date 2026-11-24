import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { copyText } from '../../lib/clipboard';
import { todayLocal } from '../../lib/dates';
import { pickData, useAppStore } from '../../store/useAppStore';
import { buildChatContext } from './chatContext';

export function ChatContextCard() {
  const data = useAppStore(useShallow(pickData));
  const context = buildChatContext(data, todayLocal());
  const [copied, setCopied] = useState<string | null>(null);

  async function handleCopy() {
    if (await copyText(context)) setCopied(context);
  }

  return (
    <Card aria-labelledby="chat-context-title">
      <h2 id="chat-context-title" className="text-heading text-brand">
        Contexte pour Claude
      </h2>
      <p className="mt-1 text-sm text-muted">
        Colle ce texte dans le chat avant de demander des fiches : Claude réutilisera les bons identifiants (matières, fiches,
        échéances).
      </p>
      <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-control bg-surface-sunken p-3 text-xs" tabIndex={0}>
        {context}
      </pre>
      <Button variant="secondary" className="mt-3" onClick={handleCopy}>
        {copied === context ? (
          <>
            <Check size={16} aria-hidden="true" /> Copié !
          </>
        ) : (
          <>
            <Copy size={16} aria-hidden="true" /> Copier le contexte
          </>
        )}
      </Button>
    </Card>
  );
}
