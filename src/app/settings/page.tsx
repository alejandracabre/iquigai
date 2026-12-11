import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AppHeader, MainNav } from "@/components/AppHeader";
import { FollowUpRules } from "@/components/FollowUpRules";
import { GoogleConnection, type Permission } from "@/components/GoogleConnection";
import { NotificationSettings } from "@/components/NotificationSettings";
import { PhoneNav } from "@/components/PhoneNav";
import { AiSpending } from "@/components/AiSpending";
import { MasterCvForm } from "@/components/MasterCvForm";
import { ScoringFilterForm } from "@/components/ScoringFilterForm";
import { BackupNow } from "@/components/BackupNow";
import { ImportLeads } from "@/components/ImportLeads";
import { LeadPreferences } from "@/components/LeadPreferences";
import { RescoreLeads } from "@/components/RescoreLeads";
import { ProcessSteps } from "@/components/ProcessSteps";
import { McpConnections } from "@/components/McpConnections";
import { DemoCards } from "@/components/DemoCards";
import { GeneralSettingsForm } from "@/components/GeneralSettingsForm";
import { PipelineSettingsForm } from "@/components/PipelineSettingsForm";
import { StageNamesForm } from "@/components/StageNamesForm";
import { loadStageNames } from "@/lib/stage-names-store";
import { SettingsNav, type SettingsSectionView } from "@/components/SettingsNav";
import { ScoresExplained } from "@/components/ScoresExplained";
import { AI_GUESSES, AI_KIND_LABELS, formatUsd, isAiKind } from "@/lib/ai-prices";
import { monthSpend } from "@/lib/ai-spend";
import { TIMEZONE } from "@/lib/constants";
import { readGrantedScopes } from "@/lib/connection-check";
import type { StoredAttempts } from "@/lib/connection-status";
import { databaseSizeBytes } from "@/lib/backup";
import { db } from "@/lib/db";
import { databaseSizeLabel } from "@/lib/zip-store";
import { loadDue } from "@/lib/due";
import { gmailAddress } from "@/lib/gmail-api";
import { readTemplates } from "@/lib/journey-store";
import { scoringLines } from "@/lib/match";
import { PresetNotice } from "@/components/PresetNotice";
import { anthropicApiKey } from "@/lib/anthropic-key";
import { presetNotice } from "@/lib/preset-notice";
import { hasLeadRules } from "@/lib/lead-rules";
import { GOOGLE_SCOPES, GOOGLE_SCOPE_LABELS } from "@/lib/google";
import { googleCredentials } from "@/lib/google-credentials";
import { googleCallbackUrl } from "@/lib/public-url";
import { googleAccessToken } from "@/lib/google-auth";
import { pendingSuggestionCount } from "@/lib/inbox";
import { likeLines, suggestRules } from "@/lib/lead-rules";
import { dismissedRuleKeys, leadExampleRows, loadLeadRules } from "@/lib/lead-rules-store";
import { formatInTimeZone } from "date-fns-tz";
import { crmConfig } from "@/lib/config";
import { formatDisplayDate } from "@/lib/dates";
import { mcpDiscovery } from "@/lib/mcp-auth";
import { listMcpActivity } from "@/lib/mcp-activity";
import { listMcpConnections } from "@/lib/mcp-store";
import { TOOLS_VERSION, toolModes, WRITE_TOOLS, WRITE_TOOL_LABELS } from "@/lib/mcp-tools";
import { appVersion } from "@/lib/app-version";
import { UpdatesPanel } from "@/components/UpdatesPanel";
import { latestRelease } from "@/lib/updates-store";
import { isNewer, needsReconnect, updateWorkflowUrl } from "@/lib/updates";
import { defaultSection, sectionBadges, type SettingsSectionId } from "@/lib/settings-nav";
import { loadGeneralSettings, loadShowCompanyFit } from "@/lib/general-settings";
import { loadPipelineSettings } from "@/lib/pipeline-settings";

export const maxDuration = 60;

export default function Settings({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="px-4 py-8 text-sm text-ink-muted">Loading settings...</p>}>
      <SettingsPage searchParams={searchParams} />
    </Suspense>
  );
}

