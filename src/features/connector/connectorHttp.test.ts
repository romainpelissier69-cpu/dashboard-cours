// @vitest-environment node
// The HTTP side of the connector (P2-M24): discovery for Claude, refusal without a valid token, refusal for a
// token that is not an OAuth client's or an account outside the allow list, MCP messages, and the requests made
// to Supabase with the user's own token. Supabase is a fake `fetch` here; the rules are tested on PGlite elsewhere.
import { describe, expect, it, vi } from 'vitest';
import { createRestStore, handleConnectorRequest, jwtClaims, readConnectorEnv, type ConnectorEnv } from './connectorHttp';
import { handleMessage, PROTOCOL_VERSIONS } from './mcp';
import { StoreError, type ConnectorStore } from './connectorTools';
import { makeData, makeFiche, makeSubject } from '../../test/fixtures';
import { SCHEMA_VERSION } from '../../store/migrations';

const ROMAIN = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const env: ConnectorEnv = { supabaseUrl: 'https://ref.supabase.co', anonKey: 'anon-key', allowedUserIds: [ROMAIN] };
const FN = 'https://ref.supabase.co/functions/v1/claude-connector';

function jwt(claims: Record<string, unknown>): string {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'ES256' })}.${part(claims)}.signature`;
}

const claudeToken = (sub = ROMAIN) => jwt({ sub, role: 'authenticated', client_id: 'claude-client' });

/** Supabase Auth: a token is valid when it is in `valid` (its user is the `sub` claim). */
function fakeAuth(valid: string[]) {
  return vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const token = new Headers(init?.headers).get('authorization')?.replace('Bearer ', '') ?? '';
    if (String(url) === 'https://ref.supabase.co/auth/v1/user' && valid.includes(token)) {
      return new Response(JSON.stringify({ id: jwtClaims(token).sub }), { status: 200 });
    }
    return new Response(JSON.stringify({ code: 403, error_code: 'session_not_found' }), { status: 403 });
  }) as unknown as typeof fetch;
}

const doc = { schemaVersion: SCHEMA_VERSION, revision: 4, updatedAt: '2026-12-02 18:00', data: makeData({ subjects: [makeSubject()], fiches: [makeFiche()] }) };
const memoryStore = (): ConnectorStore => ({
  readDocument: async () => doc,
  saveDocument: async () => ({ revision: 5 }),
  logChange: async () => undefined,
  readFile: async () => null,
});

function post(body: unknown, token?: string, path = '') {
  return new Request(`http://localhost/claude-connector${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const call = (request: Request, fetcher: typeof fetch) => handleConnectorRequest(request, env, { fetcher, store: memoryStore, now: () => new Date('2026-12-02T18:00:00Z') });

