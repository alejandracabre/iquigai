import { cacheLife } from "next/cache";
import { pickLatestRelease, toolsVersionFrom, UPSTREAM_REPO, type ReleaseInfo } from "@/lib/updates";

const HEADERS = { Accept: "application/vnd.github+json", "User-Agent": "iquigai-crm-update-check" };

// The latest Iquigai release, from the public GitHub API with no token.
// Cached for an hour, so a busy board makes at most one call an hour.
// Returns null when GitHub cannot be reached or rate limits the call.
export async function latestRelease(): Promise<ReleaseInfo | null> {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 3600, expire: 86400 });
  try {
    const response = await fetch(`https://api.github.com/repos/${UPSTREAM_REPO}/releases?per_page=20`, {
      headers: HEADERS,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const picked = pickLatestRelease(await response.json());
    if (!picked) return null;
    const source = await fetch(`https://raw.githubusercontent.com/${UPSTREAM_REPO}/${encodeURIComponent(picked.version)}/src/lib/mcp-tools.ts`, {
      headers: { "User-Agent": HEADERS["User-Agent"] },
      signal: AbortSignal.timeout(5000),
    })
      .then((res) => (res.ok ? res.text() : null))
      .catch(() => null);
    return {
      version: picked.version,
      url: picked.url,
      publishedAt: picked.publishedAt,
      toolsVersion: toolsVersionFrom(source) ?? toolsVersionFrom(picked.body),
    };
  } catch {
    return null;
  }
}
