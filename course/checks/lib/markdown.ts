export function clean(text: string) {
  return text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/[ \t]+$/gm, "");
}

export function keywords(text: string) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}
export function empty(value: string) {
  return /^(?:|-|_|…|\.\.\.|todo|tbd|n\/a|<[^>]*>)$/i.test(value.trim());
}
export function wordCount(value: string) {
  return empty(value) ? 0 : (value.match(/\p{L}{2,}/gu) ?? []).length;
}

export function sections(raw: string) {
  const lines = clean(raw).split("\n");
  const headings = lines.flatMap((line, index) => {
    const match = /^ {0,3}(#{1,6})\s+(.+)/.exec(line);
    return match ? [{ name: keywords(match[2]), level: match[1].length, index }] : [];
  });
  return headings.map((h, i) => {
    const end = headings.slice(i + 1).find((next) => next.level <= h.level)?.index ?? lines.length;
    return {
      ...h,
      body: lines.slice(h.index + 1, end).join("\n"),
      direct: lines.slice(h.index + 1, headings[i + 1]?.index ?? lines.length).join("\n"),
      end,
    };
  });
}
