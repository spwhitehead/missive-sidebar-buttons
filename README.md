# Missive conversation buttons

A single static page for Missive's sidebar. **👀 Look into it** and **✅ Done** add shared labels to the currently selected conversation. A separate service processes those labels; this page does not contact or run that service.

The page shows the conversation subject, requires exactly one selection, supports light/dark system themes, and displays errors reported to it. There is no build step, framework, tracking, storage, or secret. Its only external resource is the official Missive JavaScript library.

## Install

1. Host this directory on GitHub Pages (publishing is handled separately). Keep `.nojekyll`. Copy the resulting **HTTPS** page URL; Missive requires HTTPS.
2. In Missive, open **Settings → Integrations → Add integration**, choose the custom iFrame integration, and paste the page URL into its URL field. Give it a name such as “Conversation actions” and save it.
3. Open the integration in the sidebar and select one conversation. Click either button to add its label.

The official sources confirm **Settings → Integrations** and **Add integration**, but the developer guide does not give the exact current custom-iFrame option, URL-field, or save-button captions. Those captions need verification in the live Missive UI; do not choose Custom MCP.

## Labels

| Button | Shared label ID |
| --- | --- |
| 👀 Look into it | `26509ba7-95df-40d4-819a-28f2474bc52c` |
| ✅ Done | `508a15c7-fd60-4a20-8133-16a338eb7409` |

To change these, edit `LABELS.look` and `LABELS.done` in the inline script in `index.html`, then republish. Use shared labels accessible to the intended Missive users.

Buttons are add-only: clicking Done does not remove Look into it. The documented conversation attributes do not include applied labels, so existing-label indicators and toggles are intentionally omitted. `fetchLabels()` lists available shared labels, not a conversation's membership.

The confirmation text means the command was dispatched. `addLabels` has no documented persistence acknowledgement or asynchronous error contract; the current library returns no promise. Backend failures cannot be verified by this page. The approximate one-minute pickup text comes from the requested workflow, not a Missive guarantee. The API targets Missive's current conversation and cannot pin a write to a supplied conversation ID.

## Local checks

Run `python3 -m http.server 8000 --bind 127.0.0.1`, then `curl -f http://127.0.0.1:8000/`. Opening it directly outside Missive displays “Open this inside Missive” with disabled buttons. See `result.md` for performed checks and API evidence.

## Official documentation

- [UI/iFrame integrations](https://missiveapp.com/docs/developers/ui-iframe-integrations): script URL `https://integrations.missiveapp.com/missive.js` and HTTPS requirement.
- [JavaScript API](https://missiveapp.com/docs/developers/ui-iframe-integrations/javascript-api): selection event, retroactive registration, conversation fetching and attributes, and adding labels to the current conversation.
- [Integration setup menu](https://missiveapp.com/integrations/mcp): confirms the general Settings → Integrations → Add integration captions (its MCP-specific setup does not apply here).

The supplied legacy starting URL, https://learn.missiveapp.com/api-documentation/, was inaccessible during research. The current official developer docs above were used instead.
