// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { MAX_FILE_BYTES } from '../../lib/schemas';
import { addUser, createPgliteFiles, createSupabaseLikeDb } from '../../test/pgliteSupabase';
import { checkPickedFile, fitWithin, LIMITS_TEXT, newFileName, newFolder, prepareFile, sendFiles, tooManyFiles, type ImageEncoder } from './fileUpload';

const MB = 1024 * 1024;

describe('checks before sending (P2-M23)', () => {
  it('explains the limits before anything is chosen', () => {
    expect(LIMITS_TEXT).toContain('PDF : 10 Mo au plus');
    expect(LIMITS_TEXT).toContain('20 fichiers au plus par copie');
  });

  it('accepts photos (iPhone HEIC included) and PDF, with a clear message otherwise', () => {
    expect(checkPickedFile({ name: 'IMG_0001.HEIC', type: '', size: 3 * MB })).toEqual({ ok: true, kind: 'photo' });
    expect(checkPickedFile({ name: 'photo.jpg', type: 'image/jpeg', size: 3 * MB })).toEqual({ ok: true, kind: 'photo' });
    expect(checkPickedFile({ name: 'scan.pdf', type: 'application/pdf', size: 9 * MB })).toEqual({ ok: true, kind: 'pdf' });
    expect(checkPickedFile({ name: 'gros.pdf', type: 'application/pdf', size: 12.5 * MB })).toEqual({
      ok: false,
      message: '« gros.pdf » fait 12,5 Mo : un PDF peut faire 10 Mo au plus. Envoie plutôt des photos des pages, ou un PDF plus léger.',
    });
    expect(checkPickedFile({ name: 'notes.docx', type: 'application/msword', size: 1000 })).toEqual({
      ok: false,
      message: '« notes.docx » : seuls les photos et les PDF sont acceptés.',
    });
    expect(checkPickedFile({ name: 'video.mov', type: 'video/quicktime', size: 1000 }).ok).toBe(false);
  });

  it('counts the room left in a copy', () => {
    expect(tooManyFiles(0, 20)).toBeNull();
    expect(tooManyFiles(18, 3)).toBe('Une copie garde 20 fichiers au plus : tu peux encore en ajouter 2.');
    expect(tooManyFiles(20, 1)).toBe('Cette copie a déjà 20 fichiers : c’est le maximum.');
  });

  it('makes a photo smaller, never bigger', () => {
    expect(fitWithin(4032, 3024, 2048)).toEqual({ width: 2048, height: 1536 });
    expect(fitWithin(3024, 4032, 400)).toEqual({ width: 300, height: 400 });
    expect(fitWithin(800, 600, 2048)).toEqual({ width: 800, height: 600 });
  });

  it('prepares a photo as a JPEG with a preview, and a PDF as it is', async () => {
    const sizes: number[] = [];
    const encode: ImageEncoder = async (_file, maxSide) => (sizes.push(maxSide), new Blob([new Uint8Array(maxSide)], { type: 'image/jpeg' }));
    const photo = await prepareFile(new File([new Uint8Array(3000)], 'IMG_0001.HEIC'), encode);
    expect(photo.ok && { name: photo.file.name, type: photo.file.type, size: photo.file.body.size, thumb: photo.file.thumb?.size }).toEqual({
      name: 'IMG_0001.jpg',
      type: 'image/jpeg',
      size: 2048,
      thumb: 400,
    });
    expect(sizes).toEqual([2048, 400]);
    const pdf = await prepareFile(new File([new Uint8Array(10)], 'sujet.pdf', { type: 'application/pdf' }), encode);
    expect(pdf.ok && pdf.file.type).toBe('application/pdf');
  });

  it('explains a photo this browser cannot read', async () => {
    const failing: ImageEncoder = async () => {
      throw new Error('decode');
    };
    expect(await prepareFile(new File([new Uint8Array(10)], 'IMG.heic'), failing)).toEqual({
      ok: false,
      message: '« IMG.heic » : ce navigateur ne sait pas lire cette photo (format HEIC ?). Envoie-la depuis l’iPhone, ou en JPEG.',
    });
  });

  it('names folders and files with safe, never reused names', () => {
    expect(newFolder(() => '1234')).toBe('c-1234');
    expect(newFileName('application/pdf', () => 'abc')).toBe('abc.pdf');
    expect(newFileName('image/jpeg', () => 'abc')).toBe('abc.jpg');
    expect(newFolder()).toMatch(/^c-[0-9a-f-]{36}$/);
  });
});

describe('sending files to the simulated storage', () => {
  const A = '00000000-0000-4000-8000-00000000000a';
  let db: PGlite;

  beforeAll(async () => {
    db = await createSupabaseLikeDb();
  }, 30_000);

  beforeEach(async () => {
    await db.exec('delete from storage.objects; delete from auth.users;');
    await addUser(db, A, 'a@example.test');
  });

  it('sends each file with its preview and reports the ones refused', async () => {
    const pglite = createPgliteFiles(db, { id: A, email: 'a@example.test' });
    // The type of each Blob sent (the real client sends it as the type of the form part).
    const types: string[] = [];
    const store = { ...pglite, upload: (path: string, body: Blob, type: string) => (types.push(body.type), pglite.upload(path, body, type)) };
    let n = 0;
    const progress: string[] = [];
    const report = await sendFiles(
      store,
      'c-1',
      [
        { name: 'IMG_0001.jpg', type: 'image/jpeg', body: new Blob([new Uint8Array(500)]), thumb: new Blob([new Uint8Array(50)]) },
        { name: 'énorme.pdf', type: 'application/pdf', body: new Blob([new Uint8Array(MAX_FILE_BYTES + 1)]) },
        // Chosen on a phone without a type: sent as a PDF all the same.
        { name: 'sujet.pdf', type: 'application/pdf', body: new Blob([new Uint8Array(800)]) },
      ],
      (done, total) => progress.push(`${done}/${total}`),
      () => `f${(n += 1)}`,
    );
    expect(report.sent).toEqual([
      { path: 'c-1/f1', name: 'IMG_0001.jpg', type: 'image/jpeg', size: 500, thumb: true },
      { path: 'c-1/f3', name: 'sujet.pdf', type: 'application/pdf', size: 800 },
    ]);
    expect(report.errors).toEqual(['« énorme.pdf » : Fichier refusé par le serveur : il dépasse 10 Mo. Réduis-le ou envoie des photos à la place.']);
    expect(progress).toEqual(['0/3', '1/3', '2/3', '3/3']);
    expect(types).toEqual(['image/jpeg', 'image/jpeg', 'application/pdf', 'application/pdf']);
    const names = (await db.query<{ name: string }>('select name from storage.objects order by name')).rows.map((r) => r.name);
    expect(names).toEqual([`${A}/c-1/f1`, `${A}/c-1/f1.thumb.jpg`, `${A}/c-1/f3`]);
  });
});