describe('connector over HTTP (P2-M24)', () => {
  it('reads its settings from the environment of the function, allow list included', () => {
    const values: Record<string, string> = { SUPABASE_URL: 'https://ref.supabase.co/', SUPABASE_ANON_KEY: 'k', CONNECTOR_ALLOWED_USER_IDS: ` ${ROMAIN.toUpperCase()}, ${OTHER}\n` };
    expect(readConnectorEnv((name) => values[name])).toEqual({ supabaseUrl: 'https://ref.supabase.co', anonKey: 'k', allowedUserIds: [ROMAIN, OTHER] });
    expect(readConnectorEnv(() => undefined)).toBeNull();
    expect(readConnectorEnv((name) => ({ ...values, CONNECTOR_ALLOWED_USER_IDS: '' })[name])!.allowedUserIds).toEqual([]);
  });

  it('publishes its protected resource metadata, naming Supabase Auth as authorization server', async () => {
    const response = await call(new Request('http://localhost/claude-connector/.well-known/oauth-protected-resource'), fakeAuth([]));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      resource: FN,
      authorization_servers: ['https://ref.supabase.co/auth/v1'],
      bearer_methods_supported: ['header'],
      scopes_supported: ['email'],
      resource_name: 'Dashboard Cours',
    });
  });

  it('answers 401 with the way to sign in when there is no token, or an invalid, expired or revoked one', async () => {
    const none = await call(post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }), fakeAuth([]));
    expect(none.status).toBe(401);
    expect(none.headers.get('www-authenticate')).toBe(`Bearer resource_metadata="${FN}/.well-known/oauth-protected-resource"`);
    const revoked = await call(post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, claudeToken()), fakeAuth([]));
    expect(revoked.status).toBe(401);
    expect(revoked.headers.get('www-authenticate')).toContain('error="invalid_token"');
    // GET without a token also leads to the sign-in (Claude probes the address that way).
    expect((await call(new Request('http://localhost/claude-connector'), fakeAuth([]))).status).toBe(401);
  });

  it('refuses a session token of the app and any account outside the allow list, with a clear message', async () => {
    const appToken = jwt({ sub: ROMAIN, role: 'authenticated' });
    const app = await call(post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, appToken), fakeAuth([appToken]));
    expect(app.status).toBe(403);
    expect(JSON.stringify(await app.json())).toContain('seulement depuis Claude');
    const other = claudeToken(OTHER);
    const refused = await call(post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, other), fakeAuth([other]));
    expect(refused.status).toBe(403);
    expect(JSON.stringify(await refused.json())).toContain('n’est pas autorisé');
  });

  it('serves MCP to Romain’s Claude: initialize, tools, notifications, batches', async () => {
    const token = claudeToken();
    const auth = fakeAuth([token]);
    const init = await call(post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude' } } }, token), auth);
    expect(init.status).toBe(200);
    expect(await init.json()).toMatchObject({ jsonrpc: '2.0', id: 1, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'dashboard-cours' } } });
    expect((await call(post({ jsonrpc: '2.0', method: 'notifications/initialized' }, token), auth)).status).toBe(202);
    const batch = await call(post([{ jsonrpc: '2.0', id: 2, method: 'tools/list' }, { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_context', arguments: {} } }], token), auth);
    const [list, context] = (await batch.json()) as { result: { tools?: { name: string }[]; content?: { text: string }[] } }[];
    expect(list!.result.tools).toHaveLength(9);
    expect(context!.result.content![0]!.text).toContain('- fiche-1 : Asie-Pacifique');
    expect((await call(post('{oops', token), auth)).status).toBe(400);
    expect((await call(new Request('http://localhost/claude-connector', { headers: { authorization: `Bearer ${token}` } }), auth)).status).toBe(405);
    expect((await call(post({}, token, '/autre'), auth)).status).toBe(404);
  });

  it('negotiates the protocol version and refuses unknown methods', async () => {
    const store = memoryStore();
    expect(await handleMessage({ jsonrpc: '2.0', id: 'a', method: 'initialize', params: { protocolVersion: '1999-01-01' } }, store)).toMatchObject({ result: { protocolVersion: PROTOCOL_VERSIONS[0] } });
    expect(await handleMessage({ jsonrpc: '2.0', id: 1, method: 'resources/list' }, store)).toEqual({ jsonrpc: '2.0', id: 1, error: { code: -32601, message: 'Method not found: resources/list' } });
    expect(await handleMessage({ jsonrpc: '2.0', id: 1, method: 'ping' }, store)).toEqual({ jsonrpc: '2.0', id: 1, result: {} });
    expect(await handleMessage({ jsonrpc: '2.0', id: 1, result: {} }, store)).toBeNull();
    expect(await handleMessage({ hello: true }, store)).toMatchObject({ error: { code: -32600 } });
  });
});

describe('REST store of the connector (requests made with the user’s token)', () => {
  function recorder(responses: Response[]) {
    const calls: { url: string; init: RequestInit | undefined }[] = [];
    const fetcher = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      return responses.shift() ?? new Response('[]');
    }) as unknown as typeof fetch;
    return { calls, fetcher };
  }

  it('reads the user’s own document with the public key and the user’s token, never a service key', async () => {
    const { calls, fetcher } = recorder([new Response(JSON.stringify([{ schema_version: 13, revision: '7', updated_at: '2026-12-02T17:00:00Z', data: { a: 1 } }]))]);
    const store = createRestStore(env, 'user-token', ROMAIN, fetcher);
    expect(await store.readDocument()).toEqual({ schemaVersion: 13, revision: 7, updatedAt: '2026-12-02 18:00', data: { a: 1 } });
    expect(calls[0]!.url).toBe(`https://ref.supabase.co/rest/v1/app_documents?select=schema_version,revision,updated_at,data&user_id=eq.${ROMAIN}`);
    expect(calls[0]!.init!.headers).toEqual({ apikey: 'anon-key', Authorization: 'Bearer user-token' });
  });

  it('saves through save_document and turns a revision conflict into a conflict', async () => {
    const { calls, fetcher } = recorder([
      new Response(JSON.stringify({ revision: 8, updated_at: 'x' })),
      new Response(JSON.stringify({ code: 'P0001', message: 'revision_conflict' }), { status: 400 }),
      new Response(JSON.stringify({ message: 'JWT expired' }), { status: 401 }),
    ]);
    const store = createRestStore(env, 't', ROMAIN, fetcher);
    expect(await store.saveDocument(7, SCHEMA_VERSION, makeData())).toEqual({ revision: 8 });
    expect(calls[0]!.url).toBe('https://ref.supabase.co/rest/v1/rpc/save_document');
    expect(JSON.parse(String(calls[0]!.init!.body))).toMatchObject({ expected_revision: 7, new_schema_version: SCHEMA_VERSION, new_data: { subjects: [] } });
    await expect(store.saveDocument(7, SCHEMA_VERSION, makeData())).rejects.toEqual(new StoreError('conflict', 'Le compte a changé entre-temps.'));
    await expect(store.saveDocument(7, SCHEMA_VERSION, makeData())).rejects.toMatchObject({ kind: 'signed-out' });
  });

  it('logs a change and reads a file in the user’s own folder of the private bucket', async () => {
    const { calls, fetcher } = recorder([new Response(null, { status: 201 }), new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/jpeg' } }), new Response('{}', { status: 400 })]);
    const store = createRestStore(env, 't', ROMAIN, fetcher);
    await store.logChange({ summary: '1 fiche mise à jour', revisionBefore: 1, revisionAfter: 2 });
    expect(calls[0]!.url).toBe('https://ref.supabase.co/rest/v1/claude_changes');
    expect(JSON.parse(String(calls[0]!.init!.body))).toEqual({ summary: '1 fiche mise à jour', note: null, revision_before: 1, revision_after: 2 });
    expect(await store.readFile('c-1/page 1.jpg')).toEqual({ bytes: new Uint8Array([1, 2]), type: 'image/jpeg' });
    expect(calls[1]!.url).toBe(`https://ref.supabase.co/storage/v1/object/authenticated/copies/${ROMAIN}/c-1/page%201.jpg`);
    expect(await store.readFile('c-1/absent.jpg')).toBeNull();
  });
});
