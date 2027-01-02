import type { ReactNode } from 'react';
import { Dumbbell, Heart, Moon, Smartphone, type LucideIcon } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { addDays } from '../../lib/dates';
import { useDevicePrefs } from '../../lib/devicePrefs';
import { lifeMinutes } from '../../lib/lifeDay';
import { formatMinutes } from '../../lib/time';
import { clockLabel } from '../../lib/words';
import { useAppStore } from '../../store/useAppStore';
import { saveNight } from '../../store/lifeOperations';
import { setScreenTime } from '../../store/operations';
import { showToast } from '../../ui/toast';
import { trainingLabel } from '../sport/training';
import { missingQuantities } from '../today/today';
import { nightLabel, sleepDuration } from '../tracking/tracking';
import { estimateNight, estimateScreen } from './estimates';
import { undoAction } from './habitActions';
import type { LifeData } from './habits';
import { MOOD_LABELS } from './labels';
import type { LifeDialog } from './LifeDialogs';

const EVENING_MIN = 19 * 60;

/** What is not a check, on one day: night, screen time, training, mood. Everything stays editable in the past. */
export function DayQuantities({ data, date, today, now, open }: { data: LifeData; date: string; today: string; now: Date; open: (dialog: LifeDialog) => void }) {
  const leftEmpty = useDevicePrefs((s) => s.leftEmpty);
  const setLeftEmpty = useDevicePrefs((s) => s.setLeftEmpty);
  const night = data.sleepLogs.find((log) => log.date === date);
  const screen = data.screenTimeLogs.find((log) => log.date === date);
  const trainings = data.trainingLogs.filter((log) => log.date === date);
  const mood = data.moodLogs.find((log) => log.date === date);
  const past = date < today;
  const nightGuess = night ? null : estimateNight(data.sleepLogs, date);
  const screenGuess = screen || !past ? null : estimateScreen(data.screenTimeLogs, date);
  const missing = missingQuantities(data, date);
  const canLeaveEmpty = date === addDays(today, -1) && leftEmpty !== date && (missing.night || missing.screen);
  const update = useAppStore((s) => s.update);

  return (
    <Card flush aria-labelledby="quantities-title">
      <div className="flex min-h-[44px] items-center justify-between gap-2 px-5 pt-3">
        <h2 id="quantities-title" className="text-heading text-brand">
          Le reste de la journée
        </h2>
        {canLeaveEmpty && (
          <Button variant="ghost" className="-mr-2 min-h-[44px] px-2" onClick={() => setLeftEmpty(date)}>
            Laisser vide
          </Button>
        )}
      </div>
      <ul className="mt-1 divide-y divide-border">
        <Row
          icon={Moon}
          name={nightLabel(date)}
          value={night && `${formatMinutes(sleepDuration(night))} · ${clockLabel(night.bedtime)} → ${clockLabel(night.wakeTime)}`}
          estimated={night?.estimated}
          onOpen={() => open({ kind: 'sleep', date })}
          dontKnow={
            nightGuess &&
            (() => {
              update((d) => saveNight(d, { date, ...nightGuess, estimated: true }));
              showToast('Nuit estimée', undoAction);
            })
          }
        />
        <Row
          icon={Smartphone}
          name="Temps d’écran"
          value={screen && formatMinutes(screen.minutes)}
          estimated={screen?.estimated}
          onOpen={() => open({ kind: 'screen', date })}
          dontKnow={
            screenGuess !== null &&
            (() => {
              update((d) => setScreenTime(d, { date, minutes: screenGuess, estimated: true }));
              showToast(`Temps d’écran estimé : ${formatMinutes(screenGuess)}`, undoAction);
            })
          }
        />
        <Row icon={Dumbbell} name="Entraînement" value={trainings.length ? trainings.map(trainingLabel).join(', ') : undefined} onOpen={() => open({ kind: 'training', date })} />
        {(past || mood || lifeMinutes(now) >= EVENING_MIN) && (
          <Row
            icon={Heart}
            name="Ressenti"
            value={
              mood &&
              [mood.body && `Physique : ${MOOD_LABELS[mood.body].toLowerCase()}`, mood.mind && `Mental : ${MOOD_LABELS[mood.mind].toLowerCase()}`].filter(Boolean).join(' · ')
            }
            onOpen={() => open({ kind: 'mood', date })}
          />
        )}
      </ul>
    </Card>
  );
}

type RowProps = { icon: LucideIcon; name: string; value?: ReactNode; estimated?: boolean; onOpen: () => void; dontKnow?: false | null | (() => void) };

function Row({ icon: Icon, name, value, estimated, onOpen, dontKnow }: RowProps) {
  return (
    <li className="flex flex-wrap items-center">
      <button type="button" onClick={onOpen} aria-haspopup="dialog" className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 px-5 py-2 text-left text-sm hover:bg-surface-sunken/60">
        <Icon size={18} className="shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-text">{name}</span>
          <span className="block text-caption tabular-nums text-muted">
            {value ?? 'À remplir si tu veux'}
            {estimated && ' · estimé'}
          </span>
        </span>
      </button>
      {dontKnow && (
        <Button variant="ghost" className="mr-3 min-h-[44px] px-2" onClick={dontKnow} aria-label={`Je ne sais plus, ${name.toLowerCase()}`}>
          Je ne sais plus
        </Button>
      )}
    </li>
  );
}
