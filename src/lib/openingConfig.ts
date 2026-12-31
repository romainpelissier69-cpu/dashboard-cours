// When the opening animation plays (V4), without browser types: also used by vite.config.ts, which writes this
// decision into index.html so the first paint already has the background of the greeting.
import { OPENING_KEY, OPENING_OFF } from './deviceKeys';

/** Mark of this visit (sessionStorage): the animation plays once per opening of the app. */
export const OPENED_KEY = 'dashboard-cours:opened';

/**
 * Inline script run after the palette one, in plain ES5. It sets `data-opening="hold"` on <html> when the app is
 * opened on Aujourd'hui, for the first time of this visit, on screen, with the setting on and motion allowed. The
 * mark is left in every case: an app opened on a fiche does not greet later.
 */
export function openingBootScript(): string {
  return [
    '(function(){try{',
    `var k=${JSON.stringify(OPENED_KEY)},s=!sessionStorage.getItem(k);sessionStorage.setItem(k,"1");`,
    'var h=location.hash.replace(/^#/,"").split(/[?#]/)[0];',
    'if(!s||(h!==""&&h!=="/")||/[?&](code|error_description|authorization_id)=/.test(location.search))return;',
    `if(localStorage.getItem(${JSON.stringify(OPENING_KEY)})===${JSON.stringify(OPENING_OFF)}||document.hidden)return;`,
    'if(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)return;',
    'document.documentElement.setAttribute("data-opening","hold");',
    '}catch(e){}})();',
  ].join('');
}
