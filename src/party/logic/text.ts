/** Lower case, no accents, no spaces or signs: "Ice-Cream " and "ice cream" are the same guess. */
export const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

export const tidy = (text: string, max: number) => text.replace(/\s+/g, ' ').trim().slice(0, max).trim();

/** One letter wrong, missing or extra. */
export function almost(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1 || b.length < 4) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (s: string, from: number) => s.slice(from);
  return rest(a, i + 1) === rest(b, i + 1) || rest(a, i) === rest(b, i + 1) || rest(a, i + 1) === rest(b, i);
}
