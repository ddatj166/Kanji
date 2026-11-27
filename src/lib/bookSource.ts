export function bookForId(id: string) {
  if (id.startsWith('b1-')) return 1;
  if (id.startsWith('b2-')) return 2;
  if (id.startsWith('ws-')) return 4;
  return 3;
}
