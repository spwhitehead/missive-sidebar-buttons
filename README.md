# Missive conversation labels

Select one conversation and open 👀 or ✅. If the panel was already visible when it loaded, press **👀 Mark this conversation** or **✅ Mark done**. On subsequent opens, the icon alone applies the label. The panel shows confirmation and asks Missive to close about 1.2 seconds later.

The panel infers an open from the iframe becoming visible after at least 150 ms hidden. It waits 300 ms for queued selection updates and uses the latest selection. A visibility change for another reason can also trigger a write. A freshly reloaded visible panel or a browser without IntersectionObserver requires a button click. See [implementation and checks](result.md).

## Install after publishing

In **Settings → Integrations**, add two custom iFrame integrations. For each, enter its name and HTTPS iFrame URL, then use **Avatar → Upload image** with the matching PNG as shown in the [Missive FAQ](https://missiveapp.com/docs/advanced-features/integrations/faq). Save each integration.

| Name | iFrame URL | Avatar |
| --- | --- | --- |
| 👀 Look into it | https://spwhitehead.github.io/missive-sidebar-buttons/look.html | [icon-look.png](icon-look.png) |
| ✅ Done | https://spwhitehead.github.io/missive-sidebar-buttons/done.html | [icon-done.png](icon-done.png) |

The existing two-button panel remains available at the site root. It stays open after a click.

## Behavior

With zero or multiple conversations selected, the panel stays open and asks for one. Switching conversations after the 300 ms window cancels any pending close and requires **Mark this one**. Subject loading runs independently of automatic labeling. If the subject is slow, confirmation initially says “this conversation”. Both actions only add labels. Done leaves Look into it in place. Ensure users have access to the shared labels configured in `app.js`.

| Action | Shared label ID |
| --- | --- |
| 👀 Look into it | `26509ba7-95df-40d4-819a-28f2474bc52c` |
| ✅ Done | `508a15c7-fd60-4a20-8133-16a338eb7409` |

Confirmation indicates dispatch. Missive targets the current conversation and provides no documented persistence receipt. A separate agent handles pickup. The one-minute estimate depends on that service.

## Local checks

No build, secrets, tracking or storage. The only third-party resource is Missive's [official script](https://missiveapp.com/docs/developers/ui-iframe-integrations). Keep `.nojekyll` when publishing.

Run `node --check app.js`, `node --check app.test.cjs` and `node --test app.test.cjs`. Serve with `python3 -m http.server 8000 --bind 127.0.0.1` and check with `curl -f http://127.0.0.1:8000/look.html` and the corresponding done URL. Outside Missive, each page shows “Open this inside Missive” with disabled controls.
