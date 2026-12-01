import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { startAutoSync } from './features/account/autoSync';
import { startFileCleanup } from './features/copies/fileCleanupRuntime';
import { requestPersistentStorage } from './lib/backup';
import './index.css';

void requestPersistentStorage();

// Back from the sign-in link of the e-mail (`?code=…`): open Paramètres, where the account card
// finishes the sign-in (conception §5.6). The query string is cleaned there.
if (/[?&](code|error_description)=/.test(window.location.search)) {
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#/parametres`);
}

// Automatic synchronisation with the account, once this browser is linked to one (P2-M15).
startAutoSync();
// Deletion of the online files no copy uses any more (P2-M23), once it is safe.
startFileCleanup();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
