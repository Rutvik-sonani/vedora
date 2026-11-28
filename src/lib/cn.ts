const display = new Set(["hidden", "block", "inline", "inline-block", "inline-flex", "flex", "grid", "contents"]);

/** Joins class names and lets a later display utility replace an earlier one at the same breakpoint. */
export function cn(...parts: Array<string | false | null | undefined>) {
  const tokens = parts.filter(Boolean).join(" ").split(/\s+/).filter(Boolean);
  const kept: string[] = [];
  const seen = new Map<string, number>();
  for (const token of tokens) {
    const breakpoint = token.includes(":") ? token.slice(0, token.indexOf(":") + 1) : "";
    const bare = token.slice(breakpoint.length);
    if (!display.has(bare)) {
      kept.push(token);
      continue;
    }
    const key = `${breakpoint}display`;
    const previous = seen.get(key);
    if (previous == null) {
      seen.set(key, kept.length);
      kept.push(token);
    } else {
      kept[previous] = token;
    }
  }
  return kept.join(" ");
}
