import { forwardRef, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { popClass } from './styles';

type Props = {
  labelledBy: string;
  describedBy?: string;
  children: ReactNode;
  /** `alertdialog` for a question to answer (default), `dialog` for a tool such as the search. */
  role?: 'alertdialog' | 'dialog';
  /** `small`: a card, at the bottom on a phone. `screen`: the whole screen on a phone, a wide window near the top on a computer. */
  layout?: 'small' | 'screen';
};

const LAYOUTS = {
  small: { backdrop: 'items-end p-4 sm:items-center', panel: 'max-w-sm p-5', style: { marginBottom: 'env(safe-area-inset-bottom, 0px)' } },
  screen: {
    backdrop: 'items-stretch md:items-start md:p-6 md:pt-[10vh]',
    panel: 'flex max-w-2xl flex-col overflow-hidden max-md:max-w-none max-md:rounded-none max-md:border-0 md:max-h-[75vh]',
    style: undefined,
  },
} as const;

/** Backdrop and panel shared by the in-app dialogs: the panel pops in, the backdrop fades. */
export const DialogFrame = forwardRef<HTMLDivElement, Props>(function DialogFrame({ labelledBy, describedBy, children, role = 'alertdialog', layout = 'small' }, ref) {
  const { backdrop, panel, style } = LAYOUTS[layout];
  return (
    <motion.div
      className={`fixed inset-0 z-50 flex justify-center bg-scrim/45 ${backdrop}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
    >
      <motion.div
        ref={ref}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className={`${popClass} w-full ${panel}`}
        style={style}
        initial={{ opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 34 }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
});
