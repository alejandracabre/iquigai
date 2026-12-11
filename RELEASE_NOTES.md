# Iquigai CRM v0.2.4 beta

TL;DR: Name your columns your way: pick a theme like Doors or Garden, or write your own. Your AI understands your names too.
Banner: Name your columns your way.
Behind the scenes: Your board, your words. Mine says Seeds and Harvest now. 🌱

## What's new

- **Name your columns.** Settings > Pipelines has a new Column names box, with one field per column and per closing reason (lost reasons on the second pipeline). Each name can be up to 24 characters. Leave a field blank to keep the usual name.
- **Themes.** The Theme picker fills in the column names for you: Classic, Doors, Garden or Journey. The fields stay editable, so you can start from a theme and change any name. "Reset to Classic" clears every field, reasons too.
- **Your names show everywhere.** On the board (desktop and phone), tiles, the card window, the quick add and quick update sheets, the move box, the closing prompt, Table filters, sort menus, Inbox suggestions, Performance, contacts, duplicates, follow-up rules and process steps.
- **Your AI understands your names too.** When your AI moves or creates a card, it can use your names or the usual ones, in any case. Its replies use your names.

## Heads up

- **Names are for display only.** Rules, follow-ups, scores, metrics and journey steps work as before, and nothing stored on your cards changes.
- **Existing installs stay on Classic** until you pick a theme or type a name.
- **One new migration.** It adds one settings column for the names and changes no existing data. It runs when Vercel deploys the update. tools_version stays 14, so there is no need to reconnect your AI.
- **Update with the Run button.** Use the Update Iquigai CRM workflow in your repo, or Settings > Updates for the steps.
