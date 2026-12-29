import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { FreeDayArt } from '../../ui/illustrations';
import { itemVariants, pageVariants } from '../../ui/motion';
import type { SessionSummary } from './cardSession';

function Tile({ value, label, tone = 'text-brand' }: { value: number; label: string; tone?: string }) {
  return (
    <div className="surface-card glass-blur flex flex-col-reverse items-center rounded-card border border-border bg-surface px-3 py-3">
      <dt className="text-caption font-semibold text-muted">{label}</dt>
      <dd className={`text-[1.75rem] font-extrabold leading-tight tracking-tight ${tone}`}>
        <AnimatedNumber value={value} />
      </dd>
    </div>
  );
}

/** End of a session of flashcards: what was seen, and nothing to do but « Terminer ». */
export function SessionEnd({ title, summary, children }: { title: string; summary?: SessionSummary; children?: ReactNode }) {
  return (
    <motion.div className="m-auto flex w-full max-w-md flex-col items-center gap-4 py-6 text-center" variants={pageVariants} initial="hidden" animate="show">
      <motion.div variants={itemVariants}>
        <FreeDayArt className="h-24 w-auto" />
      </motion.div>
      <motion.h1 variants={itemVariants} className="text-title text-brand">
        {title}
      </motion.h1>
      {summary && (
        <motion.dl variants={itemVariants} className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile value={summary.seen} label={summary.seen > 1 ? 'vues' : 'vue'} />
          <Tile value={summary.known} label={summary.known > 1 ? 'sues' : 'sue'} tone="text-success" />
          <Tile value={summary.toReview} label="à revoir" tone="text-warning" />
          <Tile value={summary.minutes} label={summary.minutes > 1 ? 'minutes' : 'minute'} />
        </motion.dl>
      )}
      <motion.div variants={itemVariants} className="flex w-full flex-col items-center gap-1 text-sm text-muted empty:hidden">
        {children}
      </motion.div>
    </motion.div>
  );
}
