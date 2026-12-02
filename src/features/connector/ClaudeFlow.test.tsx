// Consent page and « Claude connecté » card (P2-M24), with a fake online service: sign-in when needed, the request
// read in plain French, allow or refuse (back to Claude), a warning when the answer would not go back to Claude,
// the journal of Claude's changes and « Déconnecter Claude » (every grant revoked).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router';
import { cloudError, setCloudBackendLoader, type ClaudeAccess, type CloudBackend, type CloudUser } from '../account/cloudBackend';
import { ClaudeConsentPage } from './ClaudeConsentPage';
import { ClaudeConnectionSection } from './ClaudeConnectionSection';
import { consentRedirect, describeRedirect, formatGrantDate } from './claudeConnection';

const romain: CloudUser = { id: 'u-1', email: 'romain@example.test' };
const ask = { answered: false as const, clientName: 'Claude', redirectUri: 'https://claude.ai/api/mcp/auth_callback', scopes: ['email'], email: romain.email };

function fakeBackend(user: CloudUser | null, claude: Partial<ClaudeAccess> = {}): CloudBackend & { claude: ClaudeAccess } {
  let current = user;
  return {
    getUser: async () => current,
    onUserChange: () => () => undefined,
    sendCode: async () => ({ ok: true, value: undefined }),
    verifyCode: async () => {
      current = romain;
      return { ok: true, value: romain };
    },
    signOut: async () => undefined,
    fetchDocument: async () => ({ ok: true, value: null }),
    fetchRevision: async () => ({ ok: true, value: null }),
    fetchVersion: async () => ({ ok: true, value: null }),
    saveDocument: async () => ({ ok: false, error: cloudError('unknown') }),
    claude: {
      consentRequest: vi.fn(async () => ({ ok: true as const, value: ask })),
      answerConsent: vi.fn(async (_id: string, approve: boolean) => ({ ok: true as const, value: `https://claude.ai/api/mcp/auth_callback?${approve ? 'code=abc' : 'error=access_denied'}` })),
      grants: vi.fn(async () => ({ ok: true as const, value: [] })),
      revoke: vi.fn(async () => ({ ok: true as const, value: undefined })),
      changes: vi.fn(async () => ({ ok: true as const, value: [] })),
      ...claude,
    },
  };
}

