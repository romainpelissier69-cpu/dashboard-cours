// Sending the photos and PDF of a copy (P2-M23). Each file is checked BEFORE anything is sent (type, size,
// number), photos are made smaller in the browser (canvas, no new dependency: about 0.5 MB, without their
// hidden data such as the GPS position) with a small preview, then sent to the account's private folder.
// Loaded with the screens of the copies only.
import { FILE_TYPES, MAX_FILE_BYTES, MAX_FILES_PER_COPY, type FileRef, type FileType } from '../../lib/schemas';
import type { FileStore } from '../account/cloudBackend';
import { formatBytes, thumbPath } from './copies';

/** Longest side of a photo once sent: handwriting stays readable when zoomed. */
export const PHOTO_MAX_SIDE = 2048;
export const THUMB_MAX_SIDE = 400;
export const PHOTO_QUALITY = 0.82;
export const THUMB_QUALITY = 0.7;
/** Largest photo accepted before it is made smaller (a photo of an iPhone is 2 to 8 MB). */
export const MAX_PHOTO_SOURCE_BYTES = 40 * 1024 * 1024;

/** Shown in the form, before anything is chosen (acceptance criterion: the limit is explained before sending). */
export const LIMITS_TEXT =
  'Photos : réduites automatiquement avant l’envoi (environ 0,5 Mo chacune). PDF : 10 Mo au plus. ' +
  `${MAX_FILES_PER_COPY} fichiers au plus par copie. Les fichiers vont dans ton compte en ligne, visibles par toi seul.`;

/** `accept` of the file field: photos (HEIC of the iPhone included, turned into JPEG here) and PDF. */
export const ACCEPT = 'image/*,application/pdf,.pdf,.heic,.heif';

export type PickedKind = 'photo' | 'pdf';
export type PickedCheck = { ok: true; kind: PickedKind } | { ok: false; message: string };

/** Checks one chosen file before anything is sent. */
export function checkPickedFile(file: { name: string; type: string; size: number }): PickedCheck {
  const name = file.name || 'fichier';
  if (file.type === 'application/pdf' || /\.pdf$/i.test(name)) {
    if (file.size > MAX_FILE_BYTES)
      return { ok: false, message: `« ${name} » fait ${formatBytes(file.size)} : un PDF peut faire 10 Mo au plus. Envoie plutôt des photos des pages, ou un PDF plus léger.` };
    if (file.size === 0) return { ok: false, message: `« ${name} » est vide.` };
    return { ok: true, kind: 'pdf' };
  }
  if (file.type.startsWith('image/') || /\.(jpe?g|png|heic|heif|webp)$/i.test(name)) {
    if (file.size > MAX_PHOTO_SOURCE_BYTES)
      return { ok: false, message: `« ${name} » fait ${formatBytes(file.size)} : une photo peut faire 40 Mo au plus avant d’être réduite.` };
    if (file.size === 0) return { ok: false, message: `« ${name} » est vide.` };
    return { ok: true, kind: 'photo' };
  }
  return { ok: false, message: `« ${name} » : seuls les photos et les PDF sont acceptés.` };
}

/** Message when there are more files than a copy can hold, or null. */
export function tooManyFiles(already: number, chosen: number): string | null {
  const room = MAX_FILES_PER_COPY - already;
  if (chosen <= room) return null;
  return room <= 0
    ? `Cette copie a déjà ${MAX_FILES_PER_COPY} fichiers : c’est le maximum.`
    : `Une copie garde ${MAX_FILES_PER_COPY} fichiers au plus : tu peux encore en ajouter ${room}.`;
}

/** Size of a picture once its longest side is at most `max` (never made bigger). */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** A file ready to be sent: the bytes, their type, and a preview for a photo. */
export type PreparedFile = { name: string; type: FileType; body: Blob; thumb?: Blob };

export type ImageEncoder = (file: Blob, maxSide: number, quality: number) => Promise<Blob>;

