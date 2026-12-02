// Supabase Edge Function `claude-connector` (P2-M24): the MCP server of the Claude connector.
// All the logic is the app's own code (src/features/connector), bundled into one file at deployment by
// scripts/deploy-connector.mjs; see conception §5.6. Settings: SUPABASE_URL and SUPABASE_ANON_KEY (given by
// Supabase), CONNECTOR_ALLOWED_USER_IDS (secret of the function, never in the repository).
import { handleConnectorRequest, readConnectorEnv } from '../../../src/features/connector/connectorHttp.ts';

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): unknown };

const env = readConnectorEnv((name) => Deno.env.get(name));

Deno.serve((request) => handleConnectorRequest(request, env));
