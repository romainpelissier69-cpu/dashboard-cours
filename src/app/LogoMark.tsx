import { GraduationCap } from 'lucide-react';

export function LogoMark({ size = 'h-9 w-9' }: { size?: string }) {
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-[0.8rem] bg-gradient-brand text-primary-foreground shadow-glow`}>
      <GraduationCap size={19} strokeWidth={2.25} aria-hidden="true" />
    </span>
  );
}
