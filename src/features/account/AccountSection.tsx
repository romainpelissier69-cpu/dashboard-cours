import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Link } from 'react-router';
import { AlertTriangle, CheckCircle2, Cloud, CloudDownload, CloudUpload, Download, GitMerge, LogOut, Mail, RefreshCw } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ChoiceDialog } from '../../ui/ChoiceDialog';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { downloadJson } from '../../lib/download';
import { todayLocal } from '../../lib/dates';
import { hasUserData } from '../../store/data';
import { pickData, useAppStore } from '../../store/useAppStore';
import { buildExport, exportFileName } from '../importer/importFormat';
import { describeContent, describeStatus } from './accountView';
import { isEmailLike, loadCloudBackend, normalizeCode, readAuthRedirect, type CloudBackend, type CloudUser } from './cloudBackend';
import {
  canReceive,
  canSend,
  decideSync,
  formatDateTime,
  formatDifference,
  parisDateTime,
  readSyncLink,
  settingsDiffer,
  summarizeDifferences,
  UNSENT_FINGERPRINT,
  writeSyncLink,
} from './cloudSync';
import { describePhase } from './syncStatusText';
import { getSyncEngine, useSyncView } from './autoSync';
import { inspectAccount, receiveRemote, rememberInSync, sendLocal, type AccountSnapshot } from './syncActions';

type Phase = 'loading' | 'unconfigured' | 'unavailable' | 'ready';
type Notice = { tone: 'success' | 'danger'; text: string } | null;
type Dialog = 'send-backup' | 'send-confirm' | 'receive-backup' | null;

const toneClasses = {
  success: 'bg-success-soft text-success',
  info: 'bg-surface-sunken text-text',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
} as const;

