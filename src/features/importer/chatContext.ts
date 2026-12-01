// Text to paste in the Claude chat so it reuses the ids that already exist in the app. Pure.
import type { AppData } from '../../store/data';
import { DEADLINE_TYPE_LABELS } from '../deadlines/deadlines';
import { STATUS_LABELS } from '../fiches/fiches';
import { chapterLabel, sortChapters } from '../chapters/chapters';
import { chapterLevelPhrase, KIND_LABELS } from '../mastery/mastery';

/** Most recent fiches listed in the context (older ones are summarized by a count). */
export const CONTEXT_FICHE_LIMIT = 60;

export function buildChatContext(data: AppData, today: string): string {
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
        `- ${c.id} : ${chapterLabel(c)} (${c.subjectId}, ${STATUS_LABELS[c.status].toLowerCase()}, ${chapterLevelPhrase(c, data)}, ` +
          `${c.contentMd.trim() ? 'cours rédigé' : 'cours à rédiger'}, ${count} fiche${count > 1 ? 's' : ''})`,
      );
    }
  }

  lines.push('', 'Fiches (les plus récentes d’abord) :');
  const fiches = [...data.fiches].sort((a, b) => b.courseDate.localeCompare(a.courseDate) || a.id.localeCompare(b.id));
  if (fiches.length === 0) lines.push('- (aucune)');
  for (const f of fiches.slice(0, CONTEXT_FICHE_LIMIT)) {
    lines.push(
      `- ${f.id} : ${f.title} (${f.subjectId}, cours du ${f.courseDate}, ${STATUS_LABELS[f.status].toLowerCase()}` +
        `${f.chapterId ? `, chapitre : ${f.chapterId}` : ''})`,
    );
  }
  if (fiches.length > CONTEXT_FICHE_LIMIT) lines.push(`- … et ${fiches.length - CONTEXT_FICHE_LIMIT} fiches plus anciennes`);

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
          : 'toutes les fiches de la matière';
    // The type tells Claude a small evaluation (P2-M20) from a DS.
    lines.push(`- ${d.id} : ${d.title} (${DEADLINE_TYPE_LABELS[d.type]}, ${d.subjectId}, ${d.date}, ${scope})`);
  }
  return lines.join('\n');
}
