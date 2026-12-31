// Text to paste in the Claude chat so it reuses the ids that already exist in the app. Pure.
import type { Deadline } from '../../lib/schemas';
import type { AppData } from '../../store/data';
import { cardCountSuffix } from '../cards/cardsText';
import { withStatuses } from '../cards/ficheStatus';
import { DEADLINE_TYPE_LABELS } from '../deadlines/deadlines';
import { autoProgramRule, deadlineProgram, hasAutoProgram } from '../deadlines/program';
import { STATUS_LABELS } from '../fiches/fiches';
import { chapterLabel, sortChapters } from '../chapters/chapters';
import { chapterLevelPhrase, KIND_LABELS } from '../mastery/mastery';
import { COPY_KIND_LABELS, formatGrade, sortCopies } from '../copies/copies';

/** Copies listed in the context (the most recent; older ones are summarized by a count). */
export const CONTEXT_COPY_LIMIT = 30;
/** Characters of a copy's analysis shown in the context. */
export const CONTEXT_ANALYSIS_CHARS = 300;

function oneLine(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

/** « programme automatique (chapitres depuis le DS du 7 décembre) : ch3, ch4 »: computed by the app, not to be written back. */
function autoScope(deadline: Deadline, data: AppData, today: string): string {
  const program = deadlineProgram(deadline, data, today);
  const ids = [...program.chapters, ...program.fiches].map((item) => item.id);
  return `programme automatique (${autoProgramRule(program, today)}) : ${ids.length > 0 ? ids.join(', ') : 'rien de nouveau pour l’instant'}`;
}

/** Most recent fiches listed in the context (older ones are summarized by a count). */
export const CONTEXT_FICHE_LIMIT = 60;

export function buildChatContext(raw: AppData, today: string): string {
  const data = withStatuses(raw);
  const subjectName = new Map(data.subjects.map((s) => [s.id, s.name]));
  const lines: string[] = [
    `Contexte de mon Dashboard Cours (format "dashboard-import", version 1) au ${today}.`,
    'Réutilise exactement ces identifiants ("id") pour mettre à jour un élément existant ou pour y faire référence.',
    '',
    'Matières (subjectId) :',
  ];

  if (data.subjects.length === 0) lines.push('- (aucune)');
  for (const s of [...data.subjects].sort((a, b) => a.name.localeCompare(b.name, 'fr'))) {
    const kind = s.kind ? `, ${KIND_LABELS[s.kind].toLowerCase()}` : '';
    lines.push(`- ${s.id} : ${s.name} (coef. ${s.coef}${kind})${s.teacherId ? `, prof : ${s.teacherId}` : ''}`);
  }

  if (data.teachers.length > 0) {
    lines.push('', 'Profils de profs :');
    for (const t of [...data.teachers].sort((a, b) => a.id.localeCompare(b.id))) {
      lines.push(`- ${t.id} : ${t.name} (${subjectName.get(t.subjectId) ?? t.subjectId}, mis à jour le ${t.updatedAt})`);
    }
  }

  if (data.chapters.length > 0) {
    lines.push('', 'Chapitres (chapterId), dans l’ordre de l’année :');
    for (const c of sortChapters(data.chapters)) {
      const count = data.fiches.filter((f) => f.chapterId === c.id).length;
      lines.push(
        `- ${c.id} : ${chapterLabel(c)} (${c.subjectId}, ${chapterLevelPhrase(c, data)}, ` +
          `${c.contentMd.trim() ? 'cours rédigé' : 'cours à rédiger'}, ${count} fiche${count > 1 ? 's' : ''})`,
      );
    }
  }

  lines.push('', 'Fiches (les plus récentes d’abord) :');
  const fiches = [...data.fiches].sort((a, b) => b.courseDate.localeCompare(a.courseDate) || a.id.localeCompare(b.id));
  if (fiches.length === 0) lines.push('- (aucune)');
  // P2-M28: how many flashcards a fiche has, never the cards themselves (the context must stay short).
  const cardCount = cardCountSuffix(data.cards);
  for (const f of fiches.slice(0, CONTEXT_FICHE_LIMIT)) {
    lines.push(
      `- ${f.id} : ${f.title} (${f.subjectId}, cours du ${f.courseDate}, ${STATUS_LABELS[f.status].toLowerCase()}` +
        `${f.chapterId ? `, chapitre : ${f.chapterId}` : ''}${cardCount(f.id)})`,
    );
  }
  if (fiches.length > CONTEXT_FICHE_LIMIT) lines.push(`- … et ${fiches.length - CONTEXT_FICHE_LIMIT} fiches plus anciennes`);

  // P2-M23: the student's own profile and the copies, as text only (never a file, a path or an address).
  if (data.studentProfiles.length > 0) {
    lines.push('', 'Mon profil par matière (studentProfiles, un seul par matière) :');
    for (const p of [...data.studentProfiles].sort((a, b) => a.id.localeCompare(b.id))) {
      lines.push(`- ${p.id} (${subjectName.get(p.subjectId) ?? p.subjectId}, mis à jour le ${p.updatedAt})`);
      lines.push(`  points forts : ${p.strengths.length ? p.strengths.join(' ; ') : '(aucun)'}`);
      lines.push(`  points faibles : ${p.weaknesses.length ? p.weaknesses.join(' ; ') : '(aucun)'}`);
    }
  }
  if (data.copies.length > 0) {
    lines.push('', 'Copies (copies ; les fichiers restent dans l’app, tu ne les vois pas), les plus récentes d’abord :');
    const copies = sortCopies(data.copies);
    for (const c of copies.slice(0, CONTEXT_COPY_LIMIT)) {
      const parts = [COPY_KIND_LABELS[c.kind], c.subjectId, c.date];
      parts.push(c.grade ? `note ${formatGrade(c.grade)}${c.coef ? `, coef. ${c.coef}` : ''}` : 'pas de note');
      if (c.deadlineId) parts.push(`échéance : ${c.deadlineId}`);
      if (c.chapterIds?.length) parts.push(`chapitres : ${c.chapterIds.join(', ')}`);
      const count = c.files?.length ?? 0;
      parts.push(`${count} fichier${count > 1 ? 's' : ''}`);
      lines.push(`- ${c.id} : ${c.title} (${parts.join(', ')})`);
      lines.push(`  analyse : ${c.analysisMd.trim() ? oneLine(c.analysisMd, CONTEXT_ANALYSIS_CHARS) : '(à écrire)'}`);
    }
    if (copies.length > CONTEXT_COPY_LIMIT) lines.push(`- … et ${copies.length - CONTEXT_COPY_LIMIT} copies plus anciennes`);
  }

  lines.push('', 'Échéances à venir :');
  const deadlines = data.deadlines
    .filter((d) => d.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  if (deadlines.length === 0) lines.push('- (aucune)');
  for (const d of deadlines) {
    const scope =
      d.chapterIds && d.chapterIds.length > 0
        ? `chapitres : ${d.chapterIds.join(', ')}`
        : d.ficheIds.length > 0
          ? `fiches : ${d.ficheIds.join(', ')}`
          : hasAutoProgram(d.type)
            ? autoScope(d, data, today)
            : 'toutes les fiches de la matière';
    // The type tells Claude a small evaluation (P2-M20) from a DS.
    lines.push(`- ${d.id} : ${d.title} (${DEADLINE_TYPE_LABELS[d.type]}, ${d.subjectId}, ${d.date}, ${scope})`);
  }
  return lines.join('\n');
}