async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const params = await searchParams;
  const notice = typeof params.google === "string" ? params.google : null;
  const items = typeof params.items === "string" ? params.items : null;
  const cost = typeof params.cost === "string" ? params.cost : null;
  const [rules, settings, due, google, sync, inboxCount, spend, aiRuns, templates, masterCv, googleClient] = await Promise.all([
    db.followUpRule.findMany({ orderBy: [{ pipeline: "asc" }, { stage: "asc" }, { days: "asc" }] }),
    db.notificationSetting.findUnique({ where: { id: 1 } }),
    loadDue(),
    db.googleToken.findUnique({ where: { id: 1 }, select: { id: true } }),
    db.syncState.findUnique({
      where: { id: 1 },
      select: {
        lastGmailSyncAt: true,
        lastGmailRead: true,
        lastGmailCreated: true,
        lastGmailError: true,
        lastGmailErrorAt: true,
        lastCalendarSyncAt: true,
        lastCalendarAdded: true,
        lastCalendarError: true,
        lastCalendarErrorAt: true,
        lastGoogleCheckAt: true,
        lastGoogleCheckError: true,
        lastMailCheckAt: true,
        lastMailCheckError: true,
        lastCalendarCheckAt: true,
        lastCalendarCheckError: true,
        scoreTitles: true,
        scorePlaces: true,
      },
    }),
    pendingSuggestionCount(),
    monthSpend(),
    db.aiRun.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
    readTemplates(),
    db.masterCv.findUnique({ where: { id: 1 } }),
    googleCredentials(),
  ]);
  const [merges, databaseBytes, pipelines, demoCount, general, release, showCompanyFit, stageNames] = await Promise.all([
    db.mergeLog.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    databaseSizeBytes(),
    loadPipelineSettings(),
    db.record.count({ where: { demo: true } }),
    loadGeneralSettings(),
    latestRelease(),
    loadShowCompanyFit(),
    loadStageNames(),
  ]);
  const blobReady = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
  const [leadRules, examples, dismissed] = await Promise.all([loadLeadRules(), leadExampleRows(), dismissedRuleKeys()]);
  const leadSuggestions = suggestRules(examples, dismissed, new Date());
  const scoreTitles = scoringLines(sync?.scoreTitles);
  const scorePlaces = scoringLines(sync?.scorePlaces);
  const preset = presetNotice({ rules: leadRules, filter: { titles: scoreTitles, places: scorePlaces }, dismissed });
  const leadLikes = likeLines(examples);
  const account = google ? await connectedAccount() : { email: null, scopes: [] as string[] };
  const permissions: Permission[] = GOOGLE_SCOPES.map((scope) => ({
    label: GOOGLE_SCOPE_LABELS[scope].label,
    group: GOOGLE_SCOPE_LABELS[scope].group,
    granted: account.scopes.includes(scope),
  }));
  const updateAvailable = Boolean(release && isNewer(release.version, appVersion()));
  const badges = sectionBadges({
    updateAvailable,
    reconnectAi: Boolean(release && needsReconnect(TOOLS_VERSION, release.toolsVersion)),
    masterCvSet: Boolean(masterCv?.text.trim()),
    leadRulesSet: hasLeadRules(leadRules),
    scoringFilterSet: scoreTitles.length > 0 || scorePlaces.length > 0,
  });
  const fallback: SettingsSectionId = defaultSection({ updateAvailable, googleNotice: notice !== null });
  const sections: SettingsSectionView[] = [
    {
      id: "general",
      content: (
        <>
          <GeneralSettingsForm crmName={general.name} ownerName={general.ownerVoiceName} ownerSiteUrl={general.ownerSiteUrl} />
        </>
      ),
    },
    {
      id: "connections",
      content: (
        <>
          <GoogleConnection
            configured={googleClient !== null}
            clientSource={googleClient?.source ?? null}
            redirectUri={crmConfig().publicUrl ? googleCallbackUrl() : ""}
            connected={google !== null}
            email={account.email}
            notice={notice}
            items={items}
            cost={cost}
            permissions={permissions}
            googleAttempts={attempts(null, null, null, sync?.lastGoogleCheckAt, sync?.lastGoogleCheckError)}
            mail={{
              at: when(sync?.lastGmailSyncAt),
              checked: when(sync?.lastMailCheckAt),
              read: sync?.lastGmailRead ?? null,
              created: sync?.lastGmailCreated ?? null,
              attempts: attempts(sync?.lastGmailSyncAt, sync?.lastGmailError, sync?.lastGmailErrorAt, sync?.lastMailCheckAt, sync?.lastMailCheckError),
            }}
            calendar={{
              at: when(sync?.lastCalendarSyncAt),
              checked: when(sync?.lastCalendarCheckAt),
              added: sync?.lastCalendarAdded ?? null,
              attempts: attempts(sync?.lastCalendarSyncAt, sync?.lastCalendarError, sync?.lastCalendarErrorAt, sync?.lastCalendarCheckAt, sync?.lastCalendarCheckError),
            }}
          />
        </>
      ),
    },
    {
      id: "ai-connections",
      content: (
        <>
          <McpConnections
            connectorUrl={crmConfig().publicUrl ? mcpDiscovery(crmConfig().publicUrl).resource : ""}
            activity={(await listMcpActivity()).map((item) => ({
              id: item.id,
              summary: item.summary,
              when: formatDisplayDate(item.createdAt),
              undone: item.undone,
            }))}
            connections={(await listMcpConnections()).map((connection) => ({
              id: connection.id,
              name: connection.name,
              access: connection.access,
              tools: WRITE_TOOLS.map((tool) => ({
                name: tool,
                label: WRITE_TOOL_LABELS[tool],
                mode: toolModes(connection.toolAccess)[tool],
              })),
              lastUsed: when(connection.lastUsedAt),
              expires: formatDisplayDate(connection.expiresAt),
              revoked: Boolean(connection.revokedAt),
            }))}
          />
        </>
      ),
    },
    {
      id: "follow-up-rules",
      content: (
        <>
          <FollowUpRules rules={rules} />
        </>
      ),
    },
    {
      id: "ai-spending",
      content: (
        <>
          <AiSpending
            limit={spend.limit}
            spent={spend.spent}
            runs={aiRuns.map((run) => ({
              id: run.id,
              when: when(run.createdAt) ?? "",
              label: aiRunLabel(run.kind, run.items, run.note),
              cost: formatUsd(run.costUsd),
            }))}
          />
        </>
      ),
    },
    {
      id: "master-cv",
      content: (
        <>
          <MasterCvForm initial={masterCv?.text ?? ""} aiReady={Boolean(anthropicApiKey())} />
        </>
      ),
    },
    {
      id: "lead-preferences",
      content: (
        <div className="px-3 py-3">
            <ScoresExplained showCompanyFit={showCompanyFit} />
            <p className="mb-3 text-sm">
              <Link href="/?disqualified=1" className="font-semibold text-accent">
                See disqualified leads
              </Link>
            </p>
            {hasLeadRules(leadRules) ? null : <p className="mb-3 text-sm text-ink-muted">Add your lead rules. Your AI uses them to score new leads.</p>}
            <LeadPreferences rules={leadRules} suggestions={leadSuggestions} likes={leadLikes} />
            <RescoreLeads />
        </div>
      ),
    },
    {
      id: "scoring-filter",
      content: (
        <>
          <ScoringFilterForm
            titles={scoreTitles.join("\n")}
            places={scorePlaces.join("\n")}
          />
        </>
      ),
    },
    {
      id: "process-steps",
      content: (
        <>
          <ProcessSteps
            job={templates.job.map((step) => ({ name: step.name, stage: step.stage, label: step.label, interview: step.interview }))}
            fractional={templates.fractional.map((step) => ({ name: step.name, stage: step.stage, label: step.label, interview: step.interview }))}
          />
        </>
      ),
    },
    {
      id: "pipelines",
      content: (
        <>
          <PipelineSettingsForm jobName={pipelines.job} fractionalName={pipelines.fractional} secondEnabled={pipelines.secondEnabled} />
          <StageNamesForm names={stageNames} />
        </>
      ),
    },
    {
      id: "data",
      content: (
        <div className="px-3 py-3">
            <ImportLeads />
            <DemoCards count={demoCount} />
            <h3 className="mt-4 text-sm font-semibold">Backup</h3>
            <p className="mt-1 text-sm text-ink-muted">{databaseSizeLabel(databaseBytes)}</p>
            <a href="/crm/api/backup" className="mt-2 inline-flex text-sm font-semibold text-accent">
              Download backup
            </a>
            <BackupNow />
            <p className="mt-1 text-sm text-ink-muted">
              {blobReady
                ? "Back up now saves a copy in the Blob store. A weekly copy runs every Sunday and keeps the last 8 backups. Google tokens and other secrets are left out."
                : "Weekly backup needs a Vercel Blob store. Download backup still works, and secrets are left out."}
            </p>
            <h3 className="mt-4 text-sm font-semibold">Merge log</h3>
            {merges.length === 0 ? <p className="mt-1 text-sm text-ink-muted">No merges yet.</p> : null}
            <ul className="mt-1 flex flex-col gap-1 text-sm">
              {merges.map((log) => (
                <li key={log.id}>
                  {when(log.createdAt)} · {log.keepName} kept, {log.dropName} merged{log.undoneAt ? " · undone" : ""}
                </li>
              ))}
            </ul>
        </div>
      ),
    },
    {
      id: "notifications",
      content: (
        <>
          <NotificationSettings
            morningDigest={settings?.morningDigest ?? true}
            interviewAlerts={settings?.interviewAlerts ?? true}
            followUpCalendar={settings?.followUpCalendar ?? true}
            publicKey={process.env.VAPID_PUBLIC_KEY || null}
          />
        </>
      ),
    },
    {
      id: "updates",
      content: (
        <>
          <UpdatesPanel
            current={appVersion()}
            toolsVersion={TOOLS_VERSION}
            release={release}
            workflowUrl={updateWorkflowUrl(process.env.VERCEL_GIT_REPO_OWNER, process.env.VERCEL_GIT_REPO_SLUG)}
          />
        </>
      ),
    },
    {
      id: "about",
      content: (
        <>
          <div className="flex flex-col gap-2 px-3 py-3 text-sm">
            <p>Version {appVersion()}</p>
            <a href="https://iquigai.com" target="_blank" rel="noopener noreferrer" className="w-fit text-accent hover:underline">
              iquigai.com
            </a>
            <a href="https://iquigai.com/ideas" target="_blank" rel="noopener noreferrer" className="w-fit text-accent hover:underline">
              Request a feature
            </a>
          </div>
        </>
      ),
    },
  ];
  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col gap-3 px-4 pb-24 pt-4 md:pb-4" style={{ maxWidth: 1040 }}>
      <AppHeader inboxCount={inboxCount} />
      <MainNav inboxCount={inboxCount} />
      <SettingsNav sections={sections} badges={badges} fallback={fallback} notice={preset ? <PresetNotice /> : null} />
      <PhoneNav active="today" overdueCount={due.overdueCount} inboxCount={inboxCount} />
    </div>
  );
}

