// The app's side of the Claude connector (P2-M24): consent page and « Claude connecté » card. Pure helpers.

/** Route of the consent page, outside the shell (`#/connexion-claude?authorization_id=…`). */
export const CONSENT_ROUTE = '/connexion-claude';
/** Query parameter Supabase Auth gives the consent page. */
export const AUTHORIZATION_PARAM = 'authorization_id';
/** Lines of the journal shown in the card. */
export const CHANGES_SHOWN = 10;

/**
 * Supabase Auth sends the user to `<site>/?authorization_id=…` (authorization path « / »): the address the
 * app must open instead (hash route of the consent page), or null when this is not such a visit.
 */
export function consentRedirect(location: { pathname: string; search: string }): string | null {
  const id = new URLSearchParams(location.search).get(AUTHORIZATION_PARAM);
  if (!id || !/^[A-Za-z0-9_-]{1,200}$/.test(id)) return null;
  return `${location.pathname}#${CONSENT_ROUTE}?${AUTHORIZATION_PARAM}=${encodeURIComponent(id)}`;
}

/** Hosts of Claude's own sign-in return (claude.ai, claude.com and their subdomains). */
const CLAUDE_HOSTS = ['claude.ai', 'claude.com'];

/** Where the request will send the answer, and whether that is Claude. */
export function describeRedirect(redirectUri: string): { host: string; isClaude: boolean } {
  try {
    const url = new URL(redirectUri);
    const host = url.hostname.toLowerCase();
    const isClaude = url.protocol === 'https:' && CLAUDE_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
    return { host, isClaude };
  } catch {
    return { host: redirectUri, isClaude: false };
  }
}

/** What the access allows, in plain French (the same for every scope: the connector reads with the user's rights). */
export const ACCESS_LINES = [
  'lire et modifier tes cours (matières, chapitres, fiches, échéances, profils, analyses des copies)',
  'voir les photos et PDF de tes copies, quand tu le lui demandes',
];
export const ACCESS_LIMITS = 'Claude ne peut rien supprimer, ni changer tes paramètres. Tu peux le déconnecter à tout moment dans Paramètres → Claude connecté.';

/** « le 02/12/2026 à 14:05 » from an ISO time of the server, in Paris time. */
export function formatGrantDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `le ${get('day')}/${get('month')}/${get('year')} à ${get('hour')}:${get('minute')}`;
}
