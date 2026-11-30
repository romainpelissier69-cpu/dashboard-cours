import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { formatShortDate, todayLocal } from '../../lib/dates';
import type { ManualBlock } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { ManualBlockForm } from './ManualBlockForm';
import { sortManualBlocks } from './schedule';

export function ManualBlocksSection() {
  const blocks = useAppStore((s) => s.manualBlocks);
  const upsertManualBlock = useAppStore((s) => s.upsertManualBlock);
  const deleteManualBlock = useAppStore((s) => s.deleteManualBlock);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const today = todayLocal();
  const upcoming = sortManualBlocks(blocks.filter((b) => b.date >= today));
  const pastCount = blocks.length - upcoming.length;

  function handleDelete(block: ManualBlock) {
    if (window.confirm(`Supprimer « ${block.label} » du ${formatShortDate(block.date)} ?`)) deleteManualBlock(block.id);
  }

  return (
    <Card aria-labelledby="manual-blocks-title">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 id="manual-blocks-title" className="text-heading text-brand">
            Indisponibilités ponctuelles
          </h2>
          <p className="text-xs text-muted">Un rendez-vous, une sortie : ils s’affichent dans l’Agenda.</p>
        </div>
        {!creating && (
          <Button variant="secondary" onClick={() => setCreating(true)}>
            <Plus size={16} aria-hidden="true" /> Ajouter
          </Button>
        )}
      </div>

      {creating && (
        <div className="mb-4 rounded-control border border-border p-3">
          <ManualBlockForm
            onSubmit={(block) => {
              upsertManualBlock(block);
              setCreating(false);
            }}
            onCancel={() => setCreating(false)}
          />
        </div>
      )}

      {upcoming.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">Aucune indisponibilité à venir.</p>
      ) : (
        <ul className="divide-y divide-border rounded-control border border-border">
          {upcoming.map((block) =>
            editingId === block.id ? (
              <li key={block.id} className="p-3">
                <ManualBlockForm
                  initial={block}
                  onSubmit={(updated) => {
                    upsertManualBlock(updated);
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                />
              </li>
            ) : (
              <li key={block.id} className="flex items-center gap-2 px-2 py-1.5 text-sm">
                <span className="w-36 shrink-0 tabular-nums text-muted">
                  {formatShortDate(block.date)} · {block.start}–{block.end}
                </span>
                <span className="min-w-0 flex-1 truncate">{block.label}</span>
                <Button variant="ghost" className="px-2 py-1" onClick={() => setEditingId(block.id)} aria-label={`Modifier ${block.label}`}>
                  <Pencil size={14} aria-hidden="true" />
                </Button>
                <Button variant="ghost" className="px-2 py-1" onClick={() => handleDelete(block)} aria-label={`Supprimer ${block.label}`}>
                  <Trash2 size={14} aria-hidden="true" />
                </Button>
              </li>
            ),
          )}
        </ul>
      )}
      {pastCount > 0 && (
        <p className="mt-2 text-xs text-muted">
          {pastCount} indisponibilité{pastCount > 1 ? 's' : ''} passée{pastCount > 1 ? 's' : ''} masquée{pastCount > 1 ? 's' : ''}.
        </p>
      )}
    </Card>
  );
}
