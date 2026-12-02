// Consent page of the Claude connector (P2-M24): Supabase Auth sends here the request of an OAuth client (Claude)
// with `authorization_id`; the user signs in if needed (code by e-mail), reads what is asked, and allows or refuses.
// Outside the shell, loaded on demand.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { loadCloudBackend, type CloudBackend, type CloudUser, type ConsentRequest } from '../account/cloudBackend';
import { SignInForm } from '../account/AccountSection';
import { ACCESS_LIMITS, ACCESS_LINES, AUTHORIZATION_PARAM, describeRedirect } from './claudeConnection';

type State =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'sign-in'; backend: CloudBackend }
  | { phase: 'ask'; backend: CloudBackend; user: CloudUser; request: Extract<ConsentRequest, { answered: false }> }
  | { phase: 'leaving'; approved: boolean };

const MISSING = 'Cette page s’ouvre depuis Claude, quand tu connectes le Dashboard Cours (Paramètres → Connecteurs). La demande est absente ou incomplète.';

export function ClaudeConsentPage() {
  const [params] = useSearchParams();
  const authorizationId = params.get(AUTHORIZATION_PARAM) ?? '';
  const [state, setState] = useState<State>({ phase: 'loading' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!authorizationId) return setState({ phase: 'error', message: MISSING });
    let active = true;
    (async () => {
      const backend = await loadCloudBackend().catch(() => undefined);
      if (!active) return;
      if (backend === undefined) return setState({ phase: 'error', message: 'Impossible de joindre le serveur (pas de réseau ?). Réessaie dans un instant.' });
      if (!backend?.claude) return setState({ phase: 'error', message: 'Le compte en ligne n’est pas activé sur cette version du site.' });
      const user = await backend.getUser();
      if (!active) return;
      if (!user) return setState({ phase: 'sign-in', backend });
      const request = await backend.claude.consentRequest(authorizationId);
      if (!active) return;
      if (!request.ok) {
        return setState({
          phase: 'error',
          message: `La demande de Claude a expiré ou n’est plus valable (${request.error.message}). Recommence depuis Claude : « Se connecter » sur le connecteur.`,
        });
      }
      if (request.value.answered) {
        // Already allowed earlier: straight back to Claude.
        setState({ phase: 'leaving', approved: true });
        window.location.assign(request.value.redirectUrl);
        return;
      }
      setState({ phase: 'ask', backend, user, request: request.value });
    })();
    return () => {
      active = false;
    };
  }, [authorizationId, attempt]);

  async function answer(approve: boolean) {
    if (state.phase !== 'ask' || !state.backend.claude) return;
    setBusy(true);
    setError(null);
    const result = await state.backend.claude.answerConsent(authorizationId, approve);
    setBusy(false);
    if (!result.ok) return setError(`${result.error.message} Recommence depuis Claude si cela continue.`);
    setState({ phase: 'leaving', approved: approve });
    window.location.assign(result.value);
  }

  return (
    <div className="min-h-screen bg-background px-4 pb-10 pt-[max(2.5rem,env(safe-area-inset-top))]">
      <main className="mx-auto max-w-md">
        <p className="mb-4 flex items-center gap-2 text-sm font-semibold text-muted">
          <ShieldCheck size={18} aria-hidden="true" /> Dashboard Cours · connexion de Claude
        </p>
        <Card aria-labelledby="consent-title">
          <h1 id="consent-title" className="text-heading text-brand">
            {state.phase === 'leaving' ? (state.approved ? 'Accès autorisé' : 'Accès refusé') : 'Autoriser Claude ?'}
          </h1>
          {state.phase === 'loading' && <p className="mt-2 text-sm text-muted">Chargement…</p>}
          {state.phase === 'error' && (
            <>
              <p className="mt-2 rounded-control bg-danger-soft p-3 text-sm text-danger" role="alert">
                {state.message}
              </p>
              {authorizationId && (
                <Button variant="secondary" className="mt-3" onClick={() => setAttempt((n) => n + 1)}>
                  Réessayer
                </Button>
              )}
            </>
          )}
          {state.phase === 'sign-in' && (
            <SignInForm
              backend={state.backend}
              intro="Claude demande l’accès à tes cours. Connecte-toi d’abord à ton compte Dashboard Cours : tu reçois un e-mail avec un code (pas de mot de passe)."
              onSignedIn={() => setAttempt((n) => n + 1)}
            />
          )}
          {state.phase === 'ask' && <Ask state={state} busy={busy} error={error} onAnswer={(approve) => void answer(approve)} />}
          {state.phase === 'leaving' && (
            <p className="mt-2 flex items-center gap-2 text-sm text-muted" role="status">
              <CheckCircle2 size={16} aria-hidden="true" /> Retour vers Claude…
            </p>
          )}
        </Card>
      </main>
    </div>
  );
}

function Ask({ state, busy, error, onAnswer }: { state: Extract<State, { phase: 'ask' }>; busy: boolean; error: string | null; onAnswer: (approve: boolean) => void }) {
  const { request, user } = state;
  const redirect = describeRedirect(request.redirectUri);
  return (
    <>
      <p className="mt-2 text-sm">
        <strong>{request.clientName}</strong> demande à accéder au compte <strong>{request.email || user.email}</strong> pour :
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        {ACCESS_LINES.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">{ACCESS_LIMITS}</p>
      <p className="mt-3 text-xs text-muted">Réponse envoyée à : {redirect.host}</p>
      {!redirect.isClaude && (
        <p className="mt-3 flex gap-2 rounded-control bg-warning-soft p-3 text-sm text-warning" role="alert">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          Cette demande ne revient pas vers Claude (claude.ai). Refuse-la si tu ne l’as pas lancée toi-même.
        </p>
      )}
      {error && (
        <p className="mt-3 rounded-control bg-danger-soft p-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={busy} onClick={() => onAnswer(false)}>
          Refuser
        </Button>
        <Button disabled={busy} onClick={() => onAnswer(true)}>
          {busy ? 'Un instant…' : 'Autoriser'}
        </Button>
      </div>
    </>
  );
}
