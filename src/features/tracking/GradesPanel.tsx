import { useState } from 'react';
import { Link } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { BookOpen, FileText, GraduationCap, Pencil, Plus } from 'lucide-react';
import { AnimatedBars } from '../../ui/AnimatedBars';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { inputClass } from '../../ui/styles';
import { useMediaQuery } from '../../ui/useMediaQuery';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import { formatLongDate, formatShortDate } from '../../lib/dates';
import type { GradeEntry } from '../../lib/schemas';
import { capitalizeFirst } from '../../lib/text';
import { useAppStore } from '../../store/useAppStore';
import { formatGrade } from '../copies/copies';
import { sortSubjects } from '../subjects/subjects';
import { GradeDialog } from './GradeDialog';
import { averages, countedGrades, dayMonth, formatAverage, formatDecimal, gradeItems, on20, type GradeItem } from './tracking';

/** Grades shown in the evolution chart (the latest ones). */
const EVOLUTION_COUNT = 12;

/** Grades and estimated averages (P2-M10): entered here, or taken from the graded copies without typing them again. */
export function GradesPanel() {
  const data = useAppStore(useShallow((s) => ({ subjects: s.subjects, grades: s.grades, copies: s.copies })));
  const theme = useTheme();
  const narrow = !useMediaQuery('(min-width: 640px)');
  const [editing, setEditing] = useState<GradeEntry | 'new'>();
  const [filter, setFilter] = useState('');
  const subjects = sortSubjects(data.subjects);
  const items = gradeItems(data);
  const result = averages(items, subjects);
  const subjectOf = (id: string) => subjects.find((s) => s.id === id);
  const colorOf = (id: string) => subjectDisplay(subjectOf(id)?.color, theme).color;

  if (subjects.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Ajoute d’abord tes matières"
        text="Une note appartient à une matière : crée tes matières (avec leur coefficient) pour calculer tes moyennes."
        action={
          <Link to="/matieres" className="text-sm font-semibold text-primary underline-offset-2 hover:underline">
            Aller aux matières
          </Link>
        }
      />
    );
  }

  const counted = countedGrades(items);
  const evolution = counted.filter((item) => !filter || item.subjectId === filter).slice(-EVOLUTION_COUNT);
  const latestFirst = [...items].reverse();

  return (
    <>
      <Card aria-labelledby="general-average-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="general-average-title" className="flex items-center gap-2 text-heading text-brand">
              Moyenne générale <Badge tone="primary">estimation</Badge>
            </h2>
            <p className="mt-2 text-[2.5rem] font-bold leading-none tracking-tight tabular-nums text-text">
              {result.general === null ? (
                <span aria-label="Pas encore de moyenne">—</span>
              ) : (
                <>
                  <AnimatedNumber value={result.general} decimals={2} format={(n) => formatDecimal(n)} />
                  <span className="text-xl font-semibold text-muted">/20</span>
                </>
              )}
            </p>
          </div>
          <Button onClick={() => setEditing('new')} className="min-h-[44px]">
            <Plus size={16} aria-hidden="true" /> Ajouter une note
          </Button>
        </div>
        <p className="mt-3 text-caption text-muted">
          Moyenne des matières pondérée par leurs coefficients. Le calcul du lycée peut différer (notes non saisies, arrondis, règles du
          conseil de classe). Les notes de tes copies comptent aussi, sans les ressaisir.
        </p>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="Aucune note pour l’instant"
          text="Ajoute ta première note, sur 20, sur 10 ou sur un autre barème, avec son coefficient."
          action={
            <Button onClick={() => setEditing('new')} className="min-h-[44px]">
              <Plus size={16} aria-hidden="true" /> Ajouter une note
            </Button>
          }
        />
      ) : (
        <>
          <Card aria-labelledby="subject-averages-title">
            <h2 id="subject-averages-title" className="text-heading text-brand">
              Par matière
            </h2>
            <p className="mt-0.5 text-caption text-muted">Sur 20, « — » quand la matière n’a pas encore de note.</p>
            <AnimatedBars
              className="mt-4"
              orientation="horizontal"
              max={20}
              label="Moyenne estimée par matière, sur 20"
              data={result.bySubject.map((line) => {
                const subject = subjectOf(line.subjectId)!;
                return {
                  label: subject.name,
                  value: line.average ?? 0,
                  valueLabel: formatAverage(line.average),
                  title: `${subject.name}, coef. ${formatDecimal(subject.coef)} : ${line.count === 0 ? 'pas de note' : `${line.count} note${line.count > 1 ? 's' : ''}`}`,
                  color: colorOf(line.subjectId),
                };
              })}
            />
          </Card>

          <Card aria-labelledby="grades-evolution-title">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 id="grades-evolution-title" className="text-heading text-brand">
                  Évolution
                </h2>
                <p className="mt-0.5 text-caption text-muted">Tes {EVOLUTION_COUNT} dernières notes, ramenées sur 20.</p>
              </div>
              <label className="sr-only" htmlFor="grades-filter">
                Matière du graphique
              </label>
              <div className="w-full sm:w-60">
                <select id="grades-filter" className={inputClass} value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option value="">Toutes les matières</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {evolution.length === 0 ? (
              <p className="mt-4 text-sm text-muted">Pas encore de note dans cette matière.</p>
            ) : (
              <AnimatedBars
                className="mt-4"
                height={140}
                max={20}
                replayKey={filter}
                label={`Évolution des notes sur 20${filter ? `, ${subjectOf(filter)?.name ?? ''}` : ''}`}
                data={evolution.map((item, index) => ({
                  // On a phone, twelve dates side by side would overlap: one in two, counted from the latest.
                  label: narrow && evolution.length > 6 && (evolution.length - 1 - index) % 2 === 1 ? '' : dayMonth(item.date),
                  value: on20(item.grade),
                  valueLabel: `${formatDecimal(on20(item.grade), 1)}/20`,
                  title: `${subjectOf(item.subjectId)?.name ?? 'Matière'} · ${item.title ?? 'Note'} · ${capitalizeFirst(formatLongDate(item.date))}`,
                  color: colorOf(item.subjectId),
                }))}
              />
            )}
          </Card>

          <Card aria-labelledby="grades-list-title" flush>
            <h2 id="grades-list-title" className="px-5 pt-5 text-heading text-brand">
              Toutes les notes
            </h2>
            <ul className="mt-2 divide-y divide-border">
              {latestFirst.map((item) => (
                <GradeRow
                  key={`${item.source}-${item.id}`}
                  item={item}
                  subjectName={subjectOf(item.subjectId)?.name ?? 'Matière supprimée'}
                  color={colorOf(item.subjectId)}
                  onEdit={() => setEditing(data.grades.find((g) => g.id === item.id))}
                />
              ))}
            </ul>
          </Card>
        </>
      )}
      {editing && <GradeDialog grade={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}

function GradeRow({ item, subjectName, color, onEdit }: { item: GradeItem; subjectName: string; color: string; onEdit: () => void }) {
  const text = (
    <>
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{item.title ?? subjectName}</span>
        <span className="block truncate text-caption text-muted">
          {item.title ? `${subjectName} · ` : ''}
          {formatShortDate(item.date)}
          {item.coef !== 1 ? ` · coef. ${formatDecimal(item.coef)}` : ''}
        </span>
        {item.duplicateOf !== undefined && (
          <span className="mt-1 block text-caption font-medium text-warning">En double avec la copie « {item.duplicateOf} » : pas comptée.</span>
        )}
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-semibold tabular-nums">{formatGrade(item.grade)}</span>
        {item.source === 'copy' && (
          <span className="mt-0.5 inline-flex items-center gap-1 text-caption text-muted">
            <FileText size={12} aria-hidden="true" /> copie
          </span>
        )}
      </span>
    </>
  );
  const rowClass = 'flex min-h-[56px] w-full items-center gap-3 px-5 py-2.5 text-left text-sm hover:bg-surface-sunken/60';
  return (
    <li>
      {item.source === 'copy' ? (
        <Link to={`/copies/${item.id}`} className={rowClass} aria-label={`Ouvrir la copie ${item.title ?? ''}, ${subjectName}, ${formatGrade(item.grade)}`}>
          {text}
        </Link>
      ) : (
        <button type="button" onClick={onEdit} className={rowClass} aria-label={`Corriger : ${item.title ?? subjectName}, ${formatGrade(item.grade)}`}>
          {text}
          <Pencil size={14} aria-hidden="true" className="shrink-0 text-muted" />
        </button>
      )}
    </li>
  );
}
