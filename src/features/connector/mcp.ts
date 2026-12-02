// A small MCP server (Model Context Protocol, JSON-RPC 2.0 over "Streamable HTTP", answered in plain JSON,
// without sessions or server-sent events): just what a Claude connector needs, tools only (P2-M24).
// Written by hand to avoid a new dependency; pure, the HTTP side is in connectorHttp.ts.
import { callTool, TOOLS, type ConnectorStore } from './connectorTools';

/** Protocol versions this server speaks, newest first (it answers with the client's when it knows it). */
export const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'] as const;

export const SERVER_INFO = { name: 'dashboard-cours', title: 'Dashboard Cours', version: '2.6.0' };

const INSTRUCTIONS =
  'Données de cours de Romain (élève de Terminale) : lis d’abord get_context. Lecture libre ; pour écrire, annonce à Romain ce que tu vas ' +
  'changer, puis write_items. Aucune suppression possible : Romain supprime dans l’app. N’invente ni note, ni coefficient, ni niveau.';

type JsonRpcId = string | number | null;
type JsonRpcRequest = { jsonrpc: '2.0'; id?: JsonRpcId; method: string; params?: unknown };
export type JsonRpcResponse = { jsonrpc: '2.0'; id: JsonRpcId; result?: unknown; error?: { code: number; message: string } };

export const RPC_ERRORS = { parse: -32700, invalidRequest: -32600, methodNotFound: -32601, invalidParams: -32602, internal: -32603 } as const;

export function rpcError(id: JsonRpcId, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

function isRequest(value: unknown): value is JsonRpcRequest {
  return typeof value === 'object' && value !== null && (value as { jsonrpc?: unknown }).jsonrpc === '2.0' && typeof (value as { method?: unknown }).method === 'string';
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/** Answers one JSON-RPC message; null for a notification or a response (nothing to send back). */
export async function handleMessage(message: unknown, store: ConnectorStore, now: Date = new Date()): Promise<JsonRpcResponse | null> {
  if (!isRequest(message)) {
    const id = record(message).id;
    // A response sent by the client (we never ask anything): ignore it.
    if (record(message).jsonrpc === '2.0' && ('result' in record(message) || 'error' in record(message))) return null;
    return rpcError(typeof id === 'string' || typeof id === 'number' ? id : null, RPC_ERRORS.invalidRequest, 'Invalid Request');
  }
  const isNotification = message.id === undefined;
  const id = message.id ?? null;
  const params = record(message.params);
  switch (message.method) {
    case 'initialize': {
      const asked = typeof params.protocolVersion === 'string' ? params.protocolVersion : '';
      const protocolVersion = (PROTOCOL_VERSIONS as readonly string[]).includes(asked) ? asked : PROTOCOL_VERSIONS[0];
      return { jsonrpc: '2.0', id, result: { protocolVersion, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS } };
    }
    case 'ping':
      return isNotification ? null : { jsonrpc: '2.0', id, result: {} };
    case 'tools/list':
      return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    case 'tools/call': {
      if (typeof params.name !== 'string') return rpcError(id, RPC_ERRORS.invalidParams, 'Missing tool name');
      const result = await callTool(params.name, params.arguments, store, now);
      return { jsonrpc: '2.0', id, result };
    }
    default:
      if (isNotification) return null; // notifications/initialized, notifications/cancelled…
      return rpcError(id, RPC_ERRORS.methodNotFound, `Method not found: ${message.method}`);
  }
}
