/** Cuts a text into lines of at most `length` characters, keeping every character. */
export function splitIntoLines(text: string, length: number): string[] {
  if (!Number.isInteger(length) || length < 1) {
    throw new RangeError(`Longitud de línea inválida: ${length}`);
  }
  const lines: string[] = [];
  for (let start = 0; start < text.length; start += length) {
    lines.push(text.slice(start, start + length));
  }
  return lines;
}
