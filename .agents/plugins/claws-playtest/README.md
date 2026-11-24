# Claws Playtest Companion

Workspace-scoped Antigravity MCP App plugin for **Claws in the Sand**.

## Features
- **Side-pane MCP App (`open_playtest_companion`)**: Live preview of `playtest-dumps/latest.png`, parsed `localStorage`, board summary, archive history, and `app.sendMessage()` integration so clicking **Save & Send to Antigravity** on `http://localhost:3000` can forward straight into the active conversation.
- **Agent MCP tools (`get_latest_playtest_dump`, `list_playtest_dumps`)**: Fast structured inspection of saved dumps from any Antigravity surface (App, IDE, CLI).

## Rebuild Bundle
```sh
npm --prefix .agents/plugins/claws-playtest run build
```
