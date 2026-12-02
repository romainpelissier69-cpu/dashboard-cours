// Paramètres → « Claude connecté » (P2-M24): whether Claude can reach the account, the last changes it wrote, and
// « Déconnecter Claude » (revokes the access in Supabase Auth). Loaded on demand.
import { useCallback, useEffect, useState } from 'react';
import { Bot, RefreshCw, Unplug } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { formatDateTime } from '../account/cloudSync';
import { loadCloudBackend, type ClaudeChange, type ClaudeGrant, type CloudBackend, type CloudUser } from '../account/cloudBackend';
import { CHANGES_SHOWN, formatGrantDate } from './claudeConnection';

type View =
  | { phase: 'loading' }
  | { phase: 'hidden' }
  | { phase: 'signed-out' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; backend: CloudBackend; grants: ClaudeGrant[]; changes: ClaudeChange[] | null };

export function ClaudeConnectionSection() {
  const [view, setView] = useState<View>({ phase: 'loading' });
  const [user, setUser] = useState<CloudUser | null | undefined>(undefined);
  const [backend, setBackend] = useState<CloudBackend | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadCloudBackend()
      .then(async (loaded) => {
        if (!active) return;
        if (!loaded?.claude) return setView({ phase: 'hidden' });
        setBackend(loaded);
        setUser(await loaded.getUser());
      })
      .catch(() => active && setView({ phase: 'error', message: 'Impossible de joindre le serveur (pas de réseau ?).' }));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => (backend ? backend.onUserChange((next) => setUser((previous) => (previous?.id === next?.id ? previous : next))) : undefined), [backend]);

  const refresh = useCallback(async () => {
    if (!backend?.claude) return;
    if (!user) return setView({ phase: 'signed-out' });
    setView({ phase: 'loading' });
    const [grants, changes] = await Promise.all([backend.claude.grants(), backend.claude.changes(CHANGES_SHOWN)]);
    if (!grants.ok) return setView({ phase: 'error', message: grants.error.message });
    setView({ phase: 'ready', backend, grants: grants.value, changes: changes.ok ? changes.value : null });
  }, [backend, user]);

  useEffect(() => {
    if (user !== undefined) void refresh();
  }, [user, refresh]);

  async function disconnect() {
    if (view.phase !== 'ready' || !view.backend.claude) return;
    setConfirming(false);
    setBusy(true);
    let failed: string | null = null;
    for (const grant of view.grants) {
      const result = await view.backend.claude.revoke(grant.clientId);
      if (!result.ok) failed = result.error.message;
    }
    setBusy(false);
    setNotice(failed ? `Déconnexion incomplète : ${failed}` : 'Claude est déconnecté : son accès ne marche plus. Pour le reconnecter, refais « Se connecter » dans Claude.');
    await refresh();
  }

  if (view.phase === 'hidden') return null;

  return (
    <Card aria-labelledby="claude-title">
      <h2 id="claude-title" className="flex items-center gap-2 text-heading text-brand">
        <Bot size={20} aria-hidden="true" /> Claude connecté
      </h2>
      {view.phase === 'loading' && <p className="mt-1 text-sm text-muted">Chargement…</p>}
      {view.phase === 'signed-out' && (
        <p className="mt-1 text-sm text-muted">Connecte-toi d’abord à ton compte en ligne (carte « Compte en ligne ») pour voir si Claude a accès à tes cours.</p>
      )}
      {view.phase === 'error' && (
        <>
          <p className="mt-1 text-sm text-muted">État de la connexion de Claude indisponible : {view.message}</p>
          <Button variant="secondary" className="mt-3" onClick={() => void refresh()}>
            <RefreshCw size={16} aria-hidden="true" /> Réessayer
          </Button>
        </>
      )}
      {view.phase === 'ready' && (
        <>
          {view.grants.length === 0 ? (
            <p className="mt-1 text-sm text-muted">
              Claude n’est pas connecté. Pour qu’il lise et modifie tes cours sans copier-coller, ajoute le connecteur dans Claude (guide 23 :
              Paramètres → Connecteurs de Claude).
            </p>
          ) : (
            <>
              <p className="mt-1 text-sm">
                <strong>Connecté</strong> : Claude peut lire et modifier tes cours et voir les photos de tes copies quand tu le lui demandes. Il ne
                peut rien supprimer.
              </p>
              <ul className="mt-2 text-sm text-muted">
                {view.grants.map((grant) => (
                  <li key={grant.clientId}>
                    {grant.clientName}, autorisé {formatGrantDate(grant.grantedAt)}
                  </li>
                ))}
              </ul>
            </>
          )}
          <h3 className="mt-4 text-sm font-semibold">Dernières modifications de Claude</h3>
          {view.changes === null && <p className="mt-1 text-sm text-muted">Journal indisponible (script 003 pas encore installé sur le serveur ?).</p>}
          {view.changes?.length === 0 && <p className="mt-1 text-sm text-muted">Aucune pour l’instant.</p>}
          {view.changes && view.changes.length > 0 && (
            <ul className="mt-2 space-y-2 text-sm">
              {view.changes.map((change, index) => (
                <li key={`${change.createdAt}-${index}`} className="rounded-control bg-surface-sunken px-3 py-2">
                  <span className="block text-xs text-muted">{formatDateTime(change.createdAt)}</span>
                  {change.summary}
                  {change.note && <span className="block text-xs text-muted">« {change.note} »</span>}
                </li>
              ))}
            </ul>
          )}
          {view.grants.length > 0 && (
            <Button variant="danger" className="mt-4" disabled={busy} onClick={() => setConfirming(true)}>
              <Unplug size={16} aria-hidden="true" /> {busy ? 'Déconnexion…' : 'Déconnecter Claude'}
            </Button>
          )}
        </>
      )}
      {notice && (
        <p className="mt-3 rounded-control bg-surface-sunken p-3 text-sm" role="status">
          {notice}
        </p>
      )}
      {confirming && (
        <ConfirmDialog
          title="Déconnecter Claude ?"
          message="Claude ne pourra plus lire ni modifier tes cours. Tes données et ses modifications passées restent. Tu pourras le reconnecter depuis Claude."
          confirmLabel="Déconnecter"
          onConfirm={() => void disconnect()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </Card>
  );
}
