import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { formatShortDate, weekDates, weekdayOf } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { dayItems, gridRange, layoutLanes, WEEKDAY_LABELS, WEEKDAY_SHORT, type DayItem, type DayItemKind } from './schedule';

const PX_PER_MIN = 0.8;

const kindClasses: Record<DayItemKind, string> = {
  cours: 'bg-primary-soft/70 text-text border-primary-soft',
  sport: 'bg-success-soft text-success border-success-soft',
  autre: 'bg-background text-muted border-border',
  indispo: 'bg-warning-soft text-warning border-warning-soft',
  echeance: 'bg-danger-soft text-danger border-danger font-semibold',
  revision: 'bg-surface text-primary border-primary shadow-card',
};

function itemStyle(item: DayItem & { lane: number; lanes: number }, rangeStart: number): CSSProperties {
  const style: CSSProperties = {
    top: (item.start - rangeStart) * PX_PER_MIN,
    height: Math.max(14, (item.end - item.start) * PX_PER_MIN - 1),
    left: `calc(${(item.lane / item.lanes) * 100}% + 2px)`,
    width: `calc(${100 / item.lanes}% - 4px)`,
  };
  if (item.color && item.kind === 'cours') {
    style.backgroundColor = `${item.color}40`;
    style.borderColor = item.color;
  } else if (item.color && (item.kind === 'revision' || item.kind === 'echeance')) {
    style.borderLeftColor = item.color;
    style.borderLeftWidth = 3;
  }
  return style;
}

function GridItem({ item, rangeStart }: { item: DayItem & { lane: number; lanes: number }; rangeStart: number }) {
  const tall = (item.end - item.start) * PX_PER_MIN >= 30;
  const className = `absolute overflow-hidden rounded border px-1 py-0.5 text-[11px] leading-tight ${kindClasses[item.kind]} ${
    item.done ? 'opacity-60' : ''
  }`;
  const content = (
    <>
      <span className={`block truncate font-medium ${item.done ? 'line-through' : ''}`}>{item.label}</span>
      {tall && <span className="block truncate opacity-80">{item.detail}</span>}
    </>
  );
  const title = `${item.label} — ${item.detail}`;
  if (item.ficheId) {
    return (
      <Link to={`/fiches/${item.ficheId}`} className={`${className} hover:z-10`} style={itemStyle(item, rangeStart)} title={title}>
        {content}
      </Link>
    );
  }
  return (
    <div className={className} style={itemStyle(item, rangeStart)} title={title}>
      {content}
    </div>
  );
}

type Props = { weekStart: string; today: string };

export function WeekGrid({ weekStart, today }: Props) {
  const data = useAppStore(
    useShallow((s) => ({
      busySlots: s.busySlots,
      manualBlocks: s.manualBlocks,
      deadlines: s.deadlines,
      revisionTasks: s.revisionTasks,
      subjects: s.subjects,
      fiches: s.fiches,
      settings: s.settings,
    })),
  );

  const days = weekDates(weekStart).map((date) => ({ date, ...dayItems(date, data) }));
  const range = gridRange(
    days.flatMap((d) => d.timed),
    data.settings,
  );
  const height = (range.end - range.start) * PX_PER_MIN;
  const hours: number[] = [];
  for (let minute = range.start; minute <= range.end; minute += 60) hours.push(minute);

  return (
    <div className="overflow-x-auto rounded-card border border-border bg-surface shadow-card">
      <div className="grid min-w-[760px]" style={{ gridTemplateColumns: '3rem repeat(7, minmax(0, 1fr))' }}>
        <div className="border-b border-border" />
        {days.map(({ date, allDay }) => (
          <div
            key={date}
            className={`border-b border-l border-border px-1.5 py-2 text-center ${date === today ? 'bg-primary-soft/60' : ''}`}
          >
            <p className={`text-xs uppercase ${date === today ? 'font-semibold text-primary' : 'text-muted'}`}>
              {WEEKDAY_SHORT[weekdayOf(date)]}
            </p>
            <p className="text-sm font-semibold">{formatShortDate(date).split(' ').slice(1).join(' ')}</p>
            {allDay.map((deadline) => (
              <p
                key={deadline.id}
                className="mt-1 truncate rounded bg-danger-soft px-1 text-[11px] font-semibold text-danger"
                title={deadline.title}
              >
                {deadline.title}
              </p>
            ))}
          </div>
        ))}

        <div className="relative" style={{ height }} aria-hidden="true">
          {hours.map((minute) => (
            <span
              key={minute}
              className="absolute right-1.5 -translate-y-1/2 text-[10px] text-muted"
              style={{ top: (minute - range.start) * PX_PER_MIN }}
            >
              {minute / 60}h
            </span>
          ))}
        </div>

        {days.map(({ date, timed }) => (
          <section
            key={date}
            aria-label={`${WEEKDAY_LABELS[weekdayOf(date)]} ${formatShortDate(date)}`}
            className={`relative border-l border-border ${date === today ? 'bg-primary-soft/20' : ''}`}
            style={{ height }}
          >
            {hours.map((minute) => (
              <div
                key={minute}
                className="absolute inset-x-0 border-t border-border/70"
                style={{ top: (minute - range.start) * PX_PER_MIN }}
                aria-hidden="true"
              />
            ))}
            {layoutLanes(timed).map((item) => (
              <GridItem key={item.key} item={item} rangeStart={range.start} />
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
