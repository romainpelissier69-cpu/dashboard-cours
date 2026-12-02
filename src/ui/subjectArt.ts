// 3D glass illustrations of the « Glace liquide » palettes (generated with ChatGPT from Romain's mock-ups,
// background removed). Bundled with the app and precached by the service worker: they work offline.
import type { SubjectArtKey } from '../lib/subjectIcon';
import calendrier from '../assets/icons/calendrier.webp';
import chrono from '../assets/icons/chrono.webp';
import geographie from '../assets/icons/geographie.webp';
import histoire from '../assets/icons/histoire.webp';
import langues from '../assets/icons/langues.webp';
import lettres from '../assets/icons/lettres.webp';
import maths from '../assets/icons/maths.webp';
import nsi from '../assets/icons/nsi.webp';
import philosophie from '../assets/icons/philosophie.webp';
import physique from '../assets/icons/physique.webp';
import ses from '../assets/icons/ses.webp';
import svt from '../assets/icons/svt.webp';
import type { ThemeName } from './tokens';

export const subjectArt: Record<SubjectArtKey, string> = { maths, physique, svt, lettres, histoire, geographie, langues, philosophie, ses, nsi };

export const uiArt = { chrono, calendrier } as const;

/** Palettes that show the photo background and the 3D illustrations. */
export function hasPhotoArt(theme: ThemeName): boolean {
  return theme === 'glace' || theme === 'glace-nuit';
}
