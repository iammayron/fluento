/** Lowercase letters/digits/apostrophes only: "Well," == "well". */
const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");

/**
 * Maps each displayed word to the index of its timing in the recording.
 * Matches by text, looking a few timings ahead so an extra or missing word re-syncs; a word that matches
 * nothing nearby (a misheard word shown as "Wow" while the timing says "Well") takes the next position, unless
 * the next shown word is that timing (then this word just has none).
 * undefined = no timing for that word.
 */
export function alignWords(shown: string[], timed: string[]): (number | undefined)[] {
  if (!timed.length) return shown.map(() => undefined);
  const t = timed.map(norm);
  let j = 0;
  return shown.map((w, i) => {
    const n = norm(w);
    for (let k = j; k < Math.min(t.length, j + 4); k++) {
      if (t[k] === n) {
        j = k + 1;
        return k;
      }
    }
    // The next shown word is the current timing: this word simply has no timing (don't steal its slot).
    if (i + 1 < shown.length && t[j] === norm(shown[i + 1])) return undefined;
    return j < t.length ? j++ : undefined;
  });
}
