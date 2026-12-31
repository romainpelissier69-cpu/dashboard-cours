const HYPHENATED = 'après-midi';

/** The greeting, never cut inside « après-midi » when it takes two lines. */
export function GreetingText({ text }: { text: string }) {
  const at = text.indexOf(HYPHENATED);
  if (at < 0) return text;
  const end = at + HYPHENATED.length + 1;
  return (
    <>
      {text.slice(0, at)}
      <span className="whitespace-nowrap">{text.slice(at, end)}</span>
      {text.slice(end)}
    </>
  );
}
