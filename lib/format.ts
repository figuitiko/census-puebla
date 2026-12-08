/** "encuestador" -> "Encuestador". Only the first letter of each word changes, so "McDonald" stays as typed. */
export function capitalizeName(name: string) {
  return name.replace(
    /(^|\s)(\p{L})/gu,
    (_, space: string, letter: string) => space + letter.toUpperCase(),
  );
}