function openConsent(backend: CloudBackend, search = '?authorization_id=auth-1') {
  setCloudBackendLoader(async () => backend);
  render(
    <MemoryRouter initialEntries={[`/connexion-claude${search}`]}>
      <Routes>
        <Route path="/connexion-claude" element={<ClaudeConsentPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const assign = vi.fn();

describe('Claude connector: consent page', () => {
  beforeEach(() => {
    assign.mockReset();
    vi.stubGlobal('location', { ...window.location, assign });
  });

  afterEach(() => {
    cleanup();
    setCloudBackendLoader();
    vi.unstubAllGlobals();
  });

  it('shows what Claude asks in plain words, then goes back to Claude with the answer', async () => {
    const backend = fakeBackend(romain);
    openConsent(backend);
    expect(await screen.findByText(/demande à accéder au compte/)).toHaveTextContent('Claude demande à accéder au compte romain@example.test pour :');
    expect(screen.getByText(/lire et modifier tes cours/)).toBeInTheDocument();
    expect(screen.getByText(/voir les photos et PDF de tes copies/)).toBeInTheDocument();
    expect(screen.getByText(/Claude ne peut rien supprimer/)).toBeInTheDocument();
    expect(screen.queryByText(/ne revient pas vers Claude/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Autoriser' }));
    expect(await screen.findByText('Accès autorisé')).toBeInTheDocument();
    expect(backend.claude.answerConsent).toHaveBeenCalledWith('auth-1', true);
    expect(assign).toHaveBeenCalledWith('https://claude.ai/api/mcp/auth_callback?code=abc');
  });

  it('refuses when asked, and warns when the answer would go elsewhere than Claude', async () => {
    const backend = fakeBackend(romain, { consentRequest: vi.fn(async () => ({ ok: true as const, value: { ...ask, clientName: 'Autre appli', redirectUri: 'https://pirate.example/cb' } })) });
    openConsent(backend);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cette demande ne revient pas vers Claude');
    expect(screen.getByText('Réponse envoyée à : pirate.example')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refuser' }));
    expect(await screen.findByText('Accès refusé')).toBeInTheDocument();
    expect(backend.claude.answerConsent).toHaveBeenCalledWith('auth-1', false);
  });

  it('asks to sign in first (code by e-mail), then shows the request', async () => {
    openConsent(fakeBackend(null));
    expect(await screen.findByText(/Claude demande l’accès à tes cours. Connecte-toi d’abord/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: romain.email } });
    fireEvent.click(screen.getByRole('button', { name: /Recevoir un code/ }));
    fireEvent.change(await screen.findByLabelText('Code reçu par e-mail'), { target: { value: '12345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByRole('button', { name: 'Autoriser' })).toBeInTheDocument();
  });

  it('goes straight back when the access was already allowed, and explains an expired or missing request', async () => {
    openConsent(fakeBackend(romain, { consentRequest: vi.fn(async () => ({ ok: true as const, value: { answered: true as const, redirectUrl: 'https://claude.ai/cb?code=x' } })) }));
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('https://claude.ai/cb?code=x'));
    cleanup();
    openConsent(fakeBackend(romain, { consentRequest: vi.fn(async () => ({ ok: false as const, error: cloudError('unknown', 'authorization not found') })) }));
    expect(await screen.findByRole('alert')).toHaveTextContent('La demande de Claude a expiré ou n’est plus valable');
    cleanup();
    openConsent(fakeBackend(romain), '');
    expect(await screen.findByRole('alert')).toHaveTextContent('Cette page s’ouvre depuis Claude');
  });
});

describe('Paramètres → Claude connecté', () => {
  afterEach(() => {
    cleanup();
    setCloudBackendLoader();
  });

  function openCard(backend: CloudBackend) {
    setCloudBackendLoader(async () => backend);
    render(<ClaudeConnectionSection />);
  }

  it('says Claude is not connected, and asks to sign in first when signed out', async () => {
    openCard(fakeBackend(romain));
    expect(await screen.findByText(/Claude n’est pas connecté/)).toBeInTheDocument();
    expect(screen.getByText('Aucune pour l’instant.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Déconnecter Claude/ })).not.toBeInTheDocument();
    cleanup();
    openCard(fakeBackend(null));
    expect(await screen.findByText(/Connecte-toi d’abord à ton compte en ligne/)).toBeInTheDocument();
  });

  it('shows the connection and the last changes of Claude, and disconnects it after a confirmation', async () => {
    let grants = [{ clientId: 'c-1', clientName: 'Claude', grantedAt: '2026-12-02T13:05:00Z' }];
    const backend = fakeBackend(romain, {
      grants: vi.fn(async () => ({ ok: true as const, value: grants })),
      revoke: vi.fn(async () => {
        grants = [];
        return { ok: true as const, value: undefined };
      }),
      changes: vi.fn(async () => ({ ok: true as const, value: [{ createdAt: '2026-12-02 18:30', summary: '1 fiche mise à jour', note: 'Phrase ajoutée' }] })),
    });
    openCard(backend);
    expect(await screen.findByText('Claude, autorisé le 02/12/2026 à 14:05')).toBeInTheDocument();
    expect(screen.getByText('1 fiche mise à jour')).toBeInTheDocument();
    expect(screen.getByText('le 02/12/2026 à 18:30')).toBeInTheDocument();
    expect(screen.getByText('« Phrase ajoutée »')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Déconnecter Claude/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Déconnecter' }));
    expect(await screen.findByText(/Claude est déconnecté : son accès ne marche plus/)).toBeInTheDocument();
    expect(backend.claude.revoke).toHaveBeenCalledWith('c-1');
    expect(await screen.findByText(/Claude n’est pas connecté/)).toBeInTheDocument();
  });

  it('stays out of the way when the site has no online service', async () => {
    setCloudBackendLoader(async () => null);
    const { container } = render(<ClaudeConnectionSection />);
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});

describe('claudeConnection helpers', () => {
  it('turns the visit sent by Supabase Auth into the consent route, and nothing else', () => {
    expect(consentRedirect({ pathname: '/', search: '?authorization_id=ubsb3sggzf' })).toBe('/#/connexion-claude?authorization_id=ubsb3sggzf');
    expect(consentRedirect({ pathname: '/', search: '?code=abc' })).toBeNull();
    expect(consentRedirect({ pathname: '/', search: '?authorization_id=<script>' })).toBeNull();
  });

  it('recognizes Claude’s own return address only', () => {
    expect(describeRedirect('https://claude.ai/api/mcp/auth_callback')).toEqual({ host: 'claude.ai', isClaude: true });
    expect(describeRedirect('https://claude.com/x')).toEqual({ host: 'claude.com', isClaude: true });
    expect(describeRedirect('https://claude.ai.pirate.example/cb').isClaude).toBe(false);
    expect(describeRedirect('http://claude.ai/cb').isClaude).toBe(false);
    expect(describeRedirect('nonsense')).toEqual({ host: 'nonsense', isClaude: false });
  });

  it('writes the date of a grant in Paris time', () => {
    expect(formatGrantDate('2026-07-01T10:00:00Z')).toBe('le 01/07/2026 à 12:00');
    expect(formatGrantDate('?')).toBe('');
  });
});
