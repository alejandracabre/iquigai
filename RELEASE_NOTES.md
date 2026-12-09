# Iquigai CRM v0.2.1 beta

TL;DR: Update without git: a Run button on GitHub and a new Settings > Updates page.

**Update with one click from GitHub.**

## What's new

- **Update Iquigai CRM workflow.** Your repo gets a workflow with a Run button on GitHub. It installs the latest release, or a version you choose, by replacing your repo's files with it. Vercel then deploys the new version and runs any database migrations. It works for forks and for copies made with the Deploy button, and it only runs when you click it.
- **Settings > Updates.** Shows the version you run and the latest release. When a newer one exists, it lists the steps: download a backup, run the update (a direct link to the workflow in your own repo), and reconnect your AI when the tool list changed.
- **Board banner.** "Update available: v0.x" at the top of the board, with a link to the steps. Dismiss it and it stays hidden for that version.
- **Downgrade guard.** Choosing an older version stops the update, because going back can break your database. To do it anyway, type `downgrade` in the confirm box.
- **Updated update guide.** `docs/update.md` leads with the Run button. Sync fork and the git steps stay as other ways.

## Heads up

- **On v0.2.0 or older: update once by hand.** Your copy does not have the workflow yet. Use Sync fork (forks), or the git steps in `docs/update.md`. From then on, use the Run button.
- **Updating replaces all app files.** Changes you made to the code are lost. Your data stays.
- **No database changes.** tools_version stays 14, so there is no need to reconnect your AI.
