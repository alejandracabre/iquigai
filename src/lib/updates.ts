// Update check: compare the running version with the latest Iquigai release,
// decide when the board banner shows, and build the link to the user's own
// "Update Iquigai CRM" workflow. Pure functions, no network.

export const UPSTREAM_REPO = "alejandracabre/iquigai";
export const UPDATE_WORKFLOW_FILE = "update-iquigai.yml";
export const RELEASES_URL = `https://github.com/${UPSTREAM_REPO}/releases`;
export const DISMISSED_UPDATE_KEY = "iquigai-update-dismissed";

type Parsed = { core: [number, number, number]; pre: string[] };

// "v0.3.0-beta", "0.3.0", "0.3.0-beta.2" all parse. Anything else is null.
export function parseVersion(value: string | null | undefined): Parsed | null {
  const match = value?.trim().match(/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/);
  if (!match) return null;
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    pre: match[4] ? match[4].split(".") : [],
  };
}

// Semver order: 0.2.0-beta < 0.2.0 < 0.3.0-beta. Unparseable versions sort first.
export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (!left || !right) return left ? 1 : right ? -1 : 0;
  for (let i = 0; i < 3; i++) {
    if (left.core[i] !== right.core[i]) return left.core[i] < right.core[i] ? -1 : 1;
  }
  if (!left.pre.length || !right.pre.length) return left.pre.length === right.pre.length ? 0 : left.pre.length ? -1 : 1;
  for (let i = 0; i < Math.max(left.pre.length, right.pre.length); i++) {
    const x = left.pre[i];
    const y = right.pre[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    const xn = /^\d+$/.test(x);
    const yn = /^\d+$/.test(y);
    if (xn && yn) return Number(x) < Number(y) ? -1 : 1;
    if (xn !== yn) return xn ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

export function isNewer(latest: string | null | undefined, current: string): boolean {
  return Boolean(latest && parseVersion(latest) && compareVersions(latest, current) > 0);
}

// "v0.3.0-beta" and "0.3.0-beta" are the same version for display and dismissal.
export function displayVersion(value: string): string {
  const trimmed = value.trim();
  return trimmed.startsWith("v") ? trimmed : `v${trimmed}`;
}

// The banner shows for a newer version until that exact version is dismissed.
// Dismissing v0.3.0 hides it for v0.3.0 only, so v0.4.0 shows again.
export function showUpdateBanner(current: string, latest: string | null | undefined, dismissed: string | null | undefined): boolean {
  if (!latest || !isNewer(latest, current)) return false;
  return !dismissed || displayVersion(dismissed) !== displayVersion(latest);
}

const NAME = /^[A-Za-z0-9_.-]+$/;

// Vercel sets VERCEL_GIT_REPO_OWNER and VERCEL_GIT_REPO_SLUG for Git deployments.
export function updateWorkflowUrl(owner: string | null | undefined, slug: string | null | undefined): string | null {
  const o = owner?.trim();
  const s = slug?.trim();
  if (!o || !s || !NAME.test(o) || !NAME.test(s) || s === "." || s === "..") return null;
  return `https://github.com/${o}/${s}/actions/workflows/${UPDATE_WORKFLOW_FILE}`;
}

// Reads TOOLS_VERSION from the source of src/lib/mcp-tools.ts, or "tools_version N"
// from release notes.
export function toolsVersionFrom(text: string | null | undefined): number | null {
  if (!text) return null;
  const match = text.match(/TOOLS_VERSION\s*=\s*(\d+)/) ?? text.match(/tools_version\s+(\d+)/i);
  return match ? Number(match[1]) : null;
}

export function needsReconnect(current: number, latest: number | null): boolean {
  return latest !== null && latest !== current;
}

export type ReleaseInfo = { version: string; url: string; publishedAt: string | null; toolsVersion: number | null };

type ApiRelease = { tag_name?: unknown; html_url?: unknown; published_at?: unknown; draft?: unknown; body?: unknown };

// The newest published release, pre-releases included (Iquigai ships betas).
export function pickLatestRelease(list: unknown): (ReleaseInfo & { body: string }) | null {
  if (!Array.isArray(list)) return null;
  let best: (ReleaseInfo & { body: string }) | null = null;
  for (const item of list as ApiRelease[]) {
    if (item.draft === true || typeof item.tag_name !== "string" || !parseVersion(item.tag_name)) continue;
    if (best && compareVersions(item.tag_name, best.version) <= 0) continue;
    best = {
      version: item.tag_name,
      url: typeof item.html_url === "string" ? item.html_url : `${RELEASES_URL}/tag/${item.tag_name}`,
      publishedAt: typeof item.published_at === "string" ? item.published_at : null,
      toolsVersion: null,
      body: typeof item.body === "string" ? item.body : "",
    };
  }
  return best;
}
