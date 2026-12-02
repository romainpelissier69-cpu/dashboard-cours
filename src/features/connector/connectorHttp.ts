// The HTTP side of the Claude connector (P2-M24), run by the Supabase Edge Function `claude-connector`.
// - Discovery: `<function>/.well-known/oauth-protected-resource` (RFC 9728) names Supabase Auth as the
//   authorization server (its OAuth 2.1 server, with dynamic client registration); a request without a valid
//   token gets 401 and a `WWW-Authenticate` header pointing there, so Claude finds how to sign in alone.
// - Every call is checked with Supabase Auth (`/auth/v1/user`: a revoked or expired session is refused), must
//   come from an OAuth client (claim `client_id`) and from an account of the allow list (a secret of the
//   function, never in the repository); then it runs with the user's own token, so the rules of the database
//   (scripts 001, 002, 003) apply. No service key is ever used.
// Plain `fetch` only (no dependency): the same code runs in Deno (Edge Function) and in the tests (Node).
import { handleMessage, rpcError, RPC_ERRORS, type JsonRpcResponse } from './mcp';
import { StoreError, type ChangeEntry, type ConnectorStore } from './connectorTools';
import { toCloudData, parisDateTime, type RemoteDocument } from '../account/cloudSync';
import type { AppData } from '../../store/data';

export const FUNCTION_NAME = 'claude-connector';
/** Secret of the function: the account ids allowed to use the connector, separated by commas. */
export const ALLOWED_USERS_SECRET = 'CONNECTOR_ALLOWED_USER_IDS';
const FILES_BUCKET = 'copies';
/** Largest request accepted (a write block is at most 5 MB, see MAX_IMPORT_BYTES). */
const MAX_BODY_BYTES = 6_000_000;

export type ConnectorEnv = {
  /** Address of the Supabase project, e.g. https://<ref>.supabase.co. */
  supabaseUrl: string;
  /** Public (anon) key of the project: sent with the user's token, gives no right by itself. */
  anonKey: string;
  /** Account ids allowed to use the connector. Empty: nobody. */
  allowedUserIds: readonly string[];
};

/** Reads the environment of the Edge Function (Deno.env) or of a test. */
export function readConnectorEnv(get: (name: string) => string | undefined): ConnectorEnv | null {
  const supabaseUrl = get('SUPABASE_URL')?.trim().replace(/\/+$/, '');
  const anonKey = get('SUPABASE_ANON_KEY')?.trim();
  if (!supabaseUrl || !anonKey) return null;
  const allowedUserIds = (get(ALLOWED_USERS_SECRET) ?? '')
    .split(/[\s,]+/)
    .map((id) => id.trim().toLowerCase())
    .filter(Boolean);
  return { supabaseUrl, anonKey, allowedUserIds };
}

export function functionUrl(env: ConnectorEnv): string {
  return `${env.supabaseUrl}/functions/v1/${FUNCTION_NAME}`;
}

export function metadataUrl(env: ConnectorEnv): string {
  return `${functionUrl(env)}/.well-known/oauth-protected-resource`;
}

/** RFC 9728 metadata: this resource, and Supabase Auth as its authorization server. */
export function protectedResourceMetadata(env: ConnectorEnv) {
  return {
    resource: functionUrl(env),
    authorization_servers: [`${env.supabaseUrl}/auth/v1`],
    bearer_methods_supported: ['header'],
    scopes_supported: ['email'],
    resource_name: 'Dashboard Cours',
  };
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, accept, mcp-protocol-version, mcp-session-id',
  'Access-Control-Expose-Headers': 'www-authenticate, mcp-session-id',
};

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', ...headers } });
}

function unauthorized(env: ConnectorEnv, invalidToken: boolean): Response {
  const challenge = `Bearer resource_metadata="${metadataUrl(env)}"${invalidToken ? ', error="invalid_token"' : ''}`;
  return json(
    401,
    { error: invalidToken ? 'invalid_token' : 'unauthorized', error_description: 'Connexion requise : connecte Claude à ton compte Dashboard Cours.' },
    { 'WWW-Authenticate': challenge },
  );
}

function forbidden(message: string): Response {
  return json(403, rpcError(null, RPC_ERRORS.invalidRequest, message));
}

/** The claims of a JWT, read without checking it (it is checked by Supabase Auth before this is used). */
export function jwtClaims(token: string): Record<string, unknown> {
  try {
    const part = token.split('.')[1] ?? '';
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const value: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))));
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

type RestRow = { schema_version: number; revision: number | string; updated_at: string; data: unknown };

async function errorText(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as Record<string, unknown>;
    return [body.code, body.message, body.error, body.msg].filter((v) => typeof v === 'string').join(' ');
  } catch {
    return '';
  }
}

function storeFailure(status: number, detail: string): StoreError {
  if (detail.includes('revision_conflict')) return new StoreError('conflict', 'Le compte a changé entre-temps.');
  if (status === 401 || detail.includes('JWT')) return new StoreError('signed-out', 'Connexion expirée : reconnecte le connecteur dans Claude.');
  return new StoreError('unavailable', `Le serveur a refusé la demande (${status}${detail ? ` : ${detail.slice(0, 120)}` : ''}).`);
}

