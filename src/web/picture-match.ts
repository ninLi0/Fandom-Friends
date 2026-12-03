/** Lower-cased, without a trailing " (anime)" or " (manga)", punctuation, or repeated spaces. */
function cleaned(text: string): string {
  return text.normalize("NFKC").toLowerCase().trim()
    .replace(/\s*\((?:anime|manga)\)$/u, "")
    .replace(/[\p{P}\p{S}]/gu, "")
    .replace(/\s+/gu, " ").trim();
}

const letters = (text: string) => text.replaceAll(" ", "").length;

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length]!;
}

/**
 * Whether a catalog result's label is close to the tag name searched for: one contains the other
 * (labels of three letters or more), or they differ by at most two letters (one for names under five letters).
 */
export function isCloseLabel(label: string, name: string): boolean {
  const result = cleaned(label);
  const wanted = cleaned(name);
  if (!result || !wanted) return false;
  if (result.includes(wanted)) return true;
  if (letters(result) >= 3 && wanted.includes(result)) return true;
  return editDistance(result, wanted) <= (letters(wanted) >= 5 ? 2 : 1);
}
