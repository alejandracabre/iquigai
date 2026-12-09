import { formatDisplayDate } from "@/lib/dates";
import { displayVersion, isNewer, needsReconnect, RELEASES_URL, type ReleaseInfo } from "@/lib/updates";

// Settings > Updates: the running version, the latest release, and the three
// steps to update without git or a terminal.
export function UpdatesPanel({
  current,
  toolsVersion,
  release,
  workflowUrl,
}: {
  current: string;
  toolsVersion: number;
  release: ReleaseInfo | null;
  workflowUrl: string | null;
}) {
  const newer = release && isNewer(release.version, current);
  return (
    <div className="flex flex-col gap-3 px-3 py-3 text-sm">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-ink-muted">Running</dt>
        <dd>{displayVersion(current)}</dd>
        <dt className="text-ink-muted">Latest</dt>
        <dd>
          {release ? (
            <>
              <a href={release.url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                {displayVersion(release.version)}
              </a>
              {release.publishedAt ? <span className="text-ink-muted"> · {formatDisplayDate(new Date(release.publishedAt))}</span> : null}
            </>
          ) : (
            <span className="text-ink-muted">
              Could not check right now.{" "}
              <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                See the releases page
              </a>
            </span>
          )}
        </dd>
      </dl>
      {release && !newer ? <p>You have the latest version.</p> : null}
      {release && newer ? (
        <>
          <p>
            <strong>{displayVersion(release.version)} is available.</strong>{" "}
            <a href={release.url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
              What&apos;s new
            </a>
          </p>
          <ol className="flex list-decimal flex-col gap-2 pl-5">
            <li>
              <a href="/crm/api/backup" className="font-semibold text-accent hover:underline">
                Download a backup
              </a>
              <span className="text-ink-muted"> of your data first, just in case.</span>
            </li>
            <li>
              {workflowUrl ? (
                <>
                  <a href={workflowUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">
                    Run the update
                  </a>
                  <span className="text-ink-muted">
                    : on GitHub, click <strong>Run workflow</strong>, then <strong>Run workflow</strong> again. Vercel deploys the new version in a few minutes.
                  </span>
                </>
              ) : (
                <span>
                  <strong>Run the update</strong>
                  <span className="text-ink-muted">
                    : find it in your repo&apos;s Actions tab on GitHub, open <strong>Update Iquigai CRM</strong>, and click <strong>Run workflow</strong>.
                  </span>
                </span>
              )}
            </li>
            {needsReconnect(toolsVersion, release.toolsVersion) ? (
              <li>
                <strong>Reconnect your AI</strong>
                <span className="text-ink-muted">
                  : the tool list changed (tools_version {toolsVersion} to {release.toolsVersion}). After the deploy, remove the CRM connector in Claude,
                  ChatGPT, Cursor or Codex and add the same link again.
                </span>
              </li>
            ) : null}
          </ol>
          <p className="text-ink-muted">Updating replaces all app files. Any changes you made to the code will be lost. Your data is not touched.</p>
          <p className="text-ink-muted">
            No Run button, or it fails? See{" "}
            <a href="https://github.com/alejandracabre/iquigai/blob/main/docs/update.md" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
              the update guide
            </a>
            .
          </p>
        </>
      ) : null}
    </div>
  );
}