/** The signed-in account through Supabase's REST and Storage APIs, with the user's own token. */
export function createRestStore(env: ConnectorEnv, token: string, userId: string, fetcher: typeof fetch = fetch): ConnectorStore {
  const headers = { apikey: env.anonKey, Authorization: `Bearer ${token}` };
  const rest = `${env.supabaseUrl}/rest/v1`;
  return {
    async readDocument(): Promise<RemoteDocument | null> {
      const response = await fetcher(`${rest}/app_documents?select=schema_version,revision,updated_at,data&user_id=eq.${encodeURIComponent(userId)}`, { headers });
      if (!response.ok) throw storeFailure(response.status, await errorText(response));
      const rows = (await response.json()) as RestRow[];
      const row = rows[0];
      return row ? { schemaVersion: Number(row.schema_version), revision: Number(row.revision), updatedAt: parisDateTime(row.updated_at), data: row.data } : null;
    },
    async saveDocument(expectedRevision: number, schemaVersion: number, data: AppData) {
      const response = await fetcher(`${rest}/rpc/save_document`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ expected_revision: expectedRevision, new_schema_version: schemaVersion, new_data: toCloudData(data) }),
      });
      if (!response.ok) throw storeFailure(response.status, await errorText(response));
      const saved = (await response.json()) as { revision?: number | string };
      return { revision: Number(saved.revision) };
    },
    async logChange(entry: ChangeEntry) {
      const response = await fetcher(`${rest}/claude_changes`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ summary: entry.summary.slice(0, 2000), note: entry.note ?? null, revision_before: entry.revisionBefore, revision_after: entry.revisionAfter }),
      });
      if (!response.ok) throw storeFailure(response.status, await errorText(response));
    },
    async readFile(path: string) {
      const objectPath = [userId, ...path.split('/')].map(encodeURIComponent).join('/');
      const response = await fetcher(`${env.supabaseUrl}/storage/v1/object/authenticated/${FILES_BUCKET}/${objectPath}`, { headers });
      if (!response.ok) return null;
      return { bytes: new Uint8Array(await response.arrayBuffer()), type: response.headers.get('content-type')?.split(';')[0]?.trim() ?? '' };
    },
  };
}

/** Who is calling: checked by Supabase Auth itself (signature, expiry, session not revoked). */
async function authenticate(env: ConnectorEnv, token: string, fetcher: typeof fetch): Promise<{ id: string } | null> {
  const response = await fetcher(`${env.supabaseUrl}/auth/v1/user`, { headers: { apikey: env.anonKey, Authorization: `Bearer ${token}` } });
  if (!response.ok) return null;
  const user = (await response.json().catch(() => null)) as { id?: unknown } | null;
  return user && typeof user.id === 'string' ? { id: user.id.toLowerCase() } : null;
}

/** The part of the address after the function's name ('' for the function itself). */
function subPath(url: URL): string {
  const marker = `/${FUNCTION_NAME}`;
  const at = url.pathname.indexOf(marker);
  const rest = at >= 0 ? url.pathname.slice(at + marker.length) : url.pathname;
  return rest.replace(/\/+$/, '');
}

export type HandlerOptions = { fetcher?: typeof fetch; now?: () => Date; store?: (token: string, userId: string) => ConnectorStore };

/** Answers one HTTP request made to the function. */
export async function handleConnectorRequest(request: Request, env: ConnectorEnv | null, options: HandlerOptions = {}): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (!env) return json(500, { error: 'server_misconfigured', error_description: 'Connecteur mal configuré (adresse ou clé publique du projet absente).' });
  const fetcher = options.fetcher ?? fetch;
  const path = subPath(new URL(request.url));

  if (path === '/.well-known/oauth-protected-resource') {
    return request.method === 'GET' ? json(200, protectedResourceMetadata(env), { 'Cache-Control': 'public, max-age=3600' }) : json(405, { error: 'method_not_allowed' }, { Allow: 'GET' });
  }
  if (path !== '' && path !== '/mcp') return json(404, { error: 'not_found' });

  const header = request.headers.get('authorization') ?? '';
  const token = /^Bearer\s+(\S+)$/i.exec(header)?.[1];
  if (!token) return unauthorized(env, false);
  // Only POST carries MCP messages (no server-sent stream: this server answers each request in JSON).
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, { Allow: 'POST' });

  const user = await authenticate(env, token, fetcher);
  if (!user) return unauthorized(env, true);
  if (typeof jwtClaims(token).client_id !== 'string') {
    return forbidden('Ce connecteur s’utilise seulement depuis Claude (jeton OAuth), pas avec une session de l’app.');
  }
  if (!env.allowedUserIds.includes(user.id)) {
    return forbidden('Ce compte n’est pas autorisé à utiliser le connecteur Claude du Dashboard Cours (réservé pour l’instant au compte de Romain).');
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json(413, rpcError(null, RPC_ERRORS.invalidRequest, 'Requête trop volumineuse (6 Mo au plus).'));
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, rpcError(null, RPC_ERRORS.parse, 'Parse error'));
  }
  const store = options.store ? options.store(token, user.id) : createRestStore(env, token, user.id, fetcher);
  const now = options.now?.() ?? new Date();
  const messages = Array.isArray(body) ? body : [body];
  if (messages.length === 0) return json(400, rpcError(null, RPC_ERRORS.invalidRequest, 'Empty batch'));
  const answers: JsonRpcResponse[] = [];
  for (const message of messages) {
    try {
      const answer = await handleMessage(message, store, now);
      if (answer) answers.push(answer);
    } catch {
      const id = (message as { id?: unknown } | null)?.id;
      answers.push(rpcError(typeof id === 'string' || typeof id === 'number' ? id : null, RPC_ERRORS.internal, 'Internal error'));
    }
  }
  if (answers.length === 0) return new Response(null, { status: 202, headers: CORS });
  return json(200, Array.isArray(body) ? answers : answers[0]);
}