function aiRunLabel(kind: string, items: number, note: string | null): string {
  const name = isAiKind(kind) ? AI_KIND_LABELS[kind] : kind;
  const unit = isAiKind(kind) ? (items === 1 ? AI_GUESSES[kind].singular : AI_GUESSES[kind].plural) : "items";
  return `${name} · ${items} ${unit}${note ? ` · ${note}` : ""}`;
}

function attempts(
  syncAt: Date | null | undefined,
  syncError: string | null | undefined,
  syncErrorAt: Date | null | undefined,
  checkAt: Date | null | undefined,
  checkError: string | null | undefined,
): StoredAttempts {
  return {
    syncAt: syncAt?.getTime() ?? null,
    syncError: syncError ?? null,
    syncErrorAt: syncErrorAt?.getTime() ?? null,
    checkAt: checkAt?.getTime() ?? null,
    checkError: checkError ?? null,
  };
}

function when(value: Date | null | undefined): string | null {
  if (!value) return null;
  const day = formatInTimeZone(value, TIMEZONE, "yyyy-MM-dd");
  const today = formatInTimeZone(new Date(), TIMEZONE, "yyyy-MM-dd");
  return formatInTimeZone(value, TIMEZONE, day === today ? "h:mm a" : "MMM d, h:mm a");
}

async function connectedAccount(): Promise<{ email: string | null; scopes: string[] }> {
  try {
    const token = await googleAccessToken();
    if (!token) return { email: null, scopes: [] };
    const [email, scopes] = await Promise.all([gmailAddress(token).catch(() => null), readGrantedScopes(token)]);
    return { email, scopes };
  } catch {
    return { email: null, scopes: [] };
  }
}