/** Draws a photo smaller on a canvas and encodes it in JPEG (the orientation of the photo is applied). */
export const canvasEncoder: ImageEncoder = async (file, maxSide, quality) => {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const size = fitWithin(bitmap.width, bitmap.height, maxSide);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas');
    // White under a transparent picture (a PNG screenshot), as JPEG has no transparency.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, size.width, size.height);
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encode'))), 'image/jpeg', quality),
    );
  } finally {
    bitmap.close();
  }
};

function jpegName(name: string): string {
  return /\.[^.]+$/.test(name) ? name.replace(/\.[^.]+$/, '.jpg') : `${name}.jpg`;
}

export type PrepareResult = { ok: true; file: PreparedFile } | { ok: false; message: string };

/** Makes a chosen file ready to be sent (photo made smaller, with its preview; PDF as it is). */
export async function prepareFile(file: File, encode: ImageEncoder = canvasEncoder): Promise<PrepareResult> {
  const check = checkPickedFile(file);
  if (!check.ok) return check;
  if (check.kind === 'pdf') return { ok: true, file: { name: file.name || 'document.pdf', type: 'application/pdf', body: file } };
  try {
    const body = await encode(file, PHOTO_MAX_SIDE, PHOTO_QUALITY);
    if (body.size > MAX_FILE_BYTES) return { ok: false, message: `« ${file.name} » reste trop lourde une fois réduite.` };
    const thumb = await encode(file, THUMB_MAX_SIDE, THUMB_QUALITY).catch(() => undefined);
    return { ok: true, file: { name: jpegName(file.name || 'photo'), type: 'image/jpeg', body, ...(thumb ? { thumb } : {}) } };
  } catch {
    return {
      ok: false,
      message: `« ${file.name} » : ce navigateur ne sait pas lire cette photo (format HEIC ?). Envoie-la depuis l’iPhone, ou en JPEG.`,
    };
  }
}

/** A new folder for the files of a copy (never reused, so a file is never overwritten). */
export function newFolder(random: () => string = () => crypto.randomUUID()): string {
  return `c-${random()}`;
}

/** A new file name in a folder. */
export function newFileName(type: FileType, random: () => string = () => crypto.randomUUID().slice(0, 12)): string {
  return `${random()}.${type === 'application/pdf' ? 'pdf' : type === 'image/png' ? 'png' : 'jpg'}`;
}

export type SendReport = { sent: FileRef[]; errors: string[] };

/**
 * Sends prepared files one by one into `folder`. A file that fails is reported and the others go on; a preview
 * that fails only leaves the file without preview.
 */
export async function sendFiles(
  store: FileStore,
  folder: string,
  files: readonly PreparedFile[],
  onProgress?: (done: number, total: number) => void,
  makeName: (type: FileType) => string = newFileName,
): Promise<SendReport> {
  const sent: FileRef[] = [];
  const errors: string[] = [];
  let done = 0;
  onProgress?.(done, files.length);
  for (const file of files) {
    if (!(FILE_TYPES as readonly string[]).includes(file.type)) {
      errors.push(`« ${file.name} » : type de fichier refusé.`);
    } else {
      const path = `${folder}/${makeName(file.type)}`;
      // The client sends the bytes as a form part whose type is the Blob's own: a PDF chosen without a type
      // (possible on a phone) would be refused by the bucket, so the type is always set.
      const body = file.body.type === file.type ? file.body : new Blob([file.body], { type: file.type });
      const result = await store.upload(path, body, file.type);
      if (!result.ok) {
        errors.push(`« ${file.name} » : ${result.error.message}`);
      } else {
        const thumbSent = file.thumb ? (await store.upload(thumbPath(path), new Blob([file.thumb], { type: 'image/jpeg' }), 'image/jpeg')).ok : false;
        sent.push({ path, name: (file.name.trim() || 'fichier').slice(0, 200), type: file.type, size: body.size, ...(thumbSent ? { thumb: true as const } : {}) });
      }
    }
    done += 1;
    onProgress?.(done, files.length);
  }
  return { sent, errors };
}
