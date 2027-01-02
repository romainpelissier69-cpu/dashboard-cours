import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { startAutoSync } from './features/account/autoSync';
import { startFileCleanup } from './features/copies/fileCleanupRuntime';
import { startAutoTime } from './features/study/autoTime';
import { adoptDeviceName } from './store/firstName';
import { requestPersistentStorage } from './lib/backup';
import { consentRedirect } from './features/connector/claudeConnection';
import './index.css';

void requestPersistentStorage();

// Back from the sign-in link of the e-mail (`?code=…`): open Paramètres, where the account card
// finishes the sign-in (conception §5.6). The query string is cleaned there.
if (/[?&](code|error_description)=/.test(window.location.search)) {
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#/parametres`);
}

// Claude asks for access to the account (P2-M24): Supabase Auth opens `/?authorization_id=…`, shown by the
// consent page (hash route outside the shell).
const consent = consentRedirect(window.location);
if (consent) window.history.replaceState(window.history.state, '', consent);

// The reading time the last visit could not record (P2-M28), before anything is sent.
startAutoTime();
// The first name kept on this device by V4.0 (P2-M30) goes into the data, before anything is sent.
adoptDeviceName();
// Automatic synchronisation with the account, once this browser is linked to one (P2-M15).
startAutoSync();
// Deletion of the online files no copy uses any more (P2-M23), once it is safe.
startFileCleanup();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
