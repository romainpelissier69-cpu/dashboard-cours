import { AnimatePresence, motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useThemeStore } from './useTheme';

type Props = { className?: string; withLabel?: boolean };

/** One button: pressed = dark theme. The icon turns and fades when the theme changes. */
export function ThemeToggle({ className = '', withLabel = false }: Props) {
  const theme = useThemeStore((s) => s.theme);
  const toggle = useThemeStore((s) => s.toggle);
  const dark = theme === 'dark';
  const Icon = dark ? Moon : Sun;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={withLabel ? undefined : 'Thème sombre'}
      title={dark ? 'Passer au thème clair' : 'Passer au thème sombre'}
      className={`fx-press inline-flex items-center gap-2.5 rounded-control text-sm font-medium text-muted hover:bg-surface-sunken hover:text-text ${className}`}
    >
      <span className="relative inline-flex h-5 w-5 items-center justify-center" aria-hidden="true">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={theme}
            className="absolute inline-flex"
            initial={{ opacity: 0, rotate: -60, scale: 0.6 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 60, scale: 0.6 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <Icon size={18} />
          </motion.span>
        </AnimatePresence>
      </span>
      {withLabel && <span>Thème sombre</span>}
    </button>
  );
}

/** « Clair » / « Sombre » choice for the settings screen. */
export function ThemeSwitch() {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const options = [
    { value: 'light', label: 'Clair', icon: Sun },
    { value: 'dark', label: 'Sombre', icon: Moon },
  ] as const;
  return (
    <div role="group" aria-label="Thème" className="inline-flex rounded-control border border-border bg-surface-sunken p-1">
      {options.map(({ value, label, icon: Icon }) => {
        const active = theme === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => setTheme(value)}
            className={`fx-press relative inline-flex items-center gap-2 rounded-[0.55rem] px-4 py-2 text-sm font-semibold ${
              active ? 'text-text' : 'text-muted hover:text-text'
            }`}
          >
            {active && (
              <motion.span
                layoutId="theme-switch-pill"
                className="absolute inset-0 rounded-[0.55rem] border border-border bg-surface-raised shadow-card"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <Icon size={16} className="relative" aria-hidden="true" />
            <span className="relative">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
