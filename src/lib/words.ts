/** « 23 h 30 », « 7 h » : a time as it is written in a sentence. */
export function clockLabel(time: string): string {
  const [hours, minutes] = time.split(':');
  return `${Number(hours)} h${minutes === '00' ? '' : ` ${minutes}`}`;
}

/** Keeps « 23 h 30 » and « 3 h » on one line in a text typed with plain spaces. */
export function tieHours(text: string): string {
  return text.replace(/(\d) h\b(?: (\d))?/g, (_, hours: string, minutes?: string) => `${hours}\u00a0h${minutes ? `\u00a0${minutes}` : ''}`);
}
