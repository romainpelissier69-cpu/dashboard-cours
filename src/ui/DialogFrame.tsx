import { forwardRef, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { popClass } from './styles';

type Props = { labelledBy: string; describedBy: string; children: ReactNode };

/** Backdrop and panel shared by the in-app dialogs: the panel pops in, the backdrop fades. */
export const DialogFrame = forwardRef<HTMLDivElement, Props>(function DialogFrame({ labelledBy, describedBy, children }, ref) {
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim/45 p-4 sm:items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
    >
      <motion.div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className={`${popClass} w-full max-w-sm p-5`}
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
        initial={{ opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 34 }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
});
