import assert from "node:assert/strict";
import test from "node:test";
import {
  compareVersions,
  isNewer,
  needsReconnect,
  parseVersion,
  pickLatestRelease,
  showUpdateBanner,
  toolsVersionFrom,
  updateWorkflowUrl,
} from "./updates";

test("versions parse with or without v and a pre-release", () => {
  assert.deepEqual(parseVersion("v0.3.0-beta"), { core: [0, 3, 0], pre: ["beta"] });
  assert.deepEqual(parseVersion("1.2.3"), { core: [1, 2, 3], pre: [] });
  assert.equal(parseVersion("latest"), null);
  assert.equal(parseVersion(""), null);
});

test("versions compare in semver order", () => {
  const order = ["v0.1.0-beta", "0.1.0", "v0.2.0-beta", "v0.2.0-beta.2", "v0.2.0-rc", "v0.2.0", "v0.10.0-beta", "v1.0.0"];
  for (let i = 0; i < order.length - 1; i++) {
    assert.equal(compareVersions(order[i], order[i + 1]), -1, `${order[i]} < ${order[i + 1]}`);
    assert.equal(compareVersions(order[i + 1], order[i]), 1, `${order[i + 1]} > ${order[i]}`);
  }
  assert.equal(compareVersions("v0.2.0-beta", "0.2.0-beta"), 0);
});

test("only a parseable, higher version counts as newer", () => {
  assert.equal(isNewer("v0.3.0-beta", "0.2.0-beta"), true);
  assert.equal(isNewer("v0.2.0-beta", "0.2.0-beta"), false);
  assert.equal(isNewer("v0.1.0-beta", "0.2.0-beta"), false);
  assert.equal(isNewer("nightly", "0.2.0-beta"), false);
  assert.equal(isNewer(null, "0.2.0-beta"), false);
});

test("the banner shows for a newer version until that version is dismissed", () => {
  assert.equal(showUpdateBanner("0.2.0-beta", "v0.3.0-beta", null), true);
  assert.equal(showUpdateBanner("0.2.0-beta", "v0.3.0-beta", "v0.3.0-beta"), false);
  assert.equal(showUpdateBanner("0.2.0-beta", "v0.3.0-beta", "0.3.0-beta"), false);
  assert.equal(showUpdateBanner("0.2.0-beta", "v0.4.0-beta", "v0.3.0-beta"), true);
  assert.equal(showUpdateBanner("0.3.0-beta", "v0.3.0-beta", null), false);
  assert.equal(showUpdateBanner("0.2.0-beta", null, null), false);
});

test("the Actions link uses the Vercel repo owner and slug", () => {
  assert.equal(updateWorkflowUrl("sam", "iquigai-crm"), "https://github.com/sam/iquigai-crm/actions/workflows/update-iquigai.yml");
  assert.equal(updateWorkflowUrl(" sam ", "my.crm_2"), "https://github.com/sam/my.crm_2/actions/workflows/update-iquigai.yml");
  assert.equal(updateWorkflowUrl("", "iquigai-crm"), null);
  assert.equal(updateWorkflowUrl("sam", undefined), null);
  assert.equal(updateWorkflowUrl("sam/evil", "repo"), null);
  assert.equal(updateWorkflowUrl("sam", ".."), null);
});

test("tools_version comes from the source or the release notes", () => {
  assert.equal(toolsVersionFrom("export const TOOLS_VERSION = 15;"), 15);
  assert.equal(toolsVersionFrom("Reconnect your AI app (tools_version 14)."), 14);
  assert.equal(toolsVersionFrom("No tool changes."), null);
  assert.equal(needsReconnect(14, 15), true);
  assert.equal(needsReconnect(14, 14), false);
  assert.equal(needsReconnect(14, null), false);
});

test("the latest release includes betas and skips drafts and odd tags", () => {
  const picked = pickLatestRelease([
    { tag_name: "v0.4.0-beta", draft: true, html_url: "x" },
    { tag_name: "v0.2.0-beta", html_url: "https://example.com/v2", published_at: "2026-12-09T00:00:00Z", body: "tools_version 14" },
    { tag_name: "nightly", html_url: "y" },
    { tag_name: "v0.3.0-beta", html_url: "https://example.com/v3", body: "notes" },
    { tag_name: "v0.1.0-beta", html_url: "https://example.com/v1" },
  ]);
  assert.equal(picked?.version, "v0.3.0-beta");
  assert.equal(picked?.url, "https://example.com/v3");
  assert.equal(pickLatestRelease([]), null);
  assert.equal(pickLatestRelease({ message: "rate limited" }), null);
});
