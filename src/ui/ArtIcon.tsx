import { hasPhotoArt, uiArt } from './subjectArt';
import { useTheme } from './useTheme';

/** Small 3D illustration next to a card title, only in the « Glace liquide » palettes (decorative). */
export function ArtIcon({ name, size = 30 }: { name: keyof typeof uiArt; size?: number }) {
  const theme = useTheme();
  if (!hasPhotoArt(theme)) return null;
  return <img src={uiArt[name]} alt="" width={size} height={size} className="-my-1 shrink-0 drop-shadow-[0_4px_10px_rgba(40,90,255,0.35)]" style={{ width: size, height: size }} />;
}
