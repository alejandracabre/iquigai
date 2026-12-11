# Iquigai CRM v0.2.3 beta

TL;DR: A clearer Settings menu, sorting for every column, easy moves between pipelines, and a darker dark mode.
Banner: Sort every column your way.

## What's new

- **A clearer Settings menu.** On desktop, a left menu groups the sections under Start, About you, Your process, Alerts and data, and About, and one section shows at a time. Groups fold and open, and stay the way you left them. Marks show what needs you: "New" on Updates, and "Not set" on an empty Master CV, Lead preferences or Scoring filter. On a phone, a Section dropdown sits at the top.
- **Sort every column.** Each board column has its own sort menu: Last activity, Date added, Match, Company fit, Lead score, Next step date, Days in this stage, or Company A to Z. "Sort all columns by" sets every column at once, and "Reset to defaults" clears your choices. Sorts are saved per pipeline, so they follow you across devices.
- **Easy moves between pipelines.** The card window has a "Move to <other pipeline>" button next to Enrich and Save, and the stage dropdowns in the card window and on board tiles end with the same option. With unsaved edits, "Save and move" saves first, then opens the move box. All of this shows only when the second pipeline is on.
- **A darker dark mode.** Dark mode is near black with neutral grays instead of warm brown, and links and accent text are much easier to read. Light mode is unchanged.
- **Scores explained.** Settings > Lead preferences says what Match, Lead score and Company fit each mean, and the same line shows when you hover a score.

## Heads up

- **Company fit is now optional and off by default, also on existing installs.** It's hidden in the card window, the sort menus and Table view until you turn on Show Company fit in Settings > Lead preferences. Nothing is deleted.
- **Two new migrations.** They add two settings columns (board sorts and Show Company fit) and change no existing data. They run when Vercel deploys the update. tools_version stays 14, so there is no need to reconnect your AI.
- **Update with the Run button.** Use the Update Iquigai CRM workflow in your repo, or Settings > Updates for the steps.
