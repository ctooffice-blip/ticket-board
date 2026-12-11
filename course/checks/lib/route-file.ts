// Earlier segments decide precedence. At the end, an exact match beats an empty optional catch-all.
function rank(segments: string[], url: string[]) {
  let score = "";
  for (const [i, segment] of segments.entries()) {
    if (/^\[\[\.\.\.[^\]]+\]\]$/.test(segment)) return score + "0";
    if (/^\[\.\.\.[^\]]+\]$/.test(segment)) return i < url.length ? score + "1" : undefined;
    if (i >= url.length) return;
    if (/^\[[^\]]+\]$/.test(segment)) score += "2";
    else if (segment === url[i]) score += "3";
    else return;
  }
  if (segments.length === url.length) return score + "4";
}

export function routeFile(appFiles: string[], urlPath: string): string | undefined {
  let url: string[];
  try { url = decodeURIComponent(urlPath.split(/[?#]/, 1)[0]).split("/").filter(Boolean); }
  catch { return; }
  let best = "";
  let page: string | undefined;
  for (const file of appFiles) {
    if (!file.startsWith("app/") || !/\/page\.[jt]sx?$/.test(file)) continue;
    const folders = file.split("/").slice(1, -1);
    if (folders.some(folder => /^[_@]/.test(folder))) continue;
    const score = rank(folders.filter(folder => !/^\(.+\)$/.test(folder)), url);
    if (score && score > best) {
      best = score;
      page = file;
    }
  }
  return page;
}
