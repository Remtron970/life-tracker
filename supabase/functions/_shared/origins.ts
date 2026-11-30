/**
 * Browser origins allowed by APP_URL (comma-separated). An origin is scheme + host + port only,
 * so an app hosted under a path (e.g. https://name.github.io/life-tracker) is allowed as
 * https://name.github.io.
 */
export function allowedOrigins(appUrl: string): string[] {
  const out: string[] = [];
  for (const raw of appUrl.split(",")) {
    const s = raw.trim();
    if (!s) continue;
    try {
      out.push(new URL(s).origin);
    } catch {
      out.push(s.replace(/\/+$/, ""));
    }
  }
  return [...new Set(out)];
}
