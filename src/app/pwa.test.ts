import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

/** Width and height of a PNG file (IHDR chunk). */
function pngSize(file: string): { w: number; h: number } {
  const bytes = readFileSync(resolve(process.cwd(), 'public', file));
  return { w: bytes.readUInt32BE(16), h: bytes.readUInt32BE(20) };
}

describe('installation on the home screen', () => {
  it('declares the Apple web app tags and the safe-area viewport', () => {
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes" />');
    expect(html).toContain('name="apple-mobile-web-app-status-bar-style"');
    expect(html).toContain('name="apple-mobile-web-app-title"');
    expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
    expect(html).toContain('name="theme-color"');
  });
  it('ships the icons with the right sizes (180 px apple-touch-icon, 192 and 512 px, maskable 512 px)', () => {
    expect(pngSize('apple-touch-icon.png')).toEqual({ w: 180, h: 180 });
    expect(pngSize('pwa-192x192.png')).toEqual({ w: 192, h: 192 });
    expect(pngSize('pwa-512x512.png')).toEqual({ w: 512, h: 512 });
    expect(pngSize('maskable-512x512.png')).toEqual({ w: 512, h: 512 });
  });
});
