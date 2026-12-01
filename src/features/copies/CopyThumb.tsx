// Small picture of a file of a copy (P2-M23): its preview when it has one and the address is ready, an icon
// otherwise (PDF, offline, not signed in). Never a public link: the address is short-lived (fileAccess.ts).
import { FileText, ImageIcon } from 'lucide-react';
import type { FileRef } from '../../lib/schemas';

export function CopyThumb({ file, url, size = 'md' }: { file: FileRef | undefined; url?: string; size?: 'sm' | 'md' | 'lg' }) {
  const box = size === 'sm' ? 'h-12 w-12' : size === 'lg' ? 'h-28 w-28 sm:h-32 sm:w-32' : 'h-16 w-16';
  if (file && url) {
    return <img src={url} alt="" loading="lazy" className={`${box} shrink-0 rounded-control border border-border bg-surface-sunken object-cover`} />;
  }
  const Icon = file?.type === 'application/pdf' ? FileText : ImageIcon;
  return (
    <span className={`${box} flex shrink-0 items-center justify-center rounded-control border border-border bg-surface-sunken text-muted`} aria-hidden="true">
      <Icon size={size === 'sm' ? 18 : 22} />
    </span>
  );
}