function NoticeLine({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return (
    <p className={`mt-3 rounded-control p-3 text-sm ${toneClasses[notice.tone]}`} role={notice.tone === 'danger' ? 'alert' : 'status'}>
      {notice.text}
    </p>
  );
}

/** Paramètres → Compte en ligne (P2-M14): sign-in without password, explicit send and get. */
export function AccountSection() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [backend, setBackend] = useState<CloudBackend | null>(null);
  const [user, setUser] = useState<CloudUser | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const connect = useCallback(() => {
    setPhase('loading');
    let active = true;
    // Back from the link of the e-mail (`?code=…`): the client signs in with it while it loads.
    const redirect = readAuthRedirect(window.location.search);
    const finish = (signedIn: boolean) => {
      if (!redirect.hasCode && !redirect.error) return;
      if (redirect.error) {
        setNotice({ tone: 'danger', text: `Le lien de connexion n’a pas fonctionné (${redirect.error}). Utilise plutôt le code de l’e-mail.` });
      } else if (!signedIn) {
        setNotice({
          tone: 'danger',
          text: 'Le lien de connexion n’a pas fonctionné : il doit être ouvert dans le navigateur où tu as demandé le code. Utilise plutôt le code de l’e-mail.',
        });
      }
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.hash}`);
    };
    loadCloudBackend()
      .then(async (loaded) => {
        if (!active) return;
        if (!loaded) return setPhase('unconfigured');
        const current = await loaded.getUser();
        if (!active) return;
        finish(current !== null);
        setBackend(loaded);
        setUser(current);
        setPhase('ready');
      })
      .catch(() => active && setPhase('unavailable'));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => connect(), [connect]);

  // A message about the previous session (« Déconnecté… ») no longer applies once signed in again.
  const userId = user?.id;
  useEffect(() => {
    if (userId) setNotice(null);
  }, [userId]);

  // The client reports the user again at each token refresh: keep the same object when nothing changed,
  // so the account is not read again for nothing.
  useEffect(
    () =>
      backend
        ? backend.onUserChange((next) => setUser((previous) => (previous?.id === next?.id && previous?.email === next?.email ? previous : next)))
        : undefined,
    [backend],
  );

  return (
    <Card aria-labelledby="account-title">
      <h2 id="account-title" className="flex items-center gap-2 text-heading text-brand">
        <Cloud size={20} aria-hidden="true" /> Compte en ligne
      </h2>
      {phase === 'loading' && <p className="mt-1 text-sm text-muted">Chargement…</p>}
      {phase === 'unconfigured' && (
        <p className="mt-1 text-sm text-muted">
          Le stockage en ligne n’est pas encore activé sur cette version du site. Tes données restent dans ce navigateur : pense à
          exporter des sauvegardes.
        </p>
      )}
      {phase === 'unavailable' && (
        <>
          <p className="mt-1 text-sm text-muted">
            Impossible de charger la connexion (pas de réseau ?). Tes données restent utilisables dans ce navigateur.
          </p>
          <Button variant="secondary" className="mt-3" onClick={connect}>
            <RefreshCw size={16} aria-hidden="true" /> Réessayer
          </Button>
        </>
      )}
      {phase === 'ready' && backend && !user && <SignInForm backend={backend} onSignedIn={setUser} />}
      {phase === 'ready' && backend && user && (
        <SignedIn
          backend={backend}
          user={user}
          onSignedOut={() => {
            setUser(null);
            setNotice({ tone: 'success', text: 'Déconnecté. Les données restent dans ce navigateur.' });
          }}
        />
      )}
      <NoticeLine notice={notice} />
    </Card>
  );
}

/** Sign-in with the code of an e-mail; also used by the consent page of the Claude connector (P2-M24), with its own `intro`. */
export function SignInForm({ backend, onSignedIn, intro }: { backend: CloudBackend; onSignedIn: (user: CloudUser) => void; intro?: string }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function requestCode(event?: FormEvent) {
    event?.preventDefault();
    if (!isEmailLike(email)) return setError('Saisis une adresse e-mail complète.');
    setBusy(true);
    setError(null);
    const result = await backend.sendCode(email);
    setBusy(false);
    if (!result.ok) return setError(result.error.message);
    setStep('code');
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    const normalized = normalizeCode(code);
    if (!normalized) return setError('Le code contient 6 chiffres (ou plus), sans lettre.');
    setBusy(true);
    setError(null);
    const result = await backend.verifyCode(email, normalized);
    setBusy(false);
    if (!result.ok) return setError(result.error.message);
    onSignedIn(result.value);
  }

  if (step === 'email') {
    return (
      <form className="mt-1" onSubmit={requestCode} noValidate>
        <p className="text-sm text-muted">
          {intro ??
            'Connecte-toi pour garder une copie de tes données sur ton compte et les retrouver dans un autre navigateur. Pas de mot de passe : tu reçois un e-mail avec un code.'}
        </p>
        <Field label="Adresse e-mail" htmlFor="account-email" error={error ?? undefined} className="mt-4 max-w-sm">
          <input
            id="account-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            className={inputClass}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Button type="submit" className="mt-3" disabled={busy}>
          <Mail size={16} aria-hidden="true" /> {busy ? 'Envoi…' : 'Recevoir un code'}
        </Button>
      </form>
    );
  }

  return (
    <form className="mt-1" onSubmit={verify} noValidate>
      <p className="text-sm text-muted" role="status">
        E-mail envoyé à <strong className="text-text">{email.trim()}</strong>. Saisis le code reçu (pense aux indésirables), ou ouvre le
        lien de l’e-mail dans ce même navigateur.
      </p>
      <Field label="Code reçu par e-mail" htmlFor="account-code" error={error ?? undefined} className="mt-4 max-w-[14rem]">
        <input
          id="account-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          className={`${inputClass} tracking-widest`}
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
      </Field>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? 'Vérification…' : 'Se connecter'}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => void requestCode()}>
          Renvoyer un code
        </Button>
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => {
            setStep('email');
            setCode('');
            setError(null);
          }}
        >
          Changer d’adresse
        </Button>
      </div>
    </form>
  );
}

function SignedIn({ backend, user, onSignedOut }: { backend: CloudBackend; user: CloudUser; onSignedOut: () => void }) {
  const view = useSyncView();
  const [busy, setBusy] = useState(false);
  // Message of the last explicit exchange: kept when the automatic synchronisation takes over.
  const [notice, setNotice] = useState<Notice>(null);
  // Read at each render: the engine changes the link, and its view changes with it.
  void view;
  const link = readSyncLink(localStorage);
  const linked = link?.userId === user.id;
  const auto = linked && link.auto !== false;

  // Signed in (again): the engine takes up the synchronisation.
  useEffect(() => {
    void getSyncEngine().syncNow('manual');
  }, [user.id]);

  async function signOut() {
    setBusy(true);
    await backend.signOut();
    setBusy(false);
    onSignedOut();
    void getSyncEngine().syncNow('manual');
  }

  return (
    <div className="mt-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          Connecté avec <strong className="break-all text-text">{user.email}</strong>
        </p>
        <Button variant="ghost" onClick={() => void signOut()} disabled={busy}>
          <LogOut size={16} aria-hidden="true" /> Se déconnecter
        </Button>
      </div>
      {linked && <AutoSyncSwitch enabled={auto} />}
      {auto ? <AutoSyncState /> : <ManualExchange backend={backend} user={user} onNotice={setNotice} />}
      <NoticeLine notice={notice} />
    </div>
  );
}

function AutoSyncSwitch({ enabled }: { enabled: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-control bg-surface-sunken p-3 text-sm">
      <input
        type="checkbox"
        role="switch"
        className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
        checked={enabled}
        disabled={busy}
        onChange={(event) => {
          setBusy(true);
          void getSyncEngine()
            .setAuto(event.target.checked)
            .finally(() => setBusy(false));
        }}
      />
      <span>
        <strong>Synchronisation automatique</strong>
        <span className="block text-muted">
          Tes changements partent tout seuls vers ton compte et ceux de tes autres appareils arrivent ici. Sans elle, les échanges se font
          avec les boutons ci-dessous.
        </span>
      </span>
    </label>
  );
}

function AutoSyncState() {
  const view = useSyncView();
  const warning = view.phase !== 'idle' && view.phase !== 'pending' && view.phase !== 'syncing';
  return (
    <div className={`mt-3 rounded-control p-3 text-sm ${warning ? toneClasses.warning : toneClasses.success}`} role="status">
      <p className="flex items-center gap-2 font-bold">
        {warning ? <AlertTriangle size={16} aria-hidden="true" /> : <CheckCircle2 size={16} aria-hidden="true" />}
        {warning ? 'À regarder' : 'Synchronisation active'}
      </p>
      <p className="mt-1">{describePhase(view)}</p>
      {view.lastSyncedAt && <p className="mt-1 opacity-80">Dernière synchronisation {formatDateTime(view.lastSyncedAt)}.</p>}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button variant="secondary" disabled={view.phase === 'syncing'} onClick={() => void getSyncEngine().syncNow('manual')}>
          <RefreshCw size={16} aria-hidden="true" /> Synchroniser maintenant
        </Button>
        {warning && (
          <Link
            to="/synchro"
            className="inline-flex min-h-[40px] items-center justify-center rounded-control bg-surface-raised px-3.5 text-sm font-semibold text-text"
          >
            Voir le détail
          </Link>
        )}
      </div>
    </div>
  );
}

/** Explicit exchanges (P2-M14): to link this browser the first time, or while the automatic synchronisation is off. */
function ManualExchange({ backend, user, onNotice: setNotice }: { backend: CloudBackend; user: CloudUser; onNotice: (notice: Notice) => void }) {
  const local = useAppStore(useShallow(pickData));
  const markExported = useAppStore((s) => s.markExported);
  const [snapshot, setSnapshot] = useState<AccountSnapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  // Bumped after each exchange, so the link stored outside the store is read again.
  const [linkVersion, setLinkVersion] = useState(0);

  const refresh = useCallback(async () => {
    setLoadError(null);
    const result = await inspectAccount(backend);
    if (!result.ok) {
      setLoadError(result.error.message);
      return;
    }
    rememberInSync(user, result.snapshot);
    setLinkVersion((v) => v + 1);
    setSnapshot(result.snapshot);
  }, [backend, user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const link = useMemo(() => {
    void linkVersion;
    return readSyncLink(localStorage);
  }, [linkVersion]);
  const status = snapshot ? decideSync({ userId: user.id, local, remote: snapshot.remote, remoteData: snapshot.remoteData, link }) : null;
  const differences = useMemo(
    () => (status === 'diverged' && snapshot?.remoteData ? summarizeDifferences(local, snapshot.remoteData) : []),
    [status, snapshot, local],
  );
  const view = status ? describeStatus(status, link?.email) : null;

  function downloadBackup() {
    const today = todayLocal();
    markExported(today);
    downloadJson(exportFileName(today), buildExport(pickData(useAppStore.getState()), new Date().toISOString()));
  }

  async function run(action: 'send' | 'receive') {
    if (!snapshot) return;
    setDialog(null);
    setBusy(true);
    setNotice(null);
    const result = action === 'send' ? await sendLocal(backend, user, snapshot) : await receiveRemote(backend, user, snapshot);
    setBusy(false);
    setNotice(result.ok ? { tone: 'success', text: result.message } : { tone: 'danger', text: result.error.message });
    await refresh();
    // Linked now: the automatic synchronisation takes over (it takes its merge base right away).
    if (result.ok) void getSyncEngine().syncNow('manual');
  }

  /** Never linked, data on both sides: links this browser without a base, so nothing is deleted and every difference is presented. */
  async function mergeBoth() {
    if (!snapshot?.remote) return;
    writeSyncLink(localStorage, {
      userId: user.id,
      email: user.email,
      revision: snapshot.remote.revision,
      fingerprint: UNSENT_FINGERPRINT,
      syncedAt: parisDateTime(new Date().toISOString()),
    });
    setLinkVersion((v) => v + 1);
    setBusy(true);
    await getSyncEngine().syncNow('manual');
    setBusy(false);
  }

  function askSend() {
    if (status === 'diverged') return setDialog('send-confirm');
    // Proposed before the first send, unless a backup was made today (conception §5.6).
    if (status === 'first-upload' && local.settings.lastExportAt !== todayLocal()) return setDialog('send-backup');
    void run('send');
  }

  function askReceive() {
    // Nothing to lose here: the copy before sync is still made.
    if (!hasUserData(local) || status === 'remote-ahead') return void run('receive');
    setDialog('receive-backup');
  }

  return (
    <div className="mt-1">
      <div className="flex justify-end">
        <Button variant="ghost" onClick={() => void refresh()} disabled={busy} aria-label="Actualiser l’état du compte">
          <RefreshCw size={16} aria-hidden="true" />
        </Button>
      </div>

      {!snapshot && !loadError && <p className="mt-3 text-sm text-muted">Lecture du compte…</p>}
      {loadError && (
        <p className="mt-3 rounded-control bg-danger-soft p-3 text-sm text-danger" role="alert">
          {loadError}
        </p>
      )}
      {snapshot?.readError && (
        <p className="mt-3 rounded-control bg-danger-soft p-3 text-sm text-danger" role="alert">
          {snapshot.readError}
        </p>
      )}

      {view && status && (
        <div className={`mt-3 rounded-control p-3 text-sm ${toneClasses[view.tone]}`} role="status">
          <p className="flex items-center gap-2 font-bold">
            {view.tone === 'success' ? <CheckCircle2 size={16} aria-hidden="true" /> : <AlertTriangle size={16} aria-hidden="true" />}
            {view.title}
          </p>
          <p className="mt-1">{view.text}</p>
          {differences.length > 0 && (
            <ul className="mt-2 list-disc pl-5">
              {differences.map((diff) => (
                <li key={diff.key}>{formatDifference(diff)}</li>
              ))}
            </ul>
          )}
          {status === 'diverged' && snapshot?.remoteData && differences.length === 0 && settingsDiffer(local, snapshot.remoteData) && (
            <p className="mt-2">Seuls les réglages diffèrent.</p>
          )}
        </div>
      )}

      {snapshot && (
        <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-muted">Ce navigateur</dt>
          <dd>{describeContent(local)}</dd>
          <dt className="text-muted">Ton compte</dt>
          <dd>
            {snapshot.remoteData ? describeContent(snapshot.remoteData) : snapshot.remote ? 'illisible' : 'vide'}
            {snapshot.remote && <span className="text-muted"> — enregistré {formatDateTime(snapshot.remote.updatedAt)}</span>}
          </dd>
          {link?.userId === user.id && (
            <>
              <dt className="text-muted">Dernier échange</dt>
              <dd>{formatDateTime(link.syncedAt)}</dd>
            </>
          )}
        </dl>
      )}

      {status && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {status === 'diverged' && link?.userId !== user.id && snapshot?.remoteData && (
            <Button onClick={() => void mergeBoth()} disabled={busy}>
              <GitMerge size={16} aria-hidden="true" /> Fusionner les deux (recommandé)
            </Button>
          )}
          {canSend(status) && (
            <Button onClick={askSend} disabled={busy} variant={status === 'diverged' ? 'secondary' : 'primary'}>
              <CloudUpload size={16} aria-hidden="true" />
              {status === 'diverged' ? 'Garder les données de ce navigateur' : status === 'local-ahead' ? 'Envoyer mes changements' : 'Envoyer mes données vers mon compte'}
            </Button>
          )}
          {canReceive(status) && snapshot?.remoteData && (
            <Button onClick={askReceive} disabled={busy} variant={status === 'diverged' || status === 'other-account' ? 'secondary' : 'primary'}>
              <CloudDownload size={16} aria-hidden="true" />
              {status === 'diverged' || status === 'other-account' ? 'Prendre les données du compte' : 'Récupérer depuis mon compte'}
            </Button>
          )}
          {status === 'app-outdated' && (
            <Button onClick={() => window.location.reload()}>
              <RefreshCw size={16} aria-hidden="true" /> Recharger la page
            </Button>
          )}
          {hasUserData(local) && (canSend(status) || canReceive(status)) && (
            <Button variant="ghost" onClick={downloadBackup} disabled={busy}>
              <Download size={16} aria-hidden="true" /> Télécharger une sauvegarde
            </Button>
          )}
        </div>
      )}
      {busy && (
        <p className="mt-3 text-sm text-muted" role="status">
          Échange en cours…
        </p>
      )}

      {dialog === 'send-backup' && (
        <ChoiceDialog
          title="Sauvegarder d’abord ?"
          message="Avant le premier envoi, garde une sauvegarde de tes données dans un fichier : c’est ta copie de secours si quelque chose se passe mal."
          choices={[
            {
              label: 'Télécharger la sauvegarde puis envoyer',
              variant: 'primary',
              onSelect: () => {
                downloadBackup();
                void run('send');
              },
            },
            { label: 'Envoyer sans sauvegarde', onSelect: () => void run('send') },
          ]}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'send-confirm' && (
        <ConfirmDialog
          title="Remplacer les données du compte ?"
          message="Ton compte recevra les données de ce navigateur. Sa version actuelle n’est pas perdue : le serveur garde les 5 dernières versions."
          confirmLabel="Envoyer"
          onConfirm={() => void run('send')}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'receive-backup' && (
        <ChoiceDialog
          title="Remplacer les données de ce navigateur ?"
          message="Ce navigateur recevra les données du compte. Une copie de ses données actuelles est gardée dans Paramètres → Stockage ; tu peux aussi télécharger une sauvegarde avant."
          choices={[
            {
              label: 'Télécharger une sauvegarde puis remplacer',
              variant: 'primary',
              onSelect: () => {
                downloadBackup();
                void run('receive');
              },
            },
            { label: 'Remplacer sans sauvegarde', variant: 'danger', onSelect: () => void run('receive') },
          ]}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
}
