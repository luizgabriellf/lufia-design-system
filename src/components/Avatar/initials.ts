/** Lower-case words that are not initials when the name has other words ("da" in "Ana da Silva"). Case matters: "Da Silva" keeps its "D". */
const PARTICLES = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "du",
  "del",
  "della",
  "di",
  "e",
  "y",
  "van",
  "von",
  "der",
  "den",
  "la",
  "le",
  "el",
  "bin",
  "ibn",
]);

/** One letter or digit with the marks that belong to it (an accent written as a separate code point stays attached). */
const FIRST_LETTER = /[\p{L}\p{N}]\p{M}*/u;

function firstLetter(word: string): string {
  return FIRST_LETTER.exec(word)?.[0] ?? "";
}

/**
 * The initials of a name: the first letter of the first word and of the last word, or one letter for a single word.
 * Lower-case particles are skipped, wherever they stand, accents are kept, and a word with no letter or digit (an emoji, a
 * symbol, punctuation) is ignored. A name with nothing usable returns `""`.
 */
export function getInitials(name: string, max = 2): string {
  const words = name
    .normalize("NFC")
    .split(/\s+/u)
    .filter((word) => firstLetter(word) !== "");
  const content = words.filter((word) => !PARTICLES.has(word));
  const kept = content.length > 0 ? content : words;
  if (kept.length === 0) return "";
  const picked = kept.length === 1 || max < 2 ? [kept[0]!] : [kept[0]!, kept[kept.length - 1]!];
  return picked.map((word) => firstLetter(word).toLocaleUpperCase()).join("");
}
