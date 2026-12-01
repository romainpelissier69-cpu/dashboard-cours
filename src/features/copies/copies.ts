// Student profile and scanned copies (P2-M23): wording and pure helpers. No React.
import type { Copy, CopyKind, FileRef, Grade } from '../../lib/schemas';

/** Singular labels of the kinds of copy. */
export const COPY_KIND_LABELS: Record<CopyKind, string> = {
  copie: 'Copie',
  entrainement: 'Sujet d’entraînement',
  reference: 'Copie de référence',
};

/** « 14,5/20 » (French decimal comma, no useless zeros). */
export function formatGrade(grade: Grade): string {
  const number = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',');
  return `${number(grade.value)}/${number(grade.outOf)}`;
}

/** Readable size: « 820 Ko », « 3,4 Mo ». */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${String(Math.round((bytes / (1024 * 1024)) * 10) / 10).replace('.', ',')} Mo`;
}

/** Most recent first, then by title. */
export function sortCopies(copies: readonly Copy[]): Copy[] {
  return [...copies].sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'fr'));
}

/** Copies of a subject of the given kinds, most recent first. */
export function copiesOf(copies: readonly Copy[], subjectId: string, kinds: readonly CopyKind[]): Copy[] {
  return sortCopies(copies.filter((c) => c.subjectId === subjectId && kinds.includes(c.kind)));
}

/** Path of the small preview stored next to a file (`a/b.jpg` → `a/b.thumb.jpg`). */
export function thumbPath(path: string): string {
  const slash = path.lastIndexOf('/');
  const dot = path.lastIndexOf('.');
  return `${dot > slash ? path.slice(0, dot) : path}.thumb.jpg`;
}

/** Every object a file reference occupies online (the file, and its preview when there is one). */
export function objectsOf(file: FileRef): string[] {
  return file.thumb ? [file.path, thumbPath(file.path)] : [file.path];
}

/** Total size of the files referenced by the data (the previews are small and not counted). */
export function totalFileBytes(copies: readonly Copy[]): number {
  return copies.reduce((sum, c) => sum + (c.files ?? []).reduce((s, f) => s + f.size, 0), 0);
}

/** A number typed with a comma or a dot (« 14,5 »); null when empty, NaN when not a number. */
export function parseDecimal(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (!clean) return null;
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : Number.NaN;
}

/** The grade typed in the form: none when the grade is empty, otherwise a value on its scale. */
export function readGrade(valueText: string, outOfText: string): { ok: true; grade?: Grade } | { ok: false; message: string } {
  const value = parseDecimal(valueText);
  if (value === null) return { ok: true };
  const outOf = parseDecimal(outOfText);
  if (Number.isNaN(value)) return { ok: false, message: 'Note : écris un nombre, par exemple 14,5.' };
  if (outOf === null || Number.isNaN(outOf) || outOf <= 0) return { ok: false, message: 'Barème : écris un nombre positif, par exemple 20.' };
  if (value > outOf) return { ok: false, message: 'La note dépasse le barème.' };
  return { ok: true, grade: { value, outOf } };
}

/** The folder of the files already sent for a copy (new files go next to them), or null. */
export function folderOf(copy: Pick<Copy, 'files'> | undefined): string | null {
  const first = copy?.files?.[0]?.path;
  return first ? first.slice(0, first.indexOf('/')) : null;
}

/** Template of the analysis of a reference copy (what it does well, what to take from it). */
export const REFERENCE_TEMPLATE = '## Ce qu’elle réussit\n- \n\n## Ce dont m’inspirer\n- ';
