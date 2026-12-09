import pkg from "../../package.json";

// The running version. Imported at build time, so it ships with the app.
export function appVersion(): string {
  const version = (pkg as { version?: unknown }).version;
  return typeof version === "string" && version.trim() ? version.trim() : "0.0.0";
}
