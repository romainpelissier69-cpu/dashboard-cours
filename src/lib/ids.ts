/** Lowercase ASCII slug: "Histoire-Géo !" -> "histoire-geo". */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/** Readable unique id: `<slug>-<random>`, or just the random part when the label is empty. */
export function newId(label = '', random: () => string = () => crypto.randomUUID().slice(0, 8)): string {
  const slug = slugify(label);
  return slug ? `${slug}-${random()}` : random();
}
